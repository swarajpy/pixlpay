import { createContext, useContext } from "react";
import type { PaymentAdapter } from "./core/adapters/interface";
import type { Account, Mode, NewOrder, Quote } from "./core/types";
import type { Wallet } from "./hooks/useWallet";

export interface AppState {
  mode: Mode;
  setMode: (mode: Mode) => void;
  wallet: Wallet;
  adapter: PaymentAdapter | null;
  quote: Quote | undefined;
  account: Account | undefined;
  loadError: string | null;
  /** Places an order and opens its tracker. Returns an error message on failure. */
  place: (input: NewOrder) => Promise<string | null>;
  open: (id: string) => void;
  toast: (message: string) => void;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error("AppContext is missing");
  return state;
}
