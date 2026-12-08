export type Mode = "sandbox" | "testnet";
export type OrderKind = "sell" | "buy" | "pay";
export type Stage =
  | "placed"
  | "approved"
  | "matched"
  | "sent"
  | "settled"
  | "cancelled"
  | "disputed";

/** Amounts are decimal strings of 6-decimal integers so orders survive JSON storage. */
export interface Order {
  id: string;
  mode: Mode;
  kind: OrderKind;
  stage: Stage;
  usdc: string;
  inr: string;
  /** USDC taken from the wallet, including any small-order fee. */
  usdcTotal: string;
  payeeUpi: string;
  payeeName: string;
  note: string;
  createdAt: number;
  expiresAt: number;
  matchedAt: number | null;
  paidAt: number | null;
  settledAt: number | null;
  reference: string | null;
  txHash: string | null;
}

export const isOpen = (o: Order) => o.stage !== "settled" && o.stage !== "cancelled";

export interface Quote {
  sellRate: bigint;
  buyRate: bigint;
  smallOrderThreshold: bigint;
  fees: Record<OrderKind, bigint>;
}

export interface Account {
  balance: bigint;
  buyLimit: number;
  sellLimit: number;
}

export interface NewOrder {
  kind: OrderKind;
  usdc: bigint;
  inr: bigint;
  payeeUpi: string;
  payeeName: string;
  note: string;
}
