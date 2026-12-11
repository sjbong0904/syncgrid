"use client";

import { ChannelChip } from "@/components/ChatPanel";
import { ChatBubbleIcon, EyeIcon, YouTubeIcon } from "@/components/ControlIcons";
import { setSlotHidden } from "@/lib/sync-engine";
import type { ChatChannel } from "@/lib/twitch-chat";
import { useChatStore } from "@/store/chat";
import { useSessionStore } from "@/store/session";

const TAB_BUTTON = "flex h-7 items-center rounded hover:bg-zinc-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rose-400";

export function TabBar({ channels }: { channels: ChatChannel[] }) {
  const slots = useSessionStore((state) => state.slots);
  const raiseTile = useSessionStore((state) => state.raiseTile);
  const setHighlighted = useSessionStore((state) => state.setHighlighted);
  const hiddenLogins = useChatStore((state) => state.hiddenLogins);
  const toggleInFeed = useChatStore((state) => state.toggleInFeed);

  function clearHighlight(id: string) {
    if (useSessionStore.getState().highlightedId === id) setHighlighted(null);
  }

  if (slots.length === 0) return null;

  return (
    <ul role="list" aria-label="Videos" data-video-tabs className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
      {slots.map((slot) => {
        const channel = channels.find((item) => item.slotIds.includes(slot.id));
        const isInFeed = channel ? !hiddenLogins.includes(channel.login) : false;
        const visibilityLabel = slot.isHidden ? "Show video" : "Hide video";
        const labelId = `video-tab-label-${slot.id}`;
        return (
          <li
            key={slot.id}
            className={`flex min-w-24 max-w-48 flex-1 items-center rounded-md border border-zinc-800 p-0.5 ${
              slot.isHidden ? "bg-zinc-900 text-zinc-400" : "bg-zinc-800 text-zinc-100"
            }`}
            // A mouse click must not leave focus here, or the next Space would
            // press this button again instead of playing all videos.
            onMouseDown={(event) => event.preventDefault()}
            onPointerEnter={() => setHighlighted(slot.id)}
            onPointerLeave={() => clearHighlight(slot.id)}
            onFocus={() => setHighlighted(slot.id)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) clearHighlight(slot.id);
            }}
          >
            <button
              type="button"
              className={`${TAB_BUTTON} min-w-0 flex-1 gap-1 px-1 text-left text-xs`}
              title={slot.label}
              onClick={() => raiseTile(slot.id)}
            >
              <span aria-hidden className={`inline-flex shrink-0 ${slot.isHidden ? "opacity-60" : ""}`}>
                {channel ? (
                  <ChannelChip channel={channel} />
                ) : slot.provider === "youtube" ? (
                  <YouTubeIcon />
                ) : (
                  <span className="rounded bg-zinc-700 px-0.5 text-[10px] font-medium text-zinc-200">TW</span>
                )}
              </span>
              <span id={labelId} className="truncate">{slot.label}</span>
            </button>
            <button
              type="button"
              className={`${TAB_BUTTON} w-6 shrink-0 justify-center`}
              aria-label={visibilityLabel}
              aria-describedby={labelId}
              aria-pressed={!slot.isHidden}
              title={visibilityLabel}
              onClick={() => setSlotHidden(slot.id, !slot.isHidden)}
            >
              <EyeIcon isOff={Boolean(slot.isHidden)} />
            </button>
            {channel ? (
              <button
                type="button"
                role="switch"
                className={`${TAB_BUTTON} w-6 shrink-0 justify-center text-zinc-100`}
                aria-label="Include in All chat"
                aria-describedby={labelId}
                aria-checked={isInFeed}
                title={isInFeed ? "Shown in All chat · click to leave out" : "Left out of All chat · click to show"}
                onClick={() => toggleInFeed(channel.login)}
              >
                <ChatBubbleIcon isOff={!isInFeed} />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
