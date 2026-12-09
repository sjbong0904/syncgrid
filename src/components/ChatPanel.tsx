"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { EmoteIcon, TwitchGlitchIcon } from "@/components/ControlIcons";
import { getTwitchParents } from "@/lib/twitch";
import { TWITCH_CLIENT_ID, startTwitchSignIn, type TwitchAuth } from "@/lib/twitch-auth";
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
import {
  emoteLookup,
  fetchUserEmotes,
  groupEmotes,
  type EmoteGroupKey,
  type UserEmote,
} from "@/lib/twitch-emotes";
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

type SendMessage = (channel: string, text: string, emotes?: ReadonlyMap<string, string>) => boolean;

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
  const { feed, status, send, roomIds } = useMergedChat(channels);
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
          roomIds={roomIds}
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
  // Channel login to Twitch's numeric id, learned from ROOMSTATE on join.
  const [roomIds, setRoomIds] = useState<Record<string, string>>({});

  useEffect(() => {
    const client = new TwitchChatClient({
      onEvent: (event) => setFeed((current) => applyChatEvent(current, event, FEED_LIMIT)),
      onStatus: setStatus,
      onAuthFailed: dropExpiredTwitchAuth,
      onRoomId: (channel, roomId) =>
        setRoomIds((current) => (current[channel] === roomId ? current : { ...current, [channel]: roomId })),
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

  const send: SendMessage = (channel, text, emotes) => clientRef.current?.send(channel, text, emotes) ?? false;
  return { feed, status, send, roomIds };
}

function MergedFeed({
  feed,
  status,
  channels,
  roomIds,
  onSend,
}: {
  feed: ChatMessage[];
  status: ChatStatus;
  channels: ChatChannel[];
  roomIds: Record<string, string>;
  onSend: SendMessage;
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
        roomIds={roomIds}
        isConnected={status === "connected"}
        onSend={(channel, text, emotes) => {
          const sent = onSend(channel, text, emotes);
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
  roomIds,
  isConnected,
  onSend,
}: {
  channels: ChatChannel[];
  roomIds: Record<string, string>;
  isConnected: boolean;
  onSend: SendMessage;
}) {
  const auth = useChatStore((state) => state.twitchAuth);
  const notice = useChatStore((state) => state.authNotice);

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

  if (channels.length === 0) return null;
  return (
    <SignedInComposer
      auth={auth}
      channels={channels}
      roomIds={roomIds}
      isConnected={isConnected}
      onSend={onSend}
    />
  );
}

function SignedInComposer({
  auth,
  channels,
  roomIds,
  isConnected,
  onSend,
}: {
  auth: TwitchAuth;
  channels: ChatChannel[];
  roomIds: Record<string, string>;
  isConnected: boolean;
  onSend: SendMessage;
}) {
  const [target, setTarget] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  // Fall back to the first channel when the chosen one is removed or left out.
  const current = channels.find((channel) => channel.login === target) ?? channels[0];
  const roomId = roomIds[current.login];

  // Grow with the text, a line at a time, up to a few lines.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, MAX_COMPOSER_HEIGHT)}px`;
  }, [text]);

  const emotes = useUserEmotes(auth, roomId);
  const lookup = useMemo(() => emoteLookup(emotes.list), [emotes.list]);

  function cycle(step: number) {
    const index = channels.findIndex((channel) => channel.login === current.login);
    setTarget(channels[(index + step + channels.length) % channels.length].login);
  }

  function submit() {
    if (!text.trim()) return;
    if (onSend(current.login, text, lookup)) {
      setText("");
      setError(null);
    } else {
      setError("Not connected to this chat yet. Try again in a moment.");
    }
  }

  // Puts the emote's name at the caret with a space either side; Twitch turns
  // the name into the emote. The picker stays open for picking several.
  function insertEmote(name: string) {
    const box = boxRef.current;
    const start = box?.selectionStart ?? text.length;
    const end = box?.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const insert = `${before && !/\s$/.test(before) ? " " : ""}${name} `;
    const next = (before + insert + text.slice(end)).slice(0, MAX_CHAT_LENGTH);
    setText(next);
    const caret = Math.min(before.length + insert.length, next.length);
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="relative border-t border-zinc-800 px-2 py-2">
      {isPickerOpen ? (
        <EmotePicker
          auth={auth}
          channel={current}
          channelId={roomId}
          emotes={emotes}
          onPick={insertEmote}
          onClose={() => setIsPickerOpen(false)}
        />
      ) : null}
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
            } else if (event.key === "Escape" && isPickerOpen) {
              event.preventDefault();
              setIsPickerOpen(false);
            }
          }}
          placeholder={isConnected ? `Message ${current.login}` : "Connecting…"}
          aria-label={`Message to ${current.login}`}
          // Twitch takes one line per message; long ones wrap here instead.
          className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-5 text-zinc-100 outline-none placeholder:text-zinc-500 disabled:opacity-60"
        />
        <button
          type="button"
          data-emote-toggle
          onClick={() => setIsPickerOpen(!isPickerOpen)}
          aria-expanded={isPickerOpen}
          aria-label="Emotes"
          title="Emotes"
          className={`inline-flex size-7 shrink-0 items-center justify-center rounded ${
            isPickerOpen ? "text-zinc-100" : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          <EmoteIcon className="size-[18px]" />
        </button>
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

/** Lists for every token and channel, shared by panels opened again later. */
const emoteRequests = new Map<string, Promise<UserEmote[]>>();

function loadEmotes(auth: TwitchAuth, broadcasterId: string | undefined): Promise<UserEmote[]> {
  const key = `${auth.token}:${broadcasterId ?? ""}`;
  let request = emoteRequests.get(key);
  if (!request) {
    request = fetchUserEmotes({
      token: auth.token,
      clientId: TWITCH_CLIENT_ID,
      userId: auth.userId,
      broadcasterId,
    });
    // A failed list is asked for again next time instead of staying broken.
    request.catch(() => emoteRequests.delete(key));
    emoteRequests.set(key, request);
  }
  return request;
}

type EmoteList = { list: UserEmote[]; isLoading: boolean; hasFailed: boolean };
const NO_EMOTES: UserEmote[] = [];

/**
 * The emotes the signed-in user can send in a channel: theirs everywhere plus
 * the channel's follower emotes. Loaded as soon as there is a sign-in, so
 * sent messages can show emotes even before the picker is opened.
 */
function useUserEmotes(auth: TwitchAuth, broadcasterId: string | undefined): EmoteList {
  const key = `${auth.token}:${broadcasterId ?? ""}`;
  const [loaded, setLoaded] = useState<{ key: string; list: UserEmote[]; hasFailed: boolean } | null>(null);
  const canRead = auth.canReadEmotes === true;

  useEffect(() => {
    if (!canRead) return;
    let isCurrent = true;
    loadEmotes(auth, broadcasterId)
      .then((list) => {
        if (isCurrent) setLoaded({ key, list, hasFailed: false });
      })
      .catch((error: unknown) => {
        console.error("Couldn't load Twitch emotes", error);
        if (isCurrent) setLoaded({ key, list: NO_EMOTES, hasFailed: true });
      });
    return () => {
      isCurrent = false;
    };
    // `auth` changes identity on every hourly check; the key covers what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, canRead]);

  if (!canRead) return { list: NO_EMOTES, isLoading: false, hasFailed: false };
  // While another channel's list loads, keep showing the last one.
  return {
    list: loaded?.list ?? NO_EMOTES,
    isLoading: loaded?.key !== key,
    hasFailed: loaded?.key === key && loaded.hasFailed,
  };
}

/**
 * Twitch emotes above the message box, inside the panel: anything drawn over
 * a Twitch player would stop it, so the picker never leaves the chat column.
 */
function EmotePicker({
  auth,
  channel,
  channelId,
  emotes,
  onPick,
  onClose,
}: {
  auth: TwitchAuth;
  channel: ChatChannel;
  channelId: string | undefined;
  emotes: EmoteList;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const pickerRef = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => groupEmotes(emotes.list, channelId, query), [emotes.list, channelId, query]);
  const groupTitle: Record<EmoteGroupKey, string> = {
    channel: channel.login,
    other: "Other channels",
    global: "Twitch",
  };

  // Close on a press anywhere else, except the button that toggles it.
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Element | null;
      if (pickerRef.current?.contains(target) || target?.closest("[data-emote-toggle]")) return;
      onClose();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [onClose]);

  return (
    <div
      ref={pickerRef}
      role="dialog"
      aria-label="Twitch emotes"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="absolute inset-x-2 bottom-full z-20 mb-1 flex max-h-80 flex-col overflow-hidden rounded-md border border-zinc-800 bg-zinc-900 shadow-lg"
    >
      {auth.canReadEmotes ? (
        <>
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search emotes"
            aria-label="Search emotes"
            className="m-2 mb-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-600"
          />
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {groups.map((group) => (
              <section key={group.key} className="mt-1">
                <h3 className="sticky top-0 bg-zinc-900 py-1 text-[11px] font-medium text-zinc-400">
                  {groupTitle[group.key]}
                </h3>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-0.5">
                  {group.emotes.map((emote) => (
                    <button
                      key={emote.id}
                      type="button"
                      onClick={() => onPick(emote.name)}
                      title={emote.name}
                      aria-label={emote.name}
                      className="flex aspect-square items-center justify-center rounded hover:bg-zinc-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- remote emote, no optimisation needed */}
                      <img src={emoteImageUrl(emote.id, "2.0")} alt="" loading="lazy" className="size-7 object-contain" />
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {groups.length === 0 ? (
              <p className="py-3 text-center text-xs text-zinc-500">
                {emotes.isLoading
                  ? "Loading emotes…"
                  : emotes.hasFailed
                    ? "Couldn't load your emotes from Twitch."
                    : query
                      ? "No emotes match."
                      : "No emotes to show."}
              </p>
            ) : null}
          </div>
        </>
      ) : (
        <div className="p-3 text-xs text-zinc-300">
          <p>Sign in with Twitch again to let SyncGrid list the emotes you can use.</p>
          <button
            type="button"
            onClick={startTwitchSignIn}
            className="mt-2 w-full rounded-md bg-zinc-800 px-3 py-1.5 text-xs text-zinc-100 hover:bg-zinc-700"
          >
            Sign in again
          </button>
        </div>
      )}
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
