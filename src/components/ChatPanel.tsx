"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TwitchGlitchIcon } from "@/components/ControlIcons";
import { getTwitchParents } from "@/lib/twitch";
import {
  TwitchChatClient,
  applyChatEvent,
  emoteImageUrl,
  readableNameColor,
  twitchChatEmbedUrl,
  type ChatChannel,
  type ChatMessage,
  type ChatStatus,
} from "@/lib/twitch-chat";
import { useChatStore } from "@/store/chat";

/** Messages kept in the merged feed; older ones scroll away. */
const FEED_LIMIT = 300;
/** Within this many pixels of the bottom, new messages keep the feed pinned. */
const STICK_PX = 48;

type ChatPanelProps = {
  channels: ChatChannel[];
  onClose: () => void;
};

type Tab = "all" | string;

export function ChatPanel({ channels, onClose }: ChatPanelProps) {
  const [tab, setTab] = useState<Tab>("all");
  // A channel's tab goes away when its tile is removed.
  const activeTab = tab === "all" || channels.some((c) => c.login === tab) ? tab : "all";
  const { feed, status } = useMergedChat(channels);
  const hiddenLogins = useChatStore((state) => state.hiddenLogins);

  return (
    <aside
      aria-label="Twitch chat"
      className="flex min-h-0 w-80 shrink-0 flex-col border-l border-zinc-800 bg-zinc-950 max-sm:absolute max-sm:inset-y-0 max-sm:right-0 max-sm:z-40 max-sm:w-full"
    >
      <div className="flex items-center gap-1 border-b border-zinc-800 px-2 py-1.5">
        <div role="tablist" aria-label="Chat channels" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          <TabButton selected={activeTab === "all"} onClick={() => setTab("all")} title="All channels in one feed">
            All
          </TabButton>
          {channels.map((channel) => (
            <TabButton
              key={channel.login}
              selected={activeTab === channel.login}
              onClick={() => setTab(channel.login)}
              title={
                hiddenLogins.includes(channel.login)
                  ? `${channel.login} on Twitch (left out of All)`
                  : `${channel.login} on Twitch`
              }
            >
              <ChannelChip
                channel={channel}
                className={hiddenLogins.includes(channel.login) ? "opacity-35" : ""}
              />
              <span className="max-w-20 truncate">{channel.login}</span>
            </TabButton>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          title="Close chat"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        >
          ×
        </button>
      </div>

      {activeTab === "all" ? (
        <MergedFeed
          feed={feed}
          status={status}
          channels={channels.filter((channel) => !hiddenLogins.includes(channel.login))}
        />
      ) : (
        <iframe
          key={activeTab}
          title={`${activeTab} chat`}
          src={twitchChatEmbedUrl(activeTab, getTwitchParents())}
          className="min-h-0 w-full flex-1 border-0 bg-zinc-950"
        />
      )}
    </aside>
  );
}

function TabButton({
  selected,
  onClick,
  title,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      title={title}
      className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs ${
        selected ? "bg-zinc-800 text-zinc-50" : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * The channel's colour behind Twitch's mark: the same chip sits on its tile,
 * on its tab and on every message it sends.
 */
export function ChannelChip({
  channel,
  className,
  iconClassName,
}: {
  channel: Pick<ChatChannel, "color">;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span
      className={`inline-flex size-4 shrink-0 items-center justify-center rounded ${className ?? ""}`}
      style={{ backgroundColor: channel.color }}
    >
      <TwitchGlitchIcon className={iconClassName ?? "size-2.5"} />
    </span>
  );
}

/** One read-only connection for every channel, kept while the panel is open. */
function useMergedChat(channels: ChatChannel[]) {
  const [feed, setFeed] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("connecting");
  const clientRef = useRef<TwitchChatClient | null>(null);
  const logins = channels.map((channel) => channel.login).join(",");

  useEffect(() => {
    const client = new TwitchChatClient({
      onEvent: (event) => setFeed((current) => applyChatEvent(current, event, FEED_LIMIT)),
      onStatus: setStatus,
    });
    clientRef.current = client;
    return () => {
      client.close();
      clientRef.current = null;
    };
  }, []);

  // Messages from a channel whose tile is gone stay in the feed but aren't
  // drawn: rows look their channel up by login.
  useEffect(() => {
    clientRef.current?.setChannels(logins ? logins.split(",") : []);
  }, [logins]);

  return { feed, status };
}

function MergedFeed({
  feed,
  status,
  channels,
}: {
  feed: ChatMessage[];
  status: ChatStatus;
  channels: ChatChannel[];
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [isPinned, setIsPinned] = useState(true);
  const byLogin = new Map(channels.map((channel) => [channel.login, channel]));

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && isPinned) list.scrollTop = list.scrollHeight;
  }, [feed, isPinned]);

  function onScroll() {
    const list = listRef.current;
    if (!list) return;
    setIsPinned(list.scrollHeight - list.scrollTop - list.clientHeight <= STICK_PX);
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={listRef}
        onScroll={onScroll}
        role="log"
        aria-live="off"
        className="min-h-0 flex-1 space-y-px overflow-y-auto py-1 text-[13px] leading-5"
      >
        {feed.length === 0 ? (
          <p className="px-3 py-4 text-xs text-zinc-500">
            {channels.length === 0
              ? "Every channel is left out of All. Turn one back on from its tile."
              : status === "connected"
              ? "Waiting for messages…"
              : status === "connecting"
                ? "Connecting to Twitch chat…"
                : "Chat disconnected. Reconnecting…"}
          </p>
        ) : null}
        {feed.map((message) => {
          const channel = byLogin.get(message.channel);
          if (!channel) return null;
          return <FeedRow key={`${message.channel}:${message.id}`} message={message} channel={channel} />;
        })}
      </div>
      {!isPinned ? (
        <button
          type="button"
          onClick={() => setIsPinned(true)}
          className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-zinc-800 px-3 py-1 text-xs text-zinc-100 shadow hover:bg-zinc-700"
        >
          Latest messages
        </button>
      ) : null}
      {feed.length > 0 && status !== "connected" ? (
        <p className="border-t border-zinc-800 px-3 py-1 text-[11px] text-zinc-500">Reconnecting to Twitch chat…</p>
      ) : null}
    </div>
  );
}

function FeedRow({ message, channel }: { message: ChatMessage; channel: ChatChannel }) {
  return (
    <div
      className="flex gap-1.5 px-2 py-0.5"
      // 8-digit hex: the channel colour at about 6% over the dark panel, just
      // enough to group a channel's lines without the feed turning loud.
      style={{ backgroundColor: `${channel.color}0f` }}
    >
      <ChannelChip channel={channel} className="mt-0.5" />
      <p className={`min-w-0 break-words text-zinc-200 ${message.isAction || message.isNotice ? "italic" : ""}`}>
        {message.displayName ? (
          <>
            <span className="font-semibold" style={{ color: readableNameColor(message.color) }}>
              {message.displayName}
            </span>
            {message.isAction ? " " : ": "}
          </>
        ) : null}
        {message.parts.map((part, index) =>
          part.type === "text" ? (
            <span key={index}>{part.text}</span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- tiny remote emote, no optimisation needed
            <img
              key={index}
              src={emoteImageUrl(part.id)}
              alt={part.name}
              title={part.name}
              className="inline-block h-5 w-auto align-middle"
            />
          ),
        )}
      </p>
    </div>
  );
}
