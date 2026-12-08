import { baseSepolia } from "viem/chains";
import { z } from "zod";

/** The only chain this app can transact on. Mainnet is deliberately not configurable. */
export const CHAIN = baseSepolia;

const address = z
  .string()
  .regex(/^0x[0-9a-fA-F]{40}$/)
  .transform((v) => v as `0x${string}`);

const schema = z.object({
  VITE_RPC_URL: z.url(),
  VITE_P2P_SUBGRAPH_URL: z.url(),
  VITE_P2P_DIAMOND_ADDRESS: address,
  VITE_USDC_ADDRESS: address,
});

const parsed = schema.safeParse(import.meta.env);

export const testnetConfig = parsed.success
  ? {
      rpcUrl: parsed.data.VITE_RPC_URL,
      subgraphUrl: parsed.data.VITE_P2P_SUBGRAPH_URL,
      diamondAddress: parsed.data.VITE_P2P_DIAMOND_ADDRESS,
      usdcAddress: parsed.data.VITE_USDC_ADDRESS,
    }
  : null;

export type TestnetConfig = NonNullable<typeof testnetConfig>;
