import { useState } from "react";
import { useApp } from "../app-context";
import { AmountPad } from "../components/AmountPad";
import { QuoteDetails } from "../components/QuoteDetails";
import { Button, cn, ErrorNote } from "../components/ui";
import { feeFor } from "../core/adapters/mockpay";
import { formatInr, formatUsdc, inrToUsdc, parseAmount, usdcToInr } from "../core/money";

export function BuyPage() {
  const { quote, place, adapter, mode } = useApp();
  const [unit, setUnit] = useState<"INR" | "USDC">("INR");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const value = parseAmount(amount) ?? 0n;
  const usdc = unit === "USDC" ? value : quote ? inrToUsdc(value, quote.buyRate) : 0n;
  const inr = unit === "INR" ? value : quote ? usdcToInr(value, quote.buyRate) : 0n;

  async function submit() {
    setBusy(true);
    setError(null);
    const failure = await place({ kind: "buy", usdc, inr, payeeUpi: "", payeeName: "", note: "" });
    setBusy(false);
    if (failure) return setError(failure);
    setAmount("");
  }

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Buy USDC with UPI</h1>
      <div className="mx-auto grid w-44 grid-cols-2 rounded-full border border-line bg-surface p-1 text-sm">
        {(["INR", "USDC"] as const).map((u) => (
          <button
            key={u}
            type="button"
            aria-pressed={unit === u}
            onClick={() => {
              setUnit(u);
              setAmount("");
            }}
            className={cn("rounded-full py-1 text-sub", unit === u && "bg-ink text-white")}
          >
            {u}
          </button>
        ))}
      </div>
      <AmountPad
        value={amount}
        onChange={setAmount}
        unit={unit}
        chips={unit === "INR" ? [500, 1000, 2000, 5000] : [10, 25, 50, 100]}
        sub={unit === "INR" ? `You get ${formatUsdc(usdc)} USDC` : `You pay ${formatInr(inr)}`}
      />
      {quote && <QuoteDetails rate={quote.buyRate} fee={feeFor(quote, "buy", usdc)} mode={mode} />}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:static">
        <Button onClick={submit} disabled={!adapter || usdc <= 0n || busy}>
          {busy ? "Placing order" : "Buy USDC"}
        </Button>
      </div>
    </div>
  );
}
