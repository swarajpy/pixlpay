import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("popstate", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("popstate", fn);
  };
}

export function navigate(to: string) {
  window.history.pushState(null, "", to);
  for (const fn of listeners) fn();
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);
