"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AddVideoForm } from "@/components/AddVideoForm";
import { ChatPanel } from "@/components/ChatPanel";
import { MasterControls } from "@/components/MasterControls";
import { PlayerGrid } from "@/components/PlayerGrid";
import { RemovedToast } from "@/components/RemovedToast";
import { SyncGridMark } from "@/components/SyncGridMark";
import { startExtensionBridge } from "@/lib/extension-bridge";
import { isFullscreenElement, toggleFullscreen } from "@/lib/fullscreen";
import { importSessionFromUrl, startUrlSync } from "@/lib/share-sync";
import { finishTwitchSignIn, startTwitchTokenChecks } from "@/lib/twitch-auth-session";
import { chatChannels } from "@/lib/twitch-chat";
import {
  pauseAll,
  playOrPauseAll,
  seekAllToMaster,
  startOffsetCaptureLoop,
  stopOffsetCaptureLoop,
} from "@/lib/sync-engine";
import { useSessionStore } from "@/store/session";

function whenHydrated(callback: () => void): () => void {
  if (useSessionStore.persist.hasHydrated()) {
    callback();
    return () => {};
  }
  return useSessionStore.persist.onFinishHydration(() => callback());
}

export function Viewer() {
  const [ready, setReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const slots = useSessionStore((state) => state.slots);
  const channels = useMemo(() => chatChannels(slots), [slots]);
  // The panel only makes sense while a Twitch live tile is on the grid.
  const isChatShown = chatOpen && channels.length > 0;

  // localStorage restore → optional shared-URL override → keep URL in sync.
  useEffect(() => {
    let stopSync: (() => void) | undefined;
    let stopBridge: (() => void) | undefined;
    const unsubscribe = whenHydrated(() => {
      // Back from Twitch's sign-in page: reopen the chat the user signed in
      // from. Runs first, since URL sync would drop the reply in the fragment.
      if (finishTwitchSignIn()) setChatOpen(true);
      importSessionFromUrl();
      stopSync = startUrlSync();
      stopBridge = startExtensionBridge();
      setReady(true);
    });
    return () => {
      unsubscribe();
      stopSync?.();
      stopBridge?.();
    };
  }, []);

  useEffect(() => startTwitchTokenChecks(), []);

  useEffect(() => {
    function syncFullscreen() {
      setIsFullscreen(isFullscreenElement(stageRef.current));
    }
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("webkitfullscreenchange", syncFullscreen);
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      if (typing) return;

      const state = useSessionStore.getState();

      if (event.code === "Space") {
        event.preventDefault();
        void playOrPauseAll();
        return;
      }
      if (event.code === "KeyF") {
        const stage = stageRef.current;
        if (!stage || state.slots.length === 0) return;
        event.preventDefault();
        void toggleFullscreen(stage);
        return;
      }
      if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
        if (state.isSyncing || state.slots.length === 0) return;
        event.preventDefault();
        const delta = event.code === "ArrowLeft" ? -5 : 5;
        state.setMasterTime(Math.max(0, state.masterTime + delta));
        void seekAllToMaster(state.isPlaying);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    startOffsetCaptureLoop();
    return () => {
      stopOffsetCaptureLoop();
      pauseAll();
    };
  }, []);

  if (!ready) {
    return <div className="h-dvh bg-zinc-950" />;
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <header className="flex items-start gap-3 border-b border-zinc-800 px-3 py-2">
        <Link href="/" className="hidden shrink-0 pt-2 sm:block" title="SyncGrid home">
          <p className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-zinc-50">
            <SyncGridMark className="h-4 w-4" />
            SyncGrid
          </p>
        </Link>
        <AddVideoForm />
      </header>
      <div
        ref={stageRef}
        className="viewer-stage flex min-h-0 flex-1 flex-col bg-zinc-950"
      >
        <div className="relative flex min-h-0 flex-1">
          <PlayerGrid isFullscreen={isFullscreen} chatChannels={channels} isChatOpen={isChatShown} />
          {isChatShown ? <ChatPanel channels={channels} onClose={() => setChatOpen(false)} /> : null}
        </div>
        <MasterControls
          isFullscreen={isFullscreen}
          hasChat={channels.length > 0}
          isChatOpen={isChatShown}
          onToggleChat={() => setChatOpen((open) => !open)}
          onToggleFullscreen={() => {
            const stage = stageRef.current;
            if (stage) void toggleFullscreen(stage);
          }}
        />
      </div>
      <RemovedToast />
    </div>
  );
}
