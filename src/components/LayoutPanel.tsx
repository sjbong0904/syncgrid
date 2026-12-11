"use client";

import { useEffect, useRef } from "react";
import { FreeLayoutIcon } from "@/components/ControlIcons";
import { PRESETS, buildPreset, type GridLayout } from "@/lib/layouts";
import { useSessionStore } from "@/store/session";

type LayoutPanelProps = {
  onClose: () => void;
};

/** Small schematic of a layout, drawn with the same grid math. */
function LayoutThumb({ layout }: { layout: GridLayout }) {
  return (
    <div
      className="grid h-8 w-12 gap-px"
      style={{
        gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
      }}
    >
      {Object.entries(layout.rects).map(([id, rect]) => (
        <div
          key={id}
          className="rounded-[2px] bg-current"
          style={{
            gridColumn: `${rect.x + 1} / span ${rect.w}`,
            gridRow: `${rect.y + 1} / span ${rect.h}`,
          }}
        />
      ))}
    </div>
  );
}

export function LayoutPanel({ onClose }: LayoutPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const slots = useSessionStore((state) => state.slots);
  const layout = useSessionStore((state) => state.layout);
  const showTileInfo = useSessionStore((state) => state.showTileInfo);
  const applyPreset = useSessionStore((state) => state.applyPreset);
  const isEditing = useSessionStore((state) => state.isEditing);
  const setEditing = useSessionStore((state) => state.setEditing);
  const setShowTileInfo = useSessionStore((state) => state.setShowTileInfo);

  const count = slots.length;
  const sampleIds = slots.map((slot) => slot.id);
  const isFreeActive = isEditing || layout.preset === "free";

  function tileClassName(isActive: boolean) {
    return `flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[11px] ${
      isActive
        ? "border-rose-500/70 bg-zinc-800 text-zinc-100"
        : "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
    }`;
  }

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if ((target as HTMLElement).closest?.("[data-layout-toggle]")) return;
      onClose();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Layout"
      className="absolute inset-x-3 bottom-full z-50 mb-2 rounded-xl border border-zinc-700 bg-zinc-900/95 p-3 shadow-2xl backdrop-blur max-sm:fixed max-sm:bottom-32 @min-[640px]:left-0 @min-[640px]:right-auto @min-[640px]:w-[min(26rem,calc(100cqw-1.5rem))]"
    >
      <p className="mb-1 text-xs font-semibold text-zinc-300">Layout</p>
      <p className="mb-2 text-[11px] leading-4 text-zinc-400">
        Free lets you move and resize videos. Press Esc or the check button when
        done. Any other template lines everything up again.
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {PRESETS.filter((preset) => count >= preset.minCount).map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={!isFreeActive && layout.preset === preset.id}
            onClick={() => {
              setEditing(false);
              applyPreset(preset.id);
            }}
            className={tileClassName(!isFreeActive && layout.preset === preset.id)}
          >
            <LayoutThumb layout={buildPreset(preset.id, sampleIds)} />
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={isFreeActive}
          onClick={() => {
            setEditing(true);
            onClose();
          }}
          className={tileClassName(isFreeActive)}
        >
          <FreeLayoutIcon className="h-8 w-12" />
          Free
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-1.5 border-t border-zinc-800 pt-3 text-xs text-zinc-300">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={showTileInfo}
            onChange={(event) => setShowTileInfo(event.target.checked)}
            className="accent-rose-500"
          />
          Show label & offset bar
        </label>
      </div>
    </div>
  );
}
