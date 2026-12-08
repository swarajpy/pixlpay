import type { ResultAsync } from "neverthrow";
import type { Account, Mode, NewOrder, Order, Quote } from "../types";

export interface PaymentAdapter {
  readonly mode: Mode;
  getQuote(): ResultAsync<Quote, string>;
  getAccount(): ResultAsync<Account, string>;
  createOrder(input: NewOrder): ResultAsync<Order, string>;
  /** Reads current state and performs the next automatic step, if one is due. */
  advance(order: Order): ResultAsync<Order, string>;
  /** Buy orders only: the user states they have sent the rupees. */
  markPaid(order: Order): ResultAsync<Order, string>;
  cancel(order: Order): ResultAsync<Order, string>;
  dispute(order: Order, utr: string): ResultAsync<Order, string>;
  /** Orders known to the network, in addition to local history. */
  remoteHistory(): ResultAsync<Order[], string>;
}

export const ORDER_WINDOW_MS = 5 * 60 * 1000;
