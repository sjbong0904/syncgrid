"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { SyncGridMark } from "@/components/SyncGridMark";
import { parseMediaInputs } from "@/lib/parse-media";
import { buildShareSearch } from "@/lib/share-url";
import { MAX_SLOTS } from "@/store/session";

const STORAGE_KEY = "yt-multiviewer-session";
const INPUT_ID = "landing-urls";

export type LandingLabels = {
  placeholder: string;
  ariaLabel: string;
  submit: string;
  empty: string;
  limit: string;
  hintFilled: string;
  hintEmpty: string;
  continueOne: string;
  continueMany: string;
};

function savedVideoCount(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { state?: { slots?: unknown[] } };
    return parsed.state?.slots?.length ?? 0;
  } catch {
    return 0;
  }
}

const noopSubscribe = () => () => {};

// Full page load on purpose: ad scripts from content pages must not carry
// over into the viewer (see AdSense.tsx).
function openViewer(search: string) {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard navigation
  window.location.assign(`/watch${search}`);
}

/**
 * URL box on the landing page. Its one button opens the viewer: with the
 * pasted videos when there are any, otherwise empty (or with the saved
 * session, which the viewer restores on its own).
 */
export function LandingStart({ labels }: { labels: LandingLabels }) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const saved = useSyncExternalStore(noopSubscribe, savedVideoCount, () => 0);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (value.trim() === "") {
      openViewer("");
      return;
    }
    const parsed = parseMediaInputs(value).slice(0, MAX_SLOTS);
    if (parsed.length === 0) {
      setMessage(labels.empty);
      return;
    }
    openViewer(
      buildShareSearch({
        sources: parsed.map((item) => ({
          provider: item.provider,
          kind: item.kind,
          mediaId: item.mediaId,
          offset: item.offset,
          label: "",
        })),
        masterTime: 0,
        playbackRate: 1,
        layout: null,
      }),
    );
  }

  const emptyHint =
    saved > 0
      ? (saved === 1 ? labels.continueOne : labels.continueMany).replace("{n}", String(saved))
      : labels.hintEmpty;

  return (
    <form onSubmit={submit} className="w-full text-left">
      <label htmlFor={INPUT_ID} className="mb-2 block font-mono text-xs text-zinc-400">
        {labels.ariaLabel} / {labels.limit.replace("{n}", String(MAX_SLOTS))}
      </label>
      <textarea
        id={INPUT_ID}
        value={value}
        rows={3}
        onChange={(event) => {
          setValue(event.target.value);
          setMessage(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder={labels.placeholder}
        className="block min-h-24 w-full resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 font-mono text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30"
      />
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="submit" className="group rose-surface shrink-0 rounded-[11px] p-[3px]">
          <span className="flex h-11 items-center gap-2.5 rounded-lg bg-zinc-950 pl-3.5 pr-5 text-base font-medium text-zinc-50 transition-colors group-hover:bg-zinc-900">
            <SyncGridMark className="h-6 w-6" />
            {labels.submit}
          </span>
        </button>
        <p aria-live="polite" className="text-sm leading-5 text-zinc-400">
          {message ? <span className="text-rose-300">{message}</span> : `${labels.hintFilled} / ${emptyHint}`}
        </p>
      </div>
    </form>
  );
}
