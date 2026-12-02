"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { parseMediaInputs } from "@/lib/parse-media";
import { buildShareSearch } from "@/lib/share-url";
import { MAX_SLOTS } from "@/store/session";

const STORAGE_KEY = "yt-multiviewer-session";

export type LandingLabels = {
  placeholder: string;
  ariaLabel: string;
  submit: string;
  empty: string;
  limit: string;
  continueOne: string;
  continueMany: string;
  openEmpty: string;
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

/** URL box on the landing page: opens the viewer with the pasted videos. */
export function LandingStart({ labels }: { labels: LandingLabels }) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const saved = useSyncExternalStore(noopSubscribe, savedVideoCount, () => 0);

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseMediaInputs(value).slice(0, MAX_SLOTS);
    if (parsed.length === 0) {
      setMessage(labels.empty);
      return;
    }
    const search = buildShareSearch({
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
    });
    // Full page load on purpose: ad scripts from content pages must not
    // carry over into the viewer (see AdSense.tsx).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard navigation
    window.location.assign(`/watch${search}`);
  }

  return (
    <div className="w-full">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <textarea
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
          aria-label={labels.ariaLabel}
          className="min-h-24 min-w-0 flex-1 resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30"
        />
        <button
          type="submit"
          className="shrink-0 rounded-lg bg-rose-600 px-5 py-3 text-sm font-semibold text-white hover:bg-rose-500 sm:self-stretch"
        >
          {labels.submit}
        </button>
      </form>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
        {message ? <span className="text-rose-300">{message}</span> : <span>{labels.limit.replace("{n}", String(MAX_SLOTS))}</span>}
        {saved > 0 ? (
          <a href="/watch" className="text-zinc-300 underline-offset-4 hover:text-white hover:underline">
            {(saved === 1 ? labels.continueOne : labels.continueMany).replace("{n}", String(saved))}
          </a>
        ) : (
          <a href="/watch" className="text-zinc-300 underline-offset-4 hover:text-white hover:underline">
            {labels.openEmpty}
          </a>
        )}
      </div>
    </div>
  );
}
