import { errAsync, okAsync } from "neverthrow";
import { formatUsdc, MIN_USDC, UNIT } from "../money";
import type { NewOrder, Order, Quote } from "../types";
import { ORDER_WINDOW_MS, type PaymentAdapter } from "./interface";

/** Illustrative figures for the offline simulator. They are not market rates. */
export const SANDBOX_QUOTE: Quote = {
  sellRate: 88n * UNIT,
  buyRate: 90n * UNIT,
  smallOrderThreshold: 10n * UNIT,
  fees: { sell: UNIT / 10n, buy: 0n, pay: UNIT / 10n },
};
export const SANDBOX_ACCOUNT = { balance: 500n * UNIT, buyLimit: 100, sellLimit: 250 };
export const SANDBOX_LP_UPI = "sandbox.lp@pixl";

const AFTER = { approved: 2000, matched: 5000, sent: 9000, settled: 14000 };

function reference(order: Order): string {
  let h = 0;
  for (const c of order.id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return `SIM${String(h).padStart(10, "0")}`;
}

/** Pure state machine: the stage depends only on the order and the clock. */
export function simulate(order: Order, now: number): Order {
  if (order.stage === "settled" || order.stage === "cancelled" || order.stage === "disputed") {
    return order;
  }
  const age = now - order.createdAt;
  const next = { ...order };

  if (order.kind === "buy") {
    if (next.paidAt !== null) {
      if (now - next.paidAt >= 4000) {
        next.stage = "settled";
        next.settledAt = next.paidAt + 4000;
        next.reference = reference(order);
      }
    } else if (now >= next.expiresAt) {
      next.stage = "cancelled";
    } else if (age >= AFTER.matched) {
      next.stage = "matched";
      next.matchedAt = order.createdAt + AFTER.matched;
    }
    return next;
  }

  if (age >= AFTER.settled) {
    next.stage = "settled";
    next.reference = reference(order);
    next.settledAt = order.createdAt + AFTER.settled;
  } else if (age >= AFTER.sent) next.stage = "sent";
  else if (age >= AFTER.matched) next.stage = "matched";
  else if (age >= AFTER.approved) next.stage = "approved";
  if (age >= AFTER.matched) next.matchedAt = order.createdAt + AFTER.matched;
  if (age >= AFTER.sent) next.paidAt = order.createdAt + AFTER.sent;
  return next;
}

export function feeFor(quote: Quote, kind: Order["kind"], usdc: bigint): bigint {
  return usdc <= quote.smallOrderThreshold ? quote.fees[kind] : 0n;
}

export function createMockAdapter(now: () => number = Date.now): PaymentAdapter {
  return {
    mode: "sandbox",
    getQuote: () => okAsync(SANDBOX_QUOTE),
    getAccount: () => okAsync(SANDBOX_ACCOUNT),
    createOrder(input: NewOrder) {
      if (input.usdc < MIN_USDC) return errAsync(`The minimum is ${formatUsdc(MIN_USDC)} USDC.`);
      const limit = input.kind === "buy" ? SANDBOX_ACCOUNT.buyLimit : SANDBOX_ACCOUNT.sellLimit;
      if (input.usdc > BigInt(limit) * UNIT) {
        return errAsync(`This is above your limit of ${limit} USDC per order.`);
      }
      const total = input.usdc + feeFor(SANDBOX_QUOTE, input.kind, input.usdc);
      if (input.kind !== "buy" && total > SANDBOX_ACCOUNT.balance) {
        return errAsync("Not enough sandbox USDC.");
      }
      const createdAt = now();
      return okAsync<Order>({
        id: `sbx-${createdAt}-${input.kind}`,
        mode: "sandbox",
        kind: input.kind,
        stage: "placed",
        usdc: input.usdc.toString(),
        inr: input.inr.toString(),
        usdcTotal: total.toString(),
        payeeUpi: input.kind === "buy" ? SANDBOX_LP_UPI : input.payeeUpi,
        payeeName: input.kind === "buy" ? "Sandbox liquidity provider" : input.payeeName,
        note: input.note,
        createdAt,
        expiresAt: createdAt + ORDER_WINDOW_MS,
        matchedAt: null,
        paidAt: null,
        settledAt: null,
        reference: null,
        txHash: null,
      });
    },
    advance: (order) => okAsync(simulate(order, now())),
    markPaid(order) {
      const current = simulate(order, now());
      if (current.kind !== "buy" || current.stage !== "matched") {
        return errAsync("This order is not waiting for your payment.");
      }
      return okAsync<Order>({ ...current, stage: "sent", paidAt: now() });
    },
    cancel(order) {
      const current = simulate(order, now());
      if (current.stage !== "placed" && current.stage !== "approved") {
        return errAsync("A provider has already taken this order.");
      }
      return okAsync<Order>({ ...current, stage: "cancelled" });
    },
    dispute(order, utr) {
      if (order.stage !== "sent") return errAsync("A dispute can be raised only after payment.");
      if (!/^\d{12}$/.test(utr)) return errAsync("Enter the 12-digit UPI reference number.");
      return okAsync<Order>({ ...order, stage: "disputed" });
    },
    remoteHistory: () => okAsync([]),
  };
}
