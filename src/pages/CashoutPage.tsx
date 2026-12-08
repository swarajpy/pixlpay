import { useState } from "react";
import { useApp } from "../app-context";
import { AmountPad } from "../components/AmountPad";
import { QuoteDetails } from "../components/QuoteDetails";
import { Button, ErrorNote, Field } from "../components/ui";
import { feeFor } from "../core/adapters/mockpay";
import { formatInr, parseAmount, usdcToInr } from "../core/money";
import { isUpiId } from "../core/upi";
import { load, save } from "../lib/storage";

const RECENT = "pixlpay.recentUpi";

export function CashoutPage() {
  const { quote, place, adapter, mode } = useApp();
  const [amount, setAmount] = useState("");
  const [upi, setUpi] = useState("");
  const [recent, setRecent] = useState(() => load<string[]>(RECENT, []));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const usdc = parseAmount(amount) ?? 0n;
  const inr = quote ? usdcToInr(usdc, quote.sellRate) : 0n;
  const ready = adapter && quote && usdc > 0n && isUpiId(upi) && !busy;

  async function submit() {
    setBusy(true);
    setError(null);
    const failure = await place({
      kind: "sell",
      usdc,
      inr,
      payeeUpi: upi.trim(),
      payeeName: "",
      note: "",
    });
    setBusy(false);
    if (failure) return setError(failure);
    const next = [upi.trim(), ...recent.filter((r) => r !== upi.trim())].slice(0, 3);
    setRecent(next);
    save(RECENT, next);
    setAmount("");
  }

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Cash out USDC to UPI</h1>
      <AmountPad
        value={amount}
        onChange={setAmount}
        unit="USDC"
        chips={[10, 50, 100, 250]}
        sub={`You get ${formatInr(inr)}`}
      />
      <div>
        <Field
          label="UPI ID"
          placeholder="name@bank"
          value={upi}
          onChange={(e) => setUpi(e.target.value)}
          error={upi.includes("@") && !isUpiId(upi) ? "Check the UPI ID" : null}
          autoCapitalize="none"
        />
        {recent.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {recent.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setUpi(r)}
                className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-sub"
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>
      {quote && (
        <QuoteDetails rate={quote.sellRate} fee={feeFor(quote, "sell", usdc)} mode={mode} />
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:static">
        <Button onClick={submit} disabled={!ready}>
          {busy ? "Placing order" : "Cash out"}
        </Button>
      </div>
    </div>
  );
}
