/** All amounts are integers with 6 decimals, matching USDC and the protocol's fiat scale. */
export const UNIT = 1_000_000n;
export const MIN_USDC = 5n * UNIT;

export function parseAmount(input: string): bigint | null {
  const m = /^(\d{1,9})(?:\.(\d{0,6}))?$/.exec(input.trim());
  if (!m) return null;
  return BigInt(m[1] ?? "0") * UNIT + BigInt((m[2] ?? "").padEnd(6, "0"));
}

export function usdcToInr(usdc: bigint, rate: bigint): bigint {
  return (usdc * rate) / UNIT;
}

/** Rounds up so the USDC always covers the rupee figure. */
export function inrToUsdc(inr: bigint, rate: bigint): bigint {
  if (rate <= 0n) return 0n;
  return (inr * UNIT + rate - 1n) / rate;
}

function format(value: bigint, locale: string, min: number, max: number): string {
  return (Number(value) / Number(UNIT)).toLocaleString(locale, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  });
}

export const formatInr = (v: bigint) => `₹${format(v, "en-IN", 2, 2)}`;
export const formatUsdc = (v: bigint) => format(v, "en-US", 2, 6);
