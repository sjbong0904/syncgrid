"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { TwitchGlitchIcon } from "@/components/ControlIcons";
import { getTwitchParents } from "@/lib/twitch";
import { startTwitchSignIn } from "@/lib/twitch-auth";
import { dropExpiredTwitchAuth, signOutOfTwitch } from "@/lib/twitch-auth-session";
import {
  MAX_CHAT_LENGTH,
  TwitchChatClient,
  applyChatEvent,
  emoteImageUrl,
  readableNameColor,
  twitchChatEmbedUrl,
  type ChatChannel,
  type ChatMessage,
  type ChatStatus,
} from "@/lib/twitch-chat";
import { DEFAULT_CHAT_WIDTH, useChatStore } from "@/store/chat";

/** Messages kept in the merged feed; older ones scroll away. */
const FEED_LIMIT = 300;
/** Within this many pixels of the bottom, new messages keep the feed pinned. */
const STICK_PX = 48;
/** How narrow and wide the panel can be dragged. */
const MIN_CHAT_WIDTH = 260;
const MAX_CHAT_WIDTH = 640;
/** Arrow keys on the width handle move it this far. */
const WIDTH_KEY_STEP = 16;
/** The message box grows with its text up to this height, then scrolls. */
const MAX_COMPOSER_HEIGHT = 120;

function clampWidth(width: number): number {
  return Math.round(Math.min(MAX_CHAT_WIDTH, Math.max(MIN_CHAT_WIDTH, width)));
}

type ChatPanelProps = {
  channels: ChatChannel[];
  onClose: () => void;
};

type Tab = "all" | string;

export function ChatPanel({ channels, onClose }: ChatPanelProps) {
  const [tab, setTab] = useState<Tab>("all");
  // A channel's tab goes away when its tile is removed.
  const activeTab = tab === "all" || channels.some((c) => c.login === tab) ? tab : "all";
  const { feed, status, send } = useMergedChat(channels);
  const hiddenLogins = useChatStore((state) => state.hiddenLogins);
  const width = useChatStore((state) => clampWidth(state.chatWidth));

  return (
    <aside
      aria-label="Twitch chat"
      style={{ "--chat-width": `${width}px` } as CSSProperties}
      className="relative flex min-h-0 w-[var(--chat-width)] shrink-0 flex-col border-l border-zinc-800 bg-zinc-950 max-sm:absolute max-sm:inset-y-0 max-sm:right-0 max-sm:z-40 max-sm:w-full"
    >
      <WidthHandle width={width} />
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
          onSend={send}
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

/**
 * Drag the panel's left edge to resize it. It stays inside the panel: Twitch
 * stops a player that anything overlaps, so nothing may reach over the tiles.
 * Pointer capture keeps the drag going while the pointer crosses a video.
 */
function WidthHandle({ width }: { width: number }) {
  const setChatWidth = useChatStore((state) => state.setChatWidth);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startWidth: width };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    setChatWidth(clampWidth(drag.startWidth + drag.startX - event.clientX));
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize chat"
      aria-valuenow={width}
      aria-valuemin={MIN_CHAT_WIDTH}
      aria-valuemax={MAX_CHAT_WIDTH}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (dragRef.current = null)}
      onPointerCancel={() => (dragRef.current = null)}
      onDoubleClick={() => setChatWidth(DEFAULT_CHAT_WIDTH)}
      onKeyDown={(event) => {
        const step = event.key === "ArrowLeft" ? WIDTH_KEY_STEP : event.key === "ArrowRight" ? -WIDTH_KEY_STEP : 0;
        if (!step) return;
        event.preventDefault();
        setChatWidth(clampWidth(width + step));
      }}
      className="absolute inset-y-0 left-0 z-10 w-1.5 cursor-col-resize touch-none hover:bg-zinc-700 focus-visible:bg-zinc-600 focus-visible:outline-none max-sm:hidden"
    />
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

/**
 * One connection for every channel, kept while the panel is open: anonymous
 * and read-only, or as the signed-in Twitch user so it can also send.
 */
function useMergedChat(channels: ChatChannel[]) {
  const [feed, setFeed] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("connecting");
  const clientRef = useRef<TwitchChatClient | null>(null);
  const logins = channels.map((channel) => channel.login).join(",");
  const auth = useChatStore((state) => state.twitchAuth);

  useEffect(() => {
    const client = new TwitchChatClient({
      onEvent: (event) => setFeed((current) => applyChatEvent(current, event, FEED_LIMIT)),
      onStatus: setStatus,
      onAuthFailed: dropExpiredTwitchAuth,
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

  const token = auth?.token;
  const login = auth?.login;
  useEffect(() => {
    clientRef.current?.setCredentials(token && login ? { token, login } : null);
  }, [token, login]);

  const send = (channel: string, text: string) => clientRef.current?.send(channel, text) ?? false;
  return { feed, status, send };
}

function MergedFeed({
  feed,
  status,
  channels,
  onSend,
}: {
  feed: ChatMessage[];
  status: ChatStatus;
  channels: ChatChannel[];
  onSend: (channel: string, text: string) => boolean;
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
    <div className="flex min-h-0 flex-1 flex-col">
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
      </div>
      {feed.length > 0 && status !== "connected" ? (
        <p className="border-t border-zinc-800 px-3 py-1 text-[11px] text-zinc-500">Reconnecting to Twitch chat…</p>
      ) : null}
      <Composer
        channels={channels}
        isConnected={status === "connected"}
        onSend={(channel, text) => {
          const sent = onSend(channel, text);
          if (sent) setIsPinned(true);
          return sent;
        }}
      />
    </div>
  );
}

/**
 * Message box under the merged feed. Tab / Shift+Tab pick the channel the
 * message goes to, so one box can talk in every room.
 */
function Composer({
  channels,
  isConnected,
  onSend,
}: {
  channels: ChatChannel[];
  isConnected: boolean;
  onSend: (channel: string, text: string) => boolean;
}) {
  const auth = useChatStore((state) => state.twitchAuth);
  const notice = useChatStore((state) => state.authNotice);
  const [target, setTarget] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  // Fall back to the first channel when the chosen one is removed or left out.
  const current = channels.find((channel) => channel.login === target) ?? channels[0];

  // Grow with the text, a line at a time, up to a few lines.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, MAX_COMPOSER_HEIGHT)}px`;
  }, [text, auth]);

  if (!auth) {
    return (
      <div className="border-t border-zinc-800 px-3 py-2">
        {notice ? <p className="mb-1.5 text-[11px] text-amber-300">{notice}</p> : null}
        <button
          type="button"
          onClick={startTwitchSignIn}
          className="w-full rounded-md bg-zinc-800 px-3 py-1.5 text-xs text-zinc-100 hover:bg-zinc-700"
        >
          Sign in with Twitch to chat
        </button>
      </div>
    );
  }

  if (!current) return null;

  function cycle(step: number) {
    const index = channels.findIndex((channel) => channel.login === current.login);
    setTarget(channels[(index + step + channels.length) % channels.length].login);
  }

  function submit() {
    if (!text.trim()) return;
    if (onSend(current.login, text)) {
      setText("");
      setError(null);
    } else {
      setError("Not connected to this chat yet. Try again in a moment.");
    }
  }

  return (
    <div className="border-t border-zinc-800 px-2 py-2">
      <div className="flex items-end gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 focus-within:border-zinc-600">
        <button
          type="button"
          onClick={() => cycle(1)}
          title={`Sending to ${current.login} · Tab for the next channel`}
          aria-label={`Sending to ${current.login}. Change channel`}
          className="inline-flex shrink-0 items-center gap-1 rounded py-1.5 text-[11px] text-zinc-300 hover:text-zinc-100"
        >
          <ChannelChip channel={current} />
          <span className="max-w-20 truncate">{current.login}</span>
        </button>
        <textarea
          ref={boxRef}
          rows={1}
          value={text}
          maxLength={MAX_CHAT_LENGTH}
          disabled={!isConnected}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Tab" && channels.length > 1) {
              event.preventDefault();
              cycle(event.shiftKey ? -1 : 1);
            } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder={isConnected ? `Message ${current.login}` : "Connecting…"}
          aria-label={`Message to ${current.login}`}
          // Twitch takes one line per message; long ones wrap here instead.
          className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-5 text-zinc-100 outline-none placeholder:text-zinc-500 disabled:opacity-60"
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 px-0.5 text-[11px] text-zinc-500">
        <span className="truncate">
          {error ?? (
            <>
              Chatting as <span className="text-zinc-300">{auth.login}</span>
              {channels.length > 1 ? " · Tab switches channel" : ""}
            </>
          )}
        </span>
        <button type="button" onClick={() => void signOutOfTwitch()} className="shrink-0 hover:text-zinc-200">
          Sign out
        </button>
      </div>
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
