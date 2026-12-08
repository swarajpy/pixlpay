import { Delete } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "./ui";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"];
const VALID = /^\d{0,7}(\.\d{0,2})?$/;

export function AmountPad({
  value,
  onChange,
  unit,
  sub,
  chips,
}: {
  value: string;
  onChange: (v: string) => void;
  unit: "USDC" | "INR";
  sub: string;
  chips: number[];
}) {
  const id = useId();
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const set = (next: string) => VALID.test(next) && onChange(next);
  const press = (k: string) =>
    set(k === "del" ? value.slice(0, -1) : value === "0" && k !== "." ? k : value + k);
  const symbol = unit === "INR" ? "₹" : "$";

  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Amount in {unit}
      </label>
      <div className="flex items-baseline justify-center gap-1 pt-1">
        <span className="num text-3xl text-hint">{symbol}</span>
        <input
          id={id}
          value={value}
          onChange={(e) => set(e.target.value)}
          inputMode={touch ? "none" : "decimal"}
          placeholder="0"
          autoComplete="off"
          style={{ width: `${Math.max(value.length, 1)}ch` }}
          className="num max-w-[9ch] bg-transparent text-center text-6xl font-semibold tracking-[-0.04em] outline-none placeholder:text-line"
        />
      </div>
      <p className="num mt-1 text-center text-sm text-sub">{sub}</p>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(String(c))}
            className={cn(
              "num h-9 rounded-full border border-line bg-surface text-sm",
              value === String(c) && "border-ink bg-ink text-white",
            )}
          >
            {symbol}
            {c}
          </button>
        ))}
      </div>
      {touch && (
        <div className="mt-3 grid grid-cols-3">
          {KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => press(k)}
              aria-label={k === "del" ? "Delete" : k}
              className="num flex h-11 items-center justify-center rounded-xl text-2xl active:bg-line"
            >
              {k === "del" ? <Delete size={22} strokeWidth={1.75} /> : k}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
