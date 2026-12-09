import { Capacitor } from "@capacitor/core";
import { Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { useApp } from "../app-context";
import { Button, Card, Field } from "../components/ui";
import { MIN_USDC, parseAmount } from "../core/money";
import { isUpiId } from "../core/upi";
import { navigate } from "../lib/router";

export function PayLinkPage() {
  const { toast } = useApp();
  const [form, setForm] = useState({ amount: "", upi: "", client: "", note: "" });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const amount = parseAmount(form.amount);
  const valid = amount !== null && amount >= MIN_USDC && isUpiId(form.upi);
  const query = new URLSearchParams({ amount: form.amount, upi: form.upi.trim() });
  if (form.client) query.set("client", form.client);
  if (form.note) query.set("note", form.note);
  const path = `/pay?${query}`;
  const native = Capacitor.isNativePlatform();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Pay link</h1>
        <p className="mt-1 text-sm text-sub">
          A test invoice link. It is for demos and does not collect real payments.
        </p>
      </div>
      <Field
        label="Invoice amount (USDC)"
        inputMode="decimal"
        value={form.amount}
        onChange={set("amount")}
        hint="Minimum 5 USDC"
        className="num"
      />
      <Field
        label="Your UPI ID"
        placeholder="name@bank"
        value={form.upi}
        onChange={set("upi")}
        autoCapitalize="none"
      />
      <Field
        label="Client name (optional)"
        value={form.client}
        onChange={set("client")}
        maxLength={60}
      />
      <Field label="Milestone or note" value={form.note} onChange={set("note")} maxLength={120} />
      {/* Inside the Android app the origin is local, so a copied link would not open anywhere. */}
      {native && <p className="text-sm text-sub">Sharing links needs the web version.</p>}
      {valid && !native && (
        <Card className="p-4">
          <p className="num text-xs break-all text-sub">{window.location.origin + path}</p>
        </Card>
      )}
      {!native && (
        <Button
          disabled={!valid}
          onClick={() =>
            navigator.clipboard.writeText(window.location.origin + path).then(
              () => toast("Link copied"),
              () => toast("Copying is blocked in this browser"),
            )
          }
        >
          <Copy size={18} strokeWidth={1.75} /> Copy link
        </Button>
      )}
      <Button variant="secondary" disabled={!valid} onClick={() => navigate(path)}>
        <ExternalLink size={18} strokeWidth={1.75} /> Preview checkout
      </Button>
    </div>
  );
}
