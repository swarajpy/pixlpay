import { Camera, CameraOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "../app-context";
import { Button, Card, ErrorNote, Field, Row } from "../components/ui";
import { formatInr, formatUsdc, inrToUsdc, parseAmount } from "../core/money";
import { parseUpiUri, type UpiPayment } from "../core/upi";

const SAMPLES = [
  ["Tea stall", "upi://pay?pa=teastall@pixl&pn=Test%20Tea%20Stall&am=640&cu=INR"],
  ["Bookshop", "upi://pay?pa=books@pixl&pn=Test%20Bookshop&tn=Two%20books"],
] as const;

function Scanner({ onResult, onFail }: { onResult: (v: string) => void; onFail: () => void }) {
  useEffect(() => {
    let stopped = false;
    let stop: (() => Promise<void>) | null = null;
    const started = import("html5-qrcode").then(async ({ Html5Qrcode }) => {
      if (stopped) return;
      const scanner = new Html5Qrcode("qr-view");
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 230 },
        (decoded) => {
          if (!stopped) onResult(decoded);
        },
        () => undefined,
      );
      stop = async () => {
        await scanner.stop();
        scanner.clear();
      };
    });
    started.catch(() => !stopped && onFail());
    return () => {
      stopped = true;
      void started.then(() => stop?.()).catch(() => undefined);
    };
  }, [onResult, onFail]);
  return <div id="qr-view" className="min-h-64 overflow-hidden rounded-2xl bg-ink" />;
}

export function ScanPayPage() {
  const { quote, place, adapter, mode } = useApp();
  const [scanning, setScanning] = useState(false);
  const [denied, setDenied] = useState(false);
  const [text, setText] = useState("");
  const [payment, setPayment] = useState<UpiPayment | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [handlers] = useState(() => ({
    result: (raw: string) => {
      setScanning(false);
      setText(raw);
      parseUpiUri(raw).match(
        (p) => {
          setPayment(p);
          setError(null);
        },
        (m) => {
          setPayment(null);
          setError(m);
        },
      );
    },
    fail: () => {
      setScanning(false);
      setDenied(true);
    },
  }));

  const inr = payment?.amountInr ?? parseAmount(typed) ?? 0n;
  const usdc = quote ? inrToUsdc(inr, quote.sellRate) : 0n;

  async function pay() {
    if (!payment) return;
    setBusy(true);
    setError(null);
    const failure = await place({
      kind: "pay",
      usdc,
      inr,
      payeeUpi: payment.upiId,
      payeeName: payment.name,
      note: payment.note,
    });
    setBusy(false);
    if (failure) return setError(failure);
    setPayment(null);
    setText("");
    setTyped("");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-[-0.02em]">Scan and pay</h1>
      {scanning ? (
        <>
          <Scanner onResult={handlers.result} onFail={handlers.fail} />
          <Button variant="secondary" onClick={() => setScanning(false)}>
            Stop camera
          </Button>
        </>
      ) : (
        <Button
          variant="secondary"
          onClick={() => {
            setDenied(false);
            setScanning(true);
          }}
        >
          <Camera size={18} strokeWidth={1.75} /> Open camera
        </Button>
      )}
      {denied && (
        <p className="flex gap-2 rounded-xl bg-warn-bg px-3.5 py-3 text-sm text-warn">
          <CameraOff size={18} strokeWidth={1.75} className="shrink-0" />
          The camera is not available. Allow access in your browser, or paste the link below.
        </p>
      )}
      <Field
        label="UPI payment link"
        placeholder="upi://pay?pa=..."
        value={text}
        onChange={(e) => {
          if (e.target.value) return handlers.result(e.target.value);
          setText("");
          setPayment(null);
          setError(null);
        }}
      />
      {mode === "sandbox" && !payment && (
        <div className="flex gap-2">
          {SAMPLES.map(([label, uri]) => (
            <button
              key={label}
              type="button"
              onClick={() => handlers.result(uri)}
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm"
            >
              Try: {label}
            </button>
          ))}
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {payment && (
        <>
          <Card className="divide-y divide-line px-4">
            {payment.name && <Row label="Name in QR">{payment.name}</Row>}
            <Row label="UPI ID">{payment.upiId}</Row>
            {payment.note && <Row label="Note">{payment.note}</Row>}
            {payment.amountInr && <Row label="Amount">{formatInr(payment.amountInr)}</Row>}
            <Row label="Costs">{formatUsdc(usdc)} USDC</Row>
          </Card>
          {!payment.amountInr && (
            <Field
              label="Amount in rupees"
              inputMode="decimal"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="num"
            />
          )}
          <Button onClick={pay} disabled={!adapter || usdc <= 0n || busy}>
            {busy ? "Placing order" : `Pay ${formatInr(inr)}`}
          </Button>
        </>
      )}
    </div>
  );
}
