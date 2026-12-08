import { useSyncExternalStore } from "react";
import type { Order } from "../core/types";
import { load, save } from "../lib/storage";

const KEY = "pixlpay.orders";
let orders = load<Order[]>(KEY, []);
const listeners = new Set<() => void>();

export function upsertOrder(order: Order) {
  const exists = orders.some((o) => o.id === order.id && o.mode === order.mode);
  orders = exists
    ? orders.map((o) => (o.id === order.id && o.mode === order.mode ? order : o))
    : [order, ...orders].slice(0, 100);
  save(KEY, orders);
  for (const fn of listeners) fn();
}

export const useOrderHistory = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => orders,
  );
