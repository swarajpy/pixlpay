import { useCallback, useEffect, useRef, useState } from "react";
import type { PaymentAdapter } from "../core/adapters/interface";
import { isOpen, type Order } from "../core/types";
import { upsertOrder } from "./useOrderHistory";

/**
 * Drives one open order. Polling stops after a failure so a wallet prompt the user
 * declined is not reopened until they choose to retry.
 */
export function useOrderRunner(adapter: PaymentAdapter | null, order: Order | undefined) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const latest = useRef(order);
  latest.current = order;
  const active = Boolean(order && adapter && order.mode === adapter.mode && isOpen(order));
  const id = order?.id;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the tracked order changes
  useEffect(() => setError(null), [id]);

  const run = useCallback(async (action: (o: Order) => ReturnType<PaymentAdapter["advance"]>) => {
    const current = latest.current;
    if (!current || lock.current) return;
    lock.current = true;
    setBusy(true);
    const result = await action(current);
    result.match(
      (next) => {
        upsertOrder(next);
        setError(null);
      },
      (message) => setError(message),
    );
    lock.current = false;
    setBusy(false);
  }, []);

  useEffect(() => {
    if (!active || !adapter || error) return;
    const every = adapter.mode === "sandbox" ? 1000 : 4000;
    const tick = () => void run((o) => adapter.advance(o));
    const timer = window.setInterval(tick, every);
    return () => window.clearInterval(timer);
  }, [active, adapter, error, run]);

  return {
    error,
    busy,
    retry: () => setError(null),
    markPaid: () => adapter && run((o) => adapter.markPaid(o)),
    cancel: () => adapter && run((o) => adapter.cancel(o)),
    dispute: (utr: string) => adapter && run((o) => adapter.dispute(o, utr)),
  };
}
