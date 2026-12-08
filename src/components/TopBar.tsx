import { useApp } from "../app-context";
import { navigate } from "../lib/router";
import { TABS } from "./BottomNav";
import { Logo } from "./Logo";
import { cn, Pill } from "./ui";

export function TopBar({ path, bare }: { path: string; bare?: boolean }) {
  const { mode } = useApp();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[440px] items-center justify-between px-4">
        <button type="button" onClick={() => navigate("/")} aria-label="PixlPay home">
          <Logo />
        </button>
        <Pill tone="warn">{mode === "sandbox" ? "Sandbox" : "Testnet"}</Pill>
      </div>
      {!bare && (
        <nav className="mx-auto hidden max-w-[440px] gap-1 px-3 pb-2 sm:flex">
          {TABS.map((t) => (
            <button
              key={t.path}
              type="button"
              onClick={() => navigate(t.path)}
              aria-current={path === t.path ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm text-sub",
                path === t.path && "bg-ink text-white",
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
