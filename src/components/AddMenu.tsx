"use client";

import { useEffect, useRef } from "react";
import { AddVideoForm } from "@/components/AddVideoForm";
import { PlusIcon } from "@/components/ControlIcons";

type AddMenuProps = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

/** "+" button on the control bar: the URL field opens above it, over the videos. */
export function AddMenu({ open, setOpen }: AddMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector("textarea")?.focus();
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Element;
      // The rearrange warning is portalled to the body but belongs to this menu.
      if (!rootRef.current?.contains(target) && !target.closest("dialog")) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Add videos"
        title="Add videos"
        className="inline-flex size-9 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-500"
      >
        <PlusIcon className={`size-5 transition-transform motion-reduce:transition-none ${open ? "rotate-45" : ""}`} />
      </button>
      {/* Hidden rather than removed, so a half-typed link survives closing. */}
      <div
        hidden={!open}
        className="absolute bottom-full left-0 z-50 mb-3 w-[min(28rem,calc(100cqw-1.5rem))] rounded-xl border border-zinc-700 bg-zinc-950 p-3 shadow-2xl"
      >
        <div className="flex">
          <AddVideoForm />
        </div>
      </div>
    </div>
  );
}
