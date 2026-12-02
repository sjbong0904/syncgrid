"use client";

import { useEffect, useRef } from "react";
import { MAX_GRID, PRESETS, buildPreset, type GridLayout } from "@/lib/layouts";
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

export function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const button =
    "h-7 w-7 rounded bg-zinc-800 text-sm text-zinc-200 hover:bg-zinc-700 disabled:opacity-30";
  return (
    <div className="flex items-center gap-1.5 text-xs text-zinc-400">
      <span className="w-9">{label}</span>
      <button
        type="button"
        className={button}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        aria-label={`Decrease ${label}`}
      >
        −
      </button>
      <span className="w-5 text-center font-mono text-zinc-100">{value}</span>
      <button
        type="button"
        className={button}
        disabled={value >= MAX_GRID}
        onClick={() => onChange(value + 1)}
        aria-label={`Increase ${label}`}
      >
        +
      </button>
    </div>
  );
}

export function LayoutPanel({ onClose }: LayoutPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const slots = useSessionStore((state) => state.slots);
  const layout = useSessionStore((state) => state.layout);
  const editMode = useSessionStore((state) => state.editMode);
  const showTileInfo = useSessionStore((state) => state.showTileInfo);
  const keepAspect = useSessionStore((state) => state.keepAspect);
  const applyPreset = useSessionStore((state) => state.applyPreset);
  const setEditMode = useSessionStore((state) => state.setEditMode);
  const setShowTileInfo = useSessionStore((state) => state.setShowTileInfo);
  const setKeepAspect = useSessionStore((state) => state.setKeepAspect);

  const count = slots.length;
  const sampleIds = slots.map((slot) => slot.id);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if ((target as HTMLElement).closest?.("[data-layout-toggle]")) return;
      onClose();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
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
      aria-label="Layout settings"
      className="absolute bottom-full right-0 z-50 mb-2 w-[min(26rem,calc(100vw-1.5rem))] max-sm:fixed max-sm:inset-x-3 max-sm:bottom-24 max-sm:w-auto rounded-xl border border-zinc-700 bg-zinc-900/95 p-3 shadow-2xl backdrop-blur"
    >
      <p className="mb-1 text-xs font-semibold text-zinc-300">Presets</p>
      <p className="mb-2 text-[11px] leading-4 text-zinc-400">Auto picks the number of columns from how many videos you add.</p>
      <div className="grid grid-cols-3 gap-1.5">
        {PRESETS.filter((preset) => count >= preset.minCount).map((preset) => {
          const active = layout.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[11px] ${
                active
                  ? "border-rose-500/70 bg-zinc-800 text-zinc-100"
                  : "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
              }`}
            >
              <LayoutThumb layout={buildPreset(preset.id, sampleIds)} />
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 border-t border-zinc-800 pt-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-zinc-300">
            Custom layout{" "}
            {layout.preset === "custom" ? (
              <span className="font-normal text-rose-300">(active)</span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={() => {
              if (editMode) {
                setEditMode(false);
              } else {
                // Close the panel so it doesn't cover the tiles being edited.
                setEditMode(true);
                onClose();
              }
            }}
            className="rounded-md bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
          >
            {editMode ? "Done editing" : "Edit layout"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-1.5 border-t border-zinc-800 pt-3 text-xs text-zinc-300">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={keepAspect}
            onChange={(event) => setKeepAspect(event.target.checked)}
            className="accent-rose-500"
          />
          Keep 16:9 (less letterboxing)
        </label>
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
