import { useState } from "react";
import { useApp } from "../app-context";
import { Button, Card, ErrorNote, Row } from "../components/ui";
import { formatInr, formatUsdc, MIN_USDC, parseAmount, usdcToInr } from "../core/money";
import { isUpiId } from "../core/upi";

export function ClientCheckoutPage() {
  const { quote, place, adapter, mode, wallet } = useApp();
  const [query] = useState(() => new URLSearchParams(window.location.search));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const usdc = parseAmount(query.get("amount") ?? "");
  const upi = query.get("upi") ?? "";
  const client = (query.get("client") ?? "").slice(0, 60);
  const note = (query.get("note") ?? "").slice(0, 120);

  if (usdc === null || usdc < MIN_USDC || !isUpiId(upi)) {
    return (
      <ErrorNote>
        This payment link is incomplete or invalid. Ask the sender for a new one.
      </ErrorNote>
    );
  }
  const inr = quote ? usdcToInr(usdc, quote.sellRate) : 0n;

  async function pay() {
    if (!usdc) return;
    setBusy(true);
    setError(null);
    const failure = await place({ kind: "pay", usdc, inr, payeeUpi: upi, payeeName: "", note });
    setBusy(false);
    setError(failure);
  }

  return (
    <div className="space-y-4">
      <div className="py-4 text-center">
        <h1 className="text-sm font-medium text-sub">Test invoice</h1>
        <p className="num mt-2 text-5xl font-semibold tracking-[-0.04em]">${formatUsdc(usdc)}</p>
        <p className="num mt-1 text-sub">about {formatInr(inr)}</p>
      </div>
      <Card className="divide-y divide-line px-4">
        <Row label="Pays to">{upi}</Row>
        {client && <Row label="Billed to">{client}</Row>}
        {note && <Row label="For">{note}</Row>}
      </Card>
      <p className="rounded-xl bg-warn-bg px-3.5 py-3 text-sm text-warn">
        This is a {mode} checkout. No real money moves and this does not settle an invoice.
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
      {mode === "testnet" && !wallet.address ? (
        <Button onClick={() => void wallet.connect()}>Connect wallet</Button>
      ) : (
        <Button onClick={pay} disabled={!adapter || !quote || busy}>
          {busy ? "Placing order" : "Run test payment"}
        </Button>
      )}
    </div>
  );
}
