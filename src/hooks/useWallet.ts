import { useCallback, useEffect, useState } from "react";
import {
  type Address,
  createWalletClient,
  custom,
  type EIP1193Provider,
  type WalletClient,
} from "viem";
import { CHAIN } from "../config/env";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

export interface Wallet {
  address: Address | null;
  client: WalletClient | null;
  error: string | null;
  connect: () => Promise<void>;
}

export function useWallet(): Wallet {
  const [address, setAddress] = useState<Address | null>(null);
  const [client, setClient] = useState<WalletClient | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setError(null);
    const provider = window.ethereum;
    if (!provider) {
      setError("No browser wallet found. Install MetaMask or Coinbase Wallet.");
      return;
    }
    try {
      const next = createWalletClient({ chain: CHAIN, transport: custom(provider) });
      const [account] = await next.requestAddresses();
      if (!account) return;
      try {
        await next.switchChain({ id: CHAIN.id });
      } catch {
        await next.addChain({ chain: CHAIN });
      }
      setClient(createWalletClient({ account, chain: CHAIN, transport: custom(provider) }));
      setAddress(account);
    } catch {
      setError("The wallet connection was not completed.");
    }
  }, []);

  useEffect(() => {
    const reset = () => {
      setAddress(null);
      setClient(null);
    };
    window.ethereum?.on("accountsChanged", reset);
    return () => window.ethereum?.removeListener("accountsChanged", reset);
  }, []);

  return { address, client, error, connect };
}
