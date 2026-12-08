import { Check, Copy, LoaderCircle } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useApp } from "../app-context";
import { formatInr, formatUsdc } from "../core/money";
import { isOpen, type Order, type Stage } from "../core/types";
import { useOrderRunner } from "../hooks/useVibeOrder";
import { Receipt } from "./ReceiptModal";
import { Button, cn, ErrorNote, Field, Row, Sheet } from "./ui";

const SELL_STEPS: [Stage, string][] = [
  ["placed", "Order placed"],
  ["approved", "USDC approved"],
  ["matched", "Provider matched"],
  ["sent", "UPI sent"],
  ["settled", "Settled"],
];
const BUY_STEPS: [Stage, string][] = [
  ["placed", "Order placed"],
  ["matched", "Pay the provider"],
  ["sent", "Payment marked"],
  ["settled", "USDC credited"],
];

function useCountdown(until: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

function PayDetails({ order, onPaid, busy }: { order: Order; onPaid: () => void; busy: boolean }) {
  const { toast } = useApp();
  const [qr, setQr] = useState("");
  const amount = (Number(BigInt(order.inr)) / 1e6).toFixed(2);

  useEffect(() => {
    // Sandbox providers do not exist, so their QR deliberately cannot be paid.
    const uri =
      order.mode === "sandbox"
        ? `PixlPay sandbox, not payable: ${amount} INR`
        : `upi://pay?pa=${encodeURIComponent(order.payeeUpi)}&am=${amount}&cu=INR`;
    void QRCode.toDataURL(uri, { margin: 1, width: 360 }).then(setQr);
  }, [order.mode, order.payeeUpi, amount]);

  if (!order.payeeUpi)
    return <p className="text-sm text-sub">Waiting for the provider's UPI ID.</p>;

  return (
    <div className="rounded-2xl border border-line p-4 text-center">
      {qr && <img src={qr} alt="Payment QR code" className="mx-auto size-44" />}
      <p className="num mt-2 text-2xl font-semibold">{formatInr(BigInt(order.inr))}</p>
      <button
        type="button"
        className="num mx-auto mt-1 flex items-center gap-1.5 text-sm text-sub"
        onClick={() =>
          navigator.clipboard.writeText(order.payeeUpi).then(
            () => toast("UPI ID copied"),
            () => toast("Copying is blocked in this browser"),
          )
        }
      >
        {order.payeeUpi} <Copy size={14} strokeWidth={1.75} />
      </button>
      <p className="mt-2 text-xs text-warn">
        {order.mode === "sandbox"
          ? "Sandbox: do not send any money."
          : "Testnet: do not send real money."}
      </p>
      <Button className="mt-3" onClick={onPaid} disabled={busy}>
        I've paid (test)
      </Button>
    </div>
  );
}

export function OrderTrackerSheet({ order, onClose }: { order: Order; onClose: () => void }) {
  const { adapter } = useApp();
  const runner = useOrderRunner(adapter, order);
  const timer = useCountdown(order.expiresAt);
  const [disputing, setDisputing] = useState(false);
  const [utr, setUtr] = useState("");

  if (order.stage === "settled") {
    return (
      <Sheet title="Receipt" onClose={onClose}>
        <Receipt order={order} />
      </Sheet>
    );
  }

  const steps = order.kind === "buy" ? BUY_STEPS : SELL_STEPS;
  const index = steps.findIndex(([s]) => s === order.stage);
  const waiting = order.stage === "placed" || order.stage === "approved";
  const needsWallet = !adapter || adapter.mode !== order.mode;

  return (
    <Sheet
      title={`${order.kind === "buy" ? "Buying" : "Paying"} ${formatInr(BigInt(order.inr))}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {order.stage === "cancelled" ? (
          <ErrorNote>This order was cancelled or expired. No USDC was taken.</ErrorNote>
        ) : order.stage === "disputed" ? (
          <p className="rounded-xl bg-warn-bg px-3.5 py-3 text-sm text-warn">
            A dispute is open. The protocol's reviewers decide the outcome.
          </p>
        ) : (
          <>
            {(waiting || (order.kind === "buy" && order.stage === "matched")) && (
              <p className="flex justify-between rounded-xl bg-warn-bg px-3.5 py-2.5 text-sm text-warn">
                <span>Time left</span>
                <span className="num font-semibold">{timer}</span>
              </p>
            )}
            <ol>
              {steps.map(([stage, label], i) => {
                const done = i <= index;
                return (
                  <li key={stage} className="flex items-center gap-3 py-2">
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border border-line",
                        done && "border-ink bg-ink text-white",
                      )}
                    >
                      {done && <Check size={14} strokeWidth={2} />}
                      {i === index + 1 && (
                        <LoaderCircle size={14} strokeWidth={1.75} className="animate-spin" />
                      )}
                    </span>
                    <span className={cn("text-sm", done ? "font-medium" : "text-hint")}>
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {needsWallet && isOpen(order) && (
          <ErrorNote>Switch to {order.mode} mode and connect your wallet to continue.</ErrorNote>
        )}
        {runner.error && (
          <div className="space-y-2">
            <ErrorNote>{runner.error}</ErrorNote>
            <Button variant="secondary" onClick={runner.retry}>
              Try again
            </Button>
          </div>
        )}
        {order.kind === "buy" && order.stage === "matched" && (
          <PayDetails order={order} onPaid={() => void runner.markPaid()} busy={runner.busy} />
        )}

        <div className="divide-y divide-line">
          <Row label="USDC">
            {formatUsdc(BigInt(order.kind === "buy" ? order.usdc : order.usdcTotal))}
          </Row>
          {order.kind !== "buy" && <Row label="To">{order.payeeUpi}</Row>}
        </div>

        {waiting && !needsWallet && (
          <Button variant="secondary" onClick={() => void runner.cancel()} disabled={runner.busy}>
            Cancel order
          </Button>
        )}
        {order.stage === "sent" && !needsWallet && !disputing && (
          <Button variant="secondary" onClick={() => setDisputing(true)}>
            Raise dispute
          </Button>
        )}
        {disputing && order.stage === "sent" && (
          <div className="space-y-2">
            <Field
              label="UPI reference number (UTR)"
              value={utr}
              inputMode="numeric"
              onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
              hint="12 digits, from the payment app"
            />
            <Button
              onClick={() => void runner.dispute(utr)}
              disabled={utr.length !== 12 || runner.busy}
            >
              Submit dispute
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
