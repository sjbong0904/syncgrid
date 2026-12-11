"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { MasterControls } from "@/components/MasterControls";
import { PlayerGrid, useCanHover } from "@/components/PlayerGrid";
import { RemovedToast } from "@/components/RemovedToast";
import { SyncGridMark } from "@/components/SyncGridMark";
import { TabBar } from "@/components/TabBar";
import { startExtensionBridge } from "@/lib/extension-bridge";
import { isFullscreenElement, toggleFullscreen } from "@/lib/fullscreen";
import { importSessionFromUrl, startUrlSync } from "@/lib/share-sync";
import { finishTwitchSignIn, startTwitchTokenChecks } from "@/lib/twitch-auth-session";
import { chatChannels } from "@/lib/twitch-chat";
import { useAnyPlayerPlaying } from "@/lib/use-any-player-playing";
import { useAutoHideChrome } from "@/lib/use-auto-hide-chrome";
import {
  pauseAll,
  playOrPauseAll,
  seekAllToMaster,
  startOffsetCaptureLoop,
  stopOffsetCaptureLoop,
} from "@/lib/sync-engine";
import { useSessionStore } from "@/store/session";

const FALLBACK_EDGE_HEIGHT_PX = 20;
const FULLSCREEN_TOP_EDGE_HEIGHT_PX = 6;
const VIDEO_GRID_AREA = "col-start-1 col-end-2 row-start-2 row-end-3";
type ChromeEdge = "top" | "bottom";

function chromeClassName(edge: ChromeEdge, isOverlay: boolean, isVisible: boolean) {
  // The bottom bar has no backing panel: only its controls catch the pointer,
  // so the video behind the gaps stays clickable.
  const isTop = edge === "top";
  if (!isOverlay) {
    return `relative z-50 col-span-full ${isTop ? "row-start-1 bg-zinc-950" : "pointer-events-none row-start-3"}`;
  }

  const position = edge === "top" ? "top-0" : "bottom-0";
  const slideOut = edge === "top" ? "-translate-y-full" : "translate-y-full";
  // Blur the backdrop on a pseudo-element so popovers can still position
  // themselves relative to the viewport.
  const backing = isTop
    ? "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-zinc-950/90 before:backdrop-blur"
    : "pointer-events-none";
  return `absolute inset-x-0 z-30 ${VIDEO_GRID_AREA} ${position} ${backing} transition-[translate,opacity] motion-reduce:transition-none ${
    isVisible
      ? "opacity-100 duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
      : `pointer-events-none opacity-0 duration-250 ease-in ${slideOut}`
  }`;
}

function EdgeHotZone({ edge, height, reveal }: { edge: ChromeEdge; height: number; reveal: () => void }) {
  // The parent document cannot see pointer movement inside a video iframe.
  return (
    <div
      aria-hidden="true"
      data-chrome-edge={edge}
      className={`absolute inset-x-0 z-30 opacity-0 ${VIDEO_GRID_AREA} ${edge === "top" ? "top-0" : "bottom-0"}`}
      style={{ height: height || FALLBACK_EDGE_HEIGHT_PX }}
      onPointerEnter={reveal}
      onPointerMove={reveal}
      onPointerDown={(event) => {
        event.preventDefault();
        reveal();
      }}
    />
  );
}

function useBarHeight(ref: RefObject<HTMLElement | null>, isOverlay: boolean) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const bar = ref.current;
    if (!isOverlay || !bar) return;

    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry.borderBoxSize[0]?.blockSize ?? bar.offsetHeight);
    });
    observer.observe(bar, { box: "border-box" });
    return () => observer.disconnect();
  }, [ref, isOverlay]);

  return isOverlay ? height : 0;
}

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
  const didPressEdge = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [isPlaybackBusy, setIsPlaybackBusy] = useState(false);
  const slots = useSessionStore((state) => state.slots);
  const isEditing = useSessionStore((state) => state.isEditing);
  const channels = useMemo(() => chatChannels(slots), [slots]);
  // The panel only makes sense while a Twitch live tile is on the grid.
  const isChatShown = chatOpen && channels.length > 0;
  const canHover = useCanHover();
  const isOverlay = ready && slots.length > 0 && (canHover || isFullscreen);
  const isAnyPlaying = useAnyPlayerPlaying();
  const topBar = useAutoHideChrome<HTMLElement>({
    enabled: isOverlay,
    canHover,
    holds: isEditing || (!isFullscreen && !isAnyPlaying),
  });
  const playbackBar = useAutoHideChrome<HTMLDivElement>({
    enabled: isOverlay,
    canHover,
    canRevealOnKeyDown: true,
    holds: isPlaybackBusy || !isAnyPlaying || isEditing,
  });
  const topBarHeight = useBarHeight(topBar.bind.ref, isOverlay);
  const playbackBarHeight = useBarHeight(playbackBar.bind.ref, isOverlay);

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
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;
      const state = useSessionStore.getState();

      const isNonTextInput = target instanceof HTMLInputElement &&
        (target.type === "range" || target.type === "checkbox");
      if (event.key === "Escape" && !event.defaultPrevented && state.isEditing && (!typing || isNonTextInput)) {
        event.preventDefault();
        state.setEditing(false);
        return;
      }
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === "Space") {
        if (target?.closest("[data-video-tabs]")) return;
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
      <div
        ref={stageRef}
        className="viewer-stage relative isolate grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)_auto] bg-zinc-950"
        onPointerDownCapture={(event) => {
          didPressEdge.current = event.target instanceof HTMLElement && event.target.hasAttribute("data-chrome-edge");
        }}
        onClickCapture={(event) => {
          // A touch can release over a control after the reveal strip disappears.
          if (!didPressEdge.current || event.detail === 0) return;
          didPressEdge.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {/* Keep the top bar reachable by Tab so focus can reveal it. */}
        <header
          {...topBar.bind}
          className={`flex min-w-0 items-center gap-3 border-b border-zinc-800 px-3 py-2 ${chromeClassName("top", isOverlay, topBar.visible)}`}
        >
          <Link href="/" className="shrink-0 py-1" title="SyncGrid home">
            <p className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-zinc-50">
              <SyncGridMark className="h-4 w-4" />
              SyncGrid
            </p>
          </Link>
          <TabBar channels={channels} />
        </header>
        <div className={`flex min-h-0 min-w-0 ${VIDEO_GRID_AREA}`}>
          <PlayerGrid
            isFullscreen={isFullscreen}
            barTop={topBarHeight}
            barBottom={playbackBarHeight}
            chatChannels={channels}
          />
        </div>
        {isChatShown ? (
          <div className="relative z-40 col-start-2 row-start-2 flex min-h-0 max-sm:col-start-1 max-sm:col-end-3">
            <ChatPanel channels={channels} onClose={() => setChatOpen(false)} />
          </div>
        ) : null}
        <MasterControls
          isFullscreen={isFullscreen}
          chromeProps={{
            ...playbackBar.bind,
            inert: !playbackBar.visible,
            className: `@container ${chromeClassName("bottom", isOverlay, playbackBar.visible)}`,
          }}
          onBusyChange={setIsPlaybackBusy}
          hasChat={channels.length > 0}
          isChatOpen={isChatShown}
          onToggleChat={() => setChatOpen((open) => !open)}
          onToggleFullscreen={() => {
            const stage = stageRef.current;
            if (stage) void toggleFullscreen(stage);
          }}
        />
        {!topBar.visible ? (
          <EdgeHotZone
            edge="top"
            height={isFullscreen ? FULLSCREEN_TOP_EDGE_HEIGHT_PX : topBarHeight}
            reveal={topBar.reveal}
          />
        ) : null}
        {!playbackBar.visible ? <EdgeHotZone edge="bottom" height={playbackBarHeight} reveal={playbackBar.reveal} /> : null}
      </div>
      <RemovedToast />
    </div>
  );
}
