import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Gauge, Info, Wallet } from "lucide-react";
import { useState } from "react";
import { useApp } from "../app-context";
import { Button, Card, cn, ErrorNote, Pill, Row, Sheet } from "../components/ui";
import { ZkLimitModal } from "../components/ZkLimitModal";
import { testnetConfig } from "../config/env";
import { simulate } from "../core/adapters/mockpay";
import { formatInr, formatUsdc } from "../core/money";
import { isOpen, type Order } from "../core/types";
import { useOrderHistory } from "../hooks/useOrderHistory";

const FILTERS = ["All", "Pending", "Settled", "Cancelled"] as const;
const LABEL = { buy: "Buy", sell: "Cash out", pay: "Payment" };

export function ActivityPage() {
  const { mode, setMode, account, wallet, adapter, open } = useApp();
  const local = useOrderHistory();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [sheet, setSheet] = useState<"limits" | "about" | null>(null);

  const remote = useQuery({
    queryKey: ["history", mode, wallet.address],
    enabled: mode === "testnet" && Boolean(adapter),
    queryFn: async () => {
      const result = await adapter?.remoteHistory();
      if (!result || result.isErr()) throw new Error(result?.error ?? "No adapter");
      return result.value;
    },
  });

  const byId = new Map<string, Order>();
  for (const o of remote.data ?? []) byId.set(o.id, o);
  for (const o of local) {
    if (o.mode === mode) byId.set(o.id, mode === "sandbox" ? simulate(o, Date.now()) : o);
  }
  const list = [...byId.values()]
    .sort((a, b) => b.createdAt - a.createdAt)
    .filter((o) =>
      filter === "All" ? true : filter === "Pending" ? isOpen(o) : o.stage === filter.toLowerCase(),
    );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-[-0.02em]">Activity</h1>

      <Card className="p-4">
        <div className="grid grid-cols-2 rounded-xl bg-bg p-1 text-sm font-medium">
          {(["sandbox", "testnet"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              disabled={m === "testnet" && !testnetConfig}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-lg py-2 text-sub disabled:text-hint/60",
                mode === m && "bg-surface text-ink shadow-sm",
              )}
            >
              {m === "sandbox" ? "Sandbox" : "Base Sepolia"}
            </button>
          ))}
        </div>
        {!testnetConfig && (
          <p className="mt-2 text-xs text-hint">
            Testnet needs the addresses listed in .env.example.
          </p>
        )}
        <Row label="Balance">{account ? `${formatUsdc(account.balance)} USDC` : "Not loaded"}</Row>
        {mode === "testnet" && (
          <>
            {wallet.address ? (
              <Row label="Wallet">{`${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)}`}</Row>
            ) : (
              <Button onClick={() => void wallet.connect()}>
                <Wallet size={18} strokeWidth={1.75} /> Connect wallet
              </Button>
            )}
            {wallet.error && <ErrorNote>{wallet.error}</ErrorNote>}
          </>
        )}
        <div className="mt-2 flex gap-2">
          <Button variant="secondary" onClick={() => setSheet("limits")}>
            <Gauge size={18} strokeWidth={1.75} /> Limits
          </Button>
          <Button variant="secondary" onClick={() => setSheet("about")}>
            <Info size={18} strokeWidth={1.75} /> About risk
          </Button>
        </div>
      </Card>

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full border border-line bg-surface px-3 py-1.5 text-sm",
              filter === f && "border-ink bg-ink text-white",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {remote.error && <ErrorNote>{remote.error.message}</ErrorNote>}
      {list.length === 0 ? (
        <p className="py-8 text-center text-sm text-hint">No orders here yet.</p>
      ) : (
        <Card className="divide-y divide-line">
          {list.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => open(o.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {LABEL[o.kind]}
                  {o.payeeName || o.payeeUpi ? ` · ${o.payeeName || o.payeeUpi}` : ""}
                </span>
                <span className="block text-xs text-hint">
                  {new Date(o.createdAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </span>
              <span className="text-right">
                <span className="num block text-sm font-semibold">{formatInr(BigInt(o.inr))}</span>
                <Pill
                  tone={o.stage === "settled" ? "ok" : o.stage === "cancelled" ? "bad" : "warn"}
                >
                  {o.stage === "settled"
                    ? "Settled"
                    : o.stage === "cancelled"
                      ? "Cancelled"
                      : o.stage === "disputed"
                        ? "Disputed"
                        : "Pending"}
                </Pill>
              </span>
              <ChevronRight size={16} strokeWidth={1.75} className="text-hint" />
            </button>
          ))}
        </Card>
      )}

      {sheet === "limits" && <ZkLimitModal onClose={() => setSheet(null)} />}
      {sheet === "about" && (
        <Sheet title="Before you use this" onClose={() => setSheet(null)}>
          <div className="space-y-3 text-sm text-sub">
            <p>
              PixlPay is a test build. It runs on a simulator or the Base Sepolia testnet and cannot
              move real funds.
            </p>
            <p>
              The protocol settles rupees through a peer-to-peer network of strangers. It is not a
              bank or a registered exchange.
            </p>
            <p>
              In India, moving money across borders with stablecoins outside authorised channels can
              breach FEMA, and people receiving peer-to-peer UPI payments can have their bank
              accounts frozen. Get legal advice before taking any version of this further.
            </p>
          </div>
        </Sheet>
      )}
    </div>
  );
}
