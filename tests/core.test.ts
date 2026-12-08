import { describe, expect, it } from "vitest";
import { createMockAdapter, simulate } from "../src/core/adapters/mockpay";
import { inrToUsdc, parseAmount, UNIT, usdcToInr } from "../src/core/money";
import { parseUpiUri } from "../src/core/upi";

const input = {
  kind: "sell" as const,
  usdc: 10n * UNIT,
  inr: 880n * UNIT,
  payeeUpi: "name@okaxis",
  payeeName: "",
  note: "",
};

describe("money", () => {
  it("parses decimals without floating point error", () => {
    expect(parseAmount("0.1")).toBe(100000n);
    expect(parseAmount("150")).toBe(150n * UNIT);
    expect(parseAmount("1.1234567")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
  });
  it("rounds USDC up so rupees are covered", () => {
    const usdc = inrToUsdc(100n * UNIT, 88n * UNIT);
    expect(usdcToInr(usdc, 88n * UNIT)).toBeGreaterThanOrEqual(100n * UNIT - 1n);
    expect(usdc).toBe(1136364n);
  });
});

describe("UPI links", () => {
  it("reads payee, name, amount and note", () => {
    const r = parseUpiUri(
      "upi://pay?pa=shop@okaxis&pn=Chai%20Point&am=120.50&tn=Order+7",
    )._unsafeUnwrap();
    expect(r).toEqual({
      upiId: "shop@okaxis",
      name: "Chai Point",
      amountInr: 120500000n,
      note: "Order 7",
    });
  });
  it.each([
    "https://pay?pa=a1@b1",
    "upi://pay?pa=bad",
    "upi://pay?pa=a1@bank&pa=b1@bank",
    "upi://pay?pa=a1@bank&am=0",
    "upi://pay?pa=a1@bank&cu=USD",
  ])("rejects %s", (uri) => {
    expect(parseUpiUri(uri).isErr()).toBe(true);
  });
});

describe("sandbox", () => {
  const adapter = createMockAdapter(() => 1000);
  it("walks a sell order to settlement", async () => {
    const order = (await adapter.createOrder(input))._unsafeUnwrap();
    expect(order.usdcTotal).toBe((10n * UNIT + UNIT / 10n).toString());
    expect(simulate(order, 3500).stage).toBe("approved");
    expect(simulate(order, 6500).stage).toBe("matched");
    expect(simulate(order, 20000).stage).toBe("settled");
  });
  it("enforces minimum and limit", async () => {
    expect((await adapter.createOrder({ ...input, usdc: 4n * UNIT })).isErr()).toBe(true);
    expect((await adapter.createOrder({ ...input, usdc: 999n * UNIT })).isErr()).toBe(true);
  });
  it("expires an unpaid buy order and does not settle it", async () => {
    const order = (await adapter.createOrder({ ...input, kind: "buy" }))._unsafeUnwrap();
    expect(simulate(order, 7000).stage).toBe("matched");
    expect(simulate(order, order.expiresAt + 1).stage).toBe("cancelled");
  });
});
