import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppContext, type AppState } from "./app-context";
import { BottomNav } from "./components/BottomNav";
import { OrderTrackerSheet } from "./components/OrderTrackerSheet";
import { Toast } from "./components/Toast";
import { TopBar } from "./components/TopBar";
import { ErrorNote } from "./components/ui";
import { testnetConfig } from "./config/env";
import type { PaymentAdapter } from "./core/adapters/interface";
import { createMockAdapter } from "./core/adapters/mockpay";
import type { Mode, NewOrder } from "./core/types";
import { upsertOrder, useOrderHistory } from "./hooks/useOrderHistory";
import { useWallet } from "./hooks/useWallet";
import { usePath } from "./lib/router";
import { load, save } from "./lib/storage";
import { ActivityPage } from "./pages/ActivityPage";
import { BuyPage } from "./pages/BuyPage";
import { CashoutPage } from "./pages/CashoutPage";
import { ClientCheckoutPage } from "./pages/ClientCheckoutPage";
import { PayLinkPage } from "./pages/PayLinkPage";
import { ScanPayPage } from "./pages/ScanPayPage";

const sandbox = createMockAdapter();

const PAGES: Record<string, () => React.ReactNode> = {
  "/": CashoutPage,
  "/buy": BuyPage,
  "/scan": ScanPayPage,
  "/link": PayLinkPage,
  "/pay": ClientCheckoutPage,
  "/activity": ActivityPage,
};

export function App() {
  const path = usePath();
  const wallet = useWallet();
  const { client, address } = wallet;
  const [mode, setModeState] = useState<Mode>(() =>
    testnetConfig && load<Mode>("pixlpay.mode", "sandbox") === "testnet" ? "testnet" : "sandbox",
  );
  const [live, setLive] = useState<PaymentAdapter | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const toastTimer = useRef(0);
  const orders = useOrderHistory();

  // The protocol SDK is large, so it loads only when testnet is actually used.
  useEffect(() => {
    setLive(null);
    if (mode !== "testnet" || !testnetConfig || !client || !address) return;
    let current = true;
    void import("./core/adapters/p2pdotme").then(({ createP2pAdapter }) => {
      if (current && testnetConfig) setLive(createP2pAdapter(testnetConfig, client, address));
    });
    return () => {
      current = false;
    };
  }, [mode, client, address]);

  const adapter = mode === "sandbox" ? sandbox : live;

  const quote = useQuery({
    queryKey: ["quote", mode, wallet.address],
    enabled: Boolean(adapter),
    refetchInterval: 30_000,
    queryFn: async () => {
      const r = await adapter?.getQuote();
      if (!r || r.isErr()) throw new Error(r?.error ?? "Not ready");
      return r.value;
    },
  });
  const account = useQuery({
    queryKey: ["account", mode, wallet.address],
    enabled: Boolean(adapter),
    queryFn: async () => {
      const r = await adapter?.getAccount();
      if (!r || r.isErr()) throw new Error(r?.error ?? "Not ready");
      return r.value;
    },
  });

  const toast = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setMessage(""), 2200);
  }, []);

  const state: AppState = {
    mode,
    setMode: (next) => {
      setModeState(next);
      save("pixlpay.mode", next);
    },
    wallet,
    adapter,
    quote: quote.data,
    account: account.data,
    loadError: quote.error?.message ?? account.error?.message ?? null,
    place: async (input: NewOrder) => {
      if (!adapter) return "Connect a wallet first.";
      const result = await adapter.createOrder(input);
      if (result.isErr()) return result.error;
      upsertOrder(result.value);
      setOpenId(result.value.id);
      return null;
    },
    open: setOpenId,
    toast,
  };

  const Page = PAGES[path] ?? CashoutPage;
  const checkout = path === "/pay";
  // Orders found only on the network have no local record and are listed read-only.
  const openOrder = orders.find((o) => o.id === openId && o.mode === mode);
  const closeSheet = useCallback(() => setOpenId(null), []);

  useEffect(() => {
    if (openId && !openOrder) {
      toast("This order was made on another device, so only its status is shown.");
      setOpenId(null);
    }
  }, [openId, openOrder, toast]);

  return (
    <AppContext.Provider value={state}>
      <TopBar path={path} bare={checkout} />
      <main className="mx-auto max-w-[440px] px-4 pt-4 pb-28 sm:pb-10">
        {mode === "testnet" && !wallet.address && !checkout && path !== "/activity" && (
          <p className="mb-3 rounded-xl bg-warn-bg px-3.5 py-2.5 text-sm text-warn">
            Connect your wallet in Activity to use testnet.
          </p>
        )}
        {state.loadError && (
          <div className="mb-3">
            <ErrorNote>{state.loadError}</ErrorNote>
          </div>
        )}
        <Page />
      </main>
      {!checkout && <BottomNav path={PAGES[path] ? path : "/"} />}
      {openOrder && <OrderTrackerSheet order={openOrder} onClose={closeSheet} />}
      <Toast message={message} />
    </AppContext.Provider>
  );
}
