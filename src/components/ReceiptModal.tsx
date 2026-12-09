import { Capacitor } from "@capacitor/core";
import { Copy, Download, FlaskConical, Share2 } from "lucide-react";
import { useApp } from "../app-context";
import { CHAIN } from "../config/env";
import { formatInr, formatUsdc } from "../core/money";
import type { Order } from "../core/types";
import { Button, Row } from "./ui";

export const stamp = (o: Order) =>
  o.mode === "sandbox" ? "SIMULATED - NOT A PAYMENT" : "TESTNET - NO REAL MONEY";

function text(o: Order) {
  return [
    `PixlPay receipt (${stamp(o)})`,
    `Amount: ${formatInr(BigInt(o.inr))} / ${formatUsdc(BigInt(o.usdc))} USDC`,
    o.payeeUpi && `UPI ID: ${o.payeeUpi}`,
    `Reference: ${o.reference ?? o.id}`,
    `Time: ${new Date(o.settledAt ?? o.createdAt).toLocaleString("en-IN")}`,
    o.txHash && `${CHAIN.blockExplorers.default.url}/tx/${o.txHash}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function Receipt({ order }: { order: Order }) {
  const { toast } = useApp();

  const copy = () =>
    navigator.clipboard.writeText(text(order)).then(
      () => toast("Receipt copied"),
      () => toast("Copying is blocked in this browser"),
    );

  const share = () => navigator.share({ text: text(order) }).catch(() => undefined);

  const download = () => {
    const url = URL.createObjectURL(new Blob([text(order)], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `pixlpay-${order.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-warn bg-warn-bg px-4 py-5 text-warn">
        <FlaskConical size={28} strokeWidth={1.75} />
        <p className="mt-2 text-sm font-bold tracking-wide">{stamp(order)}</p>
      </div>
      <p className="num mt-5 text-center text-4xl font-semibold tracking-[-0.03em]">
        {formatInr(BigInt(order.inr))}
      </p>
      <p className="mt-1 text-center text-sm text-sub">Test order completed</p>
      <div className="mt-4 divide-y divide-line">
        <Row label="USDC">{formatUsdc(BigInt(order.usdc))}</Row>
        {order.payeeUpi && <Row label="UPI ID">{order.payeeUpi}</Row>}
        <Row label="Reference">{order.reference ?? order.id}</Row>
        <Row label="Time">
          {new Date(order.settledAt ?? order.createdAt).toLocaleString("en-IN")}
        </Row>
        {order.txHash && (
          <Row label="Transaction">
            <a
              className="underline"
              href={`${CHAIN.blockExplorers.default.url}/tx/${order.txHash}`}
              target="_blank"
              rel="noreferrer"
            >
              {order.txHash.slice(0, 10)}…
            </a>
          </Row>
        )}
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" onClick={copy}>
          <Copy size={18} strokeWidth={1.75} /> Copy
        </Button>
        {/* Android's web view cannot save blob downloads. */}
        {!Capacitor.isNativePlatform() && (
          <Button variant="secondary" onClick={download}>
            <Download size={18} strokeWidth={1.75} /> Save
          </Button>
        )}
        {"share" in navigator && (
          <Button variant="secondary" onClick={share}>
            <Share2 size={18} strokeWidth={1.75} /> Share
          </Button>
        )}
      </div>
    </div>
  );
}
