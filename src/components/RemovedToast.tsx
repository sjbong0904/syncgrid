"use client";

import { useEffect } from "react";
import { useSessionStore } from "@/store/session";

export function RemovedToast() {
  const lastRemoved = useSessionStore((state) => state.lastRemoved);
  const restoreRemoved = useSessionStore((state) => state.restoreRemoved);
  const clearRemoved = useSessionStore((state) => state.clearRemoved);

  useEffect(() => {
    if (!lastRemoved) return;
    const timer = setTimeout(() => {
      clearRemoved();
    }, 6000);
    return () => clearTimeout(timer);
  }, [lastRemoved, clearRemoved]);

  if (!lastRemoved) return null;

  return (
    <div
      role="status"
      className="pointer-events-auto fixed top-16 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-200 shadow-lg"
    >
      Removed {lastRemoved.slot.label}
      <button
        type="button"
        className="rounded-md px-2 py-1 font-medium text-rose-300 hover:bg-zinc-800"
        onClick={restoreRemoved}
      >
        Undo
      </button>
    </div>
  );
}
