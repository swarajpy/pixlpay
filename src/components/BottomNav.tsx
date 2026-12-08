import { ArrowDownToLine, ArrowUpFromLine, History, Link2, ScanLine } from "lucide-react";
import { navigate } from "../lib/router";
import { cn } from "./ui";

export const TABS = [
  { path: "/", label: "Cash out", icon: ArrowUpFromLine },
  { path: "/buy", label: "Buy", icon: ArrowDownToLine },
  { path: "/scan", label: "Scan", icon: ScanLine },
  { path: "/link", label: "Pay link", icon: Link2 },
  { path: "/activity", label: "Activity", icon: History },
];

export function BottomNav({ path }: { path: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden">
      {TABS.map(({ path: to, label, icon: Icon }) => (
        <button
          key={to}
          type="button"
          onClick={() => navigate(to)}
          aria-current={path === to ? "page" : undefined}
          className={cn(
            "flex h-16 flex-col items-center justify-center gap-1 text-[11px] text-hint",
            path === to && "font-semibold text-ink",
          )}
        >
          <Icon size={21} strokeWidth={1.75} />
          {label}
        </button>
      ))}
    </nav>
  );
}
