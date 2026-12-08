import { ChevronDown } from "lucide-react";
import { formatInr, formatUsdc, MIN_USDC } from "../core/money";
import { Card, Row } from "./ui";

export function QuoteDetails({ rate, fee, mode }: { rate: bigint; fee: bigint; mode: string }) {
  return (
    <Card>
      <details className="group px-4">
        <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-sm">
          <span className="num">
            1 USDC = {formatInr(rate)}
            {mode === "sandbox" && <span className="text-hint"> (example)</span>}
          </span>
          <ChevronDown
            size={18}
            strokeWidth={1.75}
            className="text-sub transition group-open:rotate-180"
          />
        </summary>
        <div className="border-t border-line py-1">
          <Row label="Small-order fee">{formatUsdc(fee)} USDC</Row>
          <Row label="Minimum">{formatUsdc(MIN_USDC)} USDC</Row>
          <Row label="Typical time">1 to 4 min</Row>
        </div>
      </details>
    </Card>
  );
}
