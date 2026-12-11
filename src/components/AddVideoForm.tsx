"use client";

import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { planAdd } from "@/lib/extension-protocol";
import { needsRearrange } from "@/lib/layouts";
import type { ParsedMediaInput } from "@/lib/media";
import { parseMediaInputs } from "@/lib/parse-media";
import { skipRearrangeWarning, skipsRearrangeWarning } from "@/lib/rearrange-preference";
import { MAX_SLOTS, useSessionStore } from "@/store/session";

export function AddVideoForm() {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pendingVideos, setPendingVideos] = useState<ParsedMediaInput[] | null>(null);
  const slotCount = useSessionStore((state) => state.slots.length);

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseMediaInputs(value);
    if (parsed.length === 0) {
      setMessage("Paste a YouTube / Twitch URL.");
      return;
    }
    const { slots, layout, freeStageHint } = useSessionStore.getState();
    const canRearrange = skipsRearrangeWarning();
    if (layout.preset === "free" && !canRearrange) {
      const { accepted } = planAdd(parsed, slots.map((slot) => slot.sourceKey), MAX_SLOTS - slots.length);
      if (needsRearrange(layout, accepted.length, freeStageHint)) {
        setPendingVideos(parsed);
        return;
      }
    }
    add(parsed, canRearrange);
  }

  function add(parsed: ParsedMediaInput[], canRearrange: boolean) {
    const added = useSessionStore.getState().addVideos(parsed, { canRearrange });
    if (added === 0) {
      setMessage(
        useSessionStore.getState().slots.length >= MAX_SLOTS
          ? `You can add up to ${MAX_SLOTS} videos.`
          : "Already added, or no more can be added.",
      );
      return;
    }
    setValue("");
    const skipped = parsed.length - added;
    setMessage(
      skipped > 0
        ? `${added} added · ${skipped} skipped (duplicate or over the limit)`
        : `Added ${added} ${added === 1 ? "video" : "videos"}.`,
    );
  }

  return (
    <>
      <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <textarea
              value={value}
              rows={1}
              onChange={(event) => {
                setValue(event.target.value);
                setMessage(null);
              }}
              onKeyDown={(event) => {
                // Enter adds, Shift+Enter inserts a new line for multiple URLs.
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Paste YouTube or Twitch URLs"
              title="Enter to add · Shift+Enter for another line"
              className="block max-h-32 min-h-9 w-full resize-y [field-sizing:content] rounded-md border border-zinc-700 bg-zinc-900 pl-3 pr-14 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30"
            />
            <span className="pointer-events-none absolute right-3 top-2 font-mono text-xs tabular-nums text-zinc-400">{slotCount}/{MAX_SLOTS}</span>
          </div>
          <button
            type="submit"
            className="shrink-0 self-start rounded-md bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-100 hover:bg-zinc-700"
          >
            Add
          </button>
        </div>
        {message ? <p className="text-xs text-zinc-400">{message}</p> : null}
      </form>
      {pendingVideos ? (
        <ConfirmDialog
          title="Rearrange the layout?"
          message="There isn't enough room in your free layout. Adding videos will switch the layout to Auto."
          cancelLabel="Cancel"
          confirmLabel="Add"
          checkboxLabel="Don't show again"
          onCancel={() => setPendingVideos(null)}
          onConfirm={(isChecked) => {
            setPendingVideos(null);
            add(pendingVideos, true);
            if (isChecked) skipRearrangeWarning();
          }}
        />
      ) : null}
    </>
  );
}
