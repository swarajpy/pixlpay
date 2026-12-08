import { useApp } from "../app-context";
import { Row, Sheet } from "./ui";

export function ZkLimitModal({ onClose }: { onClose: () => void }) {
  const { account, mode } = useApp();
  return (
    <Sheet title="Order limits" onClose={onClose}>
      <div className="divide-y divide-line">
        <Row label="Per buy order">{account ? `${account.buyLimit} USDC` : "Not loaded"}</Row>
        <Row label="Per sell or pay order">
          {account ? `${account.sellLimit} USDC` : "Not loaded"}
        </Row>
      </div>
      <p className="mt-3 text-sm text-sub">
        {mode === "sandbox"
          ? "These are example limits for the simulator."
          : "These limits are read from the contract for your wallet."}{" "}
        Identity verification to raise limits is not set up in this build.
      </p>
    </Sheet>
  );
}
