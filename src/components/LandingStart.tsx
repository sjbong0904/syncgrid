"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SyncGridMark } from "@/components/SyncGridMark";
import { parseMediaInputs } from "@/lib/parse-media";
import { buildShareSearch } from "@/lib/share-url";
import { MAX_SLOTS, SESSION_STORAGE_KEY, useSessionStore } from "@/store/session";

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
  newSessionTitle: string;
  deleteOne: string;
  deleteMany: string;
  cancel: string;
  deleteAndOpen: string;
};

function savedVideoCount(): number {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { state?: { slots?: unknown[] } };
    return Array.isArray(parsed.state?.slots) ? parsed.state.slots.length : 0;
  } catch {
    return 0;
  }
}

function subscribeToSavedSession(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === SESSION_STORAGE_KEY || event.key === null) onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onChange);
  };
}

// Full page load on purpose: ad scripts from content pages must not carry
// over into the viewer (see AdSense.tsx).
function openViewer(search: string) {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard navigation
  window.location.assign(`/watch${search}`);
}

async function startNewSession(search: string) {
  if (!search) {
    // Pull in any tile info preference changed in another tab before saving.
    await useSessionStore.persist?.rehydrate();
    useSessionStore.getState().resetSession();
  }
  openViewer(search);
}

export function LandingStart({ labels }: { labels: LandingLabels }) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pendingSession, setPendingSession] = useState<{ search: string; count: number } | null>(null);
  const saved = useSyncExternalStore(subscribeToSavedSession, savedVideoCount, () => 0);

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseMediaInputs(value).slice(0, MAX_SLOTS);
    if (parsed.length === 0 && value.trim() !== "") {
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
    const count = savedVideoCount();
    if (count > 0) {
      setPendingSession({ search, count });
      return;
    }
    void startNewSession(search);
  }

  return (
    <>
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
          {saved > 0 ? (
            <a href="/watch" className="text-sm text-zinc-300 underline decoration-zinc-500 underline-offset-4 hover:text-white">
              {(saved === 1 ? labels.continueOne : labels.continueMany).replace("{n}", String(saved))}
            </a>
          ) : null}
        </div>
        <p aria-live="polite" className="mt-3 text-sm leading-5 text-zinc-400">
          {message ? <span className="text-rose-300">{message}</span> : `${labels.hintFilled} / ${labels.hintEmpty}`}
        </p>
      </form>
      {pendingSession ? (
        <ConfirmDialog
          key={pendingSession.count}
          title={labels.newSessionTitle}
          message={(pendingSession.count === 1 ? labels.deleteOne : labels.deleteMany).replace("{n}", String(pendingSession.count))}
          cancelLabel={labels.cancel}
          confirmLabel={labels.deleteAndOpen}
          onCancel={() => setPendingSession(null)}
          onConfirm={() => {
            const { count, search } = pendingSession;
            const latestCount = savedVideoCount();
            if (latestCount > 0 && latestCount !== count) {
              setPendingSession({ search, count: latestCount });
              return;
            }
            setPendingSession(null);
            void startNewSession(search);
          }}
        />
      ) : null}
    </>
  );
}
