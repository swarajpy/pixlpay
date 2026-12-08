import { err, ok, type Result } from "neverthrow";
import { parseAmount } from "./money";

const VPA = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,255}@[a-zA-Z][a-zA-Z0-9]{1,64}$/;

export const isUpiId = (value: string) => VPA.test(value.trim());

export interface UpiPayment {
  upiId: string;
  name: string;
  amountInr: bigint | null;
  note: string;
}

export function parseUpiUri(raw: string): Result<UpiPayment, string> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return err("That is not a UPI payment link.");
  }
  if (url.protocol !== "upi:" || url.host.toLowerCase() !== "pay") {
    return err("Only upi://pay links are supported.");
  }
  const params = url.searchParams;
  if (params.getAll("pa").length !== 1) return err("The link must name exactly one UPI ID.");
  const upiId = params.get("pa")?.trim() ?? "";
  if (!isUpiId(upiId)) return err("The UPI ID in this link is not valid.");
  const currency = params.get("cu");
  if (currency && currency.toUpperCase() !== "INR") return err("Only INR payments are supported.");
  if (params.getAll("am").length > 1) return err("The link has more than one amount.");
  const am = params.get("am");
  let amountInr: bigint | null = null;
  if (am) {
    amountInr = parseAmount(am);
    if (amountInr === null || amountInr <= 0n) return err("The amount in this link is not valid.");
  }
  return ok({
    upiId,
    name: (params.get("pn") ?? "").slice(0, 80),
    amountInr,
    note: (params.get("tn") ?? "").slice(0, 120),
  });
}
