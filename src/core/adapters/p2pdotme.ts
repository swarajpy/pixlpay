import {
  type Order as ChainOrder,
  createLocalStorageRelayStore,
  createOrders,
  getContractErrorMessage,
  type OrdersError,
  parseContractError,
} from "@p2pdotme/sdk/orders";
import { createPrices } from "@p2pdotme/sdk/prices";
import { createProfile } from "@p2pdotme/sdk/profile";
import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { type Address, createPublicClient, http, type WalletClient } from "viem";
import { CHAIN, type TestnetConfig } from "../../config/env";
import type { Order, OrderKind, Quote, Stage } from "../types";
import { ORDER_WINDOW_MS, type PaymentAdapter } from "./interface";

const ORDER_TYPE: Record<OrderKind, number> = { buy: 0, sell: 1, pay: 2 };
const CURRENCY = "INR";

export function describeError(error: unknown): string {
  const cause = (error as { cause?: unknown })?.cause ?? error;
  const code = parseContractError(cause);
  if (code) return getContractErrorMessage(code);
  const message = (error as Partial<OrdersError>)?.message ?? "";
  if (/user rejected|denied/i.test(`${message} ${String(cause)}`)) {
    return "You declined the request in your wallet.";
  }
  return "The testnet request failed. Check your connection and try again.";
}

function stageOf(chain: ChainOrder, previous: Stage): Stage {
  if (chain.disputeStatus === "open") return "disputed";
  if (chain.status === "completed") return "settled";
  if (chain.status === "cancelled") return "cancelled";
  if (chain.status === "paid") return "sent";
  if (chain.status === "accepted") return "matched";
  return previous === "approved" ? "approved" : "placed";
}

const toMs = (seconds: bigint) => (seconds > 0n ? Number(seconds) * 1000 : null);

function merge(local: Order, chain: ChainOrder): Order {
  return {
    ...local,
    stage: stageOf(chain, local.stage),
    usdcTotal: (chain.actualUsdcAmount || BigInt(local.usdcTotal)).toString(),
    inr: (chain.actualFiatAmount || chain.fiatAmount || BigInt(local.inr)).toString(),
    matchedAt: toMs(chain.acceptedAt),
    paidAt: toMs(chain.paidAt),
    settledAt: toMs(chain.completedAt),
  };
}

export function createP2pAdapter(
  config: TestnetConfig,
  walletClient: WalletClient,
  user: Address,
): PaymentAdapter {
  const publicClient = createPublicClient({ chain: CHAIN, transport: http(config.rpcUrl) });
  const base = {
    publicClient,
    diamondAddress: config.diamondAddress,
    usdcAddress: config.usdcAddress,
  };
  // The relay key decrypts a seller's UPI ID on buy orders, so it must survive reloads.
  const orders = createOrders({
    ...base,
    subgraphUrl: config.subgraphUrl,
    relayIdentityStore: createLocalStorageRelayStore({ key: "pixlpay.relay" }),
  });
  const prices = createPrices(base);
  const profile = createProfile(base);

  const onTestnet = (): ResultAsync<void, string> =>
    ResultAsync.fromPromise(walletClient.getChainId(), describeError).andThen((id) =>
      id === CHAIN.id ? okAsync(undefined) : errAsync("Switch your wallet to Base Sepolia."),
    );

  const read = (order: Order) =>
    orders.getOrder({ orderId: BigInt(order.id) }).mapErr(describeError);

  const ensureAllowance = (amount: bigint) =>
    profile
      .getUsdcAllowance({ owner: user })
      .mapErr(describeError)
      .andThen((allowance) =>
        allowance >= amount
          ? okAsync(undefined)
          : orders.approveUsdc
              .execute({ walletClient, waitForReceipt: true, amount })
              .mapErr(describeError)
              .map(() => undefined),
      );

  return {
    mode: "testnet",

    getQuote: () =>
      ResultAsync.combine([
        prices.getPriceConfig({ currency: CURRENCY }).mapErr(describeError),
        orders.getFeeConfig({ currency: CURRENCY }).mapErr(describeError),
      ]).map(
        ([price, fee]): Quote => ({
          sellRate: price.sellPrice,
          buyRate: price.buyPrice,
          smallOrderThreshold: fee.smallOrderThreshold,
          fees: {
            sell: fee.smallOrderFixedFeeSell,
            buy: fee.smallOrderFixedFeeBuy,
            pay: fee.smallOrderFixedFeePay,
          },
        }),
      ),

    getAccount: () =>
      ResultAsync.combine([
        profile.getUsdcBalance({ address: user }).mapErr(describeError),
        profile.getTxLimits({ address: user, currency: CURRENCY }).mapErr(describeError),
      ]).map(([balance, limits]) => ({ balance, ...limits })),

    createOrder: (input) =>
      onTestnet()
        .andThen(() =>
          orders.placeOrder
            .execute({
              walletClient,
              waitForReceipt: true,
              orderType: ORDER_TYPE[input.kind],
              currency: CURRENCY,
              user,
              recipientAddr: user,
              amount: input.usdc,
              fiatAmount: input.inr,
              fiatAmountLimit: 0n,
            })
            .mapErr(describeError),
        )
        .andThen((tx) => {
          const id = tx.meta?.orderId;
          if (id === undefined) return errAsync("The order was sent but no order ID came back.");
          const createdAt = Date.now();
          return okAsync<Order, string>({
            id: id.toString(),
            mode: "testnet",
            kind: input.kind,
            stage: "placed",
            usdc: input.usdc.toString(),
            inr: input.inr.toString(),
            usdcTotal: input.usdc.toString(),
            payeeUpi: input.payeeUpi,
            payeeName: input.payeeName,
            note: input.note,
            createdAt,
            expiresAt: createdAt + ORDER_WINDOW_MS,
            matchedAt: null,
            paidAt: null,
            settledAt: null,
            reference: `Order ${id}`,
            txHash: tx.hash,
          });
        }),

    advance: (order) =>
      read(order).andThen((chain) => {
        const next = merge(order, chain);

        if (order.kind === "buy") {
          if (next.stage !== "matched" || !chain.encUpi) return okAsync(next);
          return orders
            .decryptPaymentAddress({ encrypted: chain.encUpi })
            .mapErr(describeError)
            .map((payeeUpi) => ({ ...next, payeeUpi }));
        }

        // Sell and pay: approve exactly what the contract will pull, right after placing.
        if (next.stage === "placed") {
          if (chain.actualUsdcAmount < chain.usdcAmount) return okAsync(next);
          return onTestnet()
            .andThen(() => ensureAllowance(chain.actualUsdcAmount))
            .map(() => ({ ...next, stage: "approved" as const }));
        }

        // A provider accepted: hand over the encrypted UPI ID. This call pulls the USDC.
        if (next.stage === "matched" && chain.pubkey) {
          return onTestnet()
            .andThen(() => ensureAllowance(chain.actualUsdcAmount))
            .andThen(() =>
              orders.setSellOrderUpiWithFiat
                .execute({
                  walletClient,
                  waitForReceipt: true,
                  orderId: chain.orderId,
                  paymentAddress: order.payeeUpi,
                  merchantPublicKey: chain.pubkey,
                  updatedFiatAmount: 0n,
                })
                .mapErr(describeError),
            )
            .andThen((tx) => read(order).map((c) => ({ ...merge(next, c), txHash: tx.hash })));
        }
        return okAsync(next);
      }),

    markPaid: (order) =>
      onTestnet()
        .andThen(() =>
          orders.paidBuyOrder
            .execute({ walletClient, waitForReceipt: true, orderId: BigInt(order.id) })
            .mapErr(describeError),
        )
        .map((tx) => ({ ...order, stage: "sent", paidAt: Date.now(), txHash: tx.hash })),

    cancel: (order) =>
      onTestnet()
        .andThen(() =>
          orders.cancelOrder
            .execute({ walletClient, waitForReceipt: true, orderId: BigInt(order.id) })
            .mapErr(describeError),
        )
        .map((tx) => ({ ...order, stage: "cancelled", txHash: tx.hash })),

    dispute: (order, utr) => {
      if (!/^\d{12}$/.test(utr)) return errAsync("Enter the 12-digit UPI reference number.");
      return onTestnet()
        .andThen(() =>
          orders.raiseDispute
            .execute({
              walletClient,
              waitForReceipt: true,
              orderId: BigInt(order.id),
              redactTransId: BigInt(utr),
            })
            .mapErr(describeError),
        )
        .map((tx) => ({ ...order, stage: "disputed", txHash: tx.hash }));
    },

    remoteHistory: () =>
      orders
        .getOrders({ userAddress: user, limit: 50 })
        .mapErr(describeError)
        .map((list) =>
          list.map((c) => {
            const createdAt = toMs(c.placedAt) ?? 0;
            return merge(
              {
                id: c.orderId.toString(),
                mode: "testnet",
                kind: c.type,
                stage: "placed",
                usdc: c.usdcAmount.toString(),
                inr: c.fiatAmount.toString(),
                usdcTotal: c.actualUsdcAmount.toString(),
                payeeUpi: "",
                payeeName: "",
                note: "",
                createdAt,
                expiresAt: createdAt + ORDER_WINDOW_MS,
                matchedAt: null,
                paidAt: null,
                settledAt: null,
                reference: `Order ${c.orderId}`,
                txHash: null,
              },
              c,
            );
          }),
        ),
  };
}
