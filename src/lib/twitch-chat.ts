/**
 * Twitch live chat for the viewer's chat panel: which channels it shows, the
 * number and colour each one gets, and a read-only IRC client for the merged
 * feed.
 *
 * Kept free of `@/` imports so the unit tests can load it with plain Node.
 */

import type { MediaKind, MediaProvider } from "./media";

/**
 * One colour per possible tile (MAX_SLOTS is 12). Colour alone tells channels
 * apart, so the first six, which cover most grids, are the furthest apart.
 */
export const CHAT_COLORS = [
  "#38bdf8", // sky
  "#fbbf24", // amber
  "#34d399", // emerald
  "#f472b6", // pink
  "#a78bfa", // violet
  "#fb923c", // orange
  "#a3e635", // lime
  "#22d3ee", // cyan
  "#e879f9", // fuchsia
  "#facc15", // yellow
  "#2dd4bf", // teal
  "#818cf8", // indigo
] as const;

export type ChatChannel = {
  /** Twitch login, lower case. */
  login: string;
  /** 1-based, in tile order; picks the colour. */
  number: number;
  color: string;
  /** Tiles showing this channel (the same channel can be added twice). */
  slotIds: string[];
};

type ChatSlot = { id: string; provider: MediaProvider; kind: MediaKind; mediaId: string };

/** Twitch live tiles, one entry per channel, numbered in the order given. */
export function chatChannels(slots: readonly ChatSlot[]): ChatChannel[] {
  const channels: ChatChannel[] = [];
  const byLogin = new Map<string, ChatChannel>();
  for (const slot of slots) {
    if (slot.provider !== "twitch" || slot.kind !== "live") continue;
    const login = slot.mediaId.toLowerCase();
    const existing = byLogin.get(login);
    if (existing) {
      existing.slotIds.push(slot.id);
      continue;
    }
    const number = channels.length + 1;
    const channel: ChatChannel = {
      login,
      number,
      color: CHAT_COLORS[(number - 1) % CHAT_COLORS.length],
      slotIds: [slot.id],
    };
    channels.push(channel);
    byLogin.set(login, channel);
  }
  return channels;
}

/** Address of Twitch's own chat for one channel, embedded in the panel. */
export function twitchChatEmbedUrl(login: string, parents: readonly string[]): string {
  const query = ["darkpopout", ...parents.map((parent) => `parent=${encodeURIComponent(parent)}`)];
  return `https://www.twitch.tv/embed/${encodeURIComponent(login)}/chat?${query.join("&")}`;
}

// ---------------------------------------------------------------------------
// IRC parsing

export type IrcMessage = {
  tags: Record<string, string>;
  /** Nick from the prefix (`nick!user@host`), when there is one. */
  nick: string;
  command: string;
  params: string[];
};

const TAG_ESCAPES: Record<string, string> = { ":": ";", s: " ", "\\": "\\", r: "\r", n: "\n" };

function unescapeTag(value: string): string {
  return value.replace(/\\(.?)/g, (_, char: string) => TAG_ESCAPES[char] ?? char);
}

/** One IRC line (without CRLF), or null when it is empty. */
export function parseIrcLine(line: string): IrcMessage | null {
  let rest = line.trim();
  if (!rest) return null;

  const tags: Record<string, string> = {};
  if (rest.startsWith("@")) {
    const end = rest.indexOf(" ");
    for (const pair of rest.slice(1, end).split(";")) {
      const eq = pair.indexOf("=");
      if (eq === -1) tags[pair] = "";
      else tags[pair.slice(0, eq)] = unescapeTag(pair.slice(eq + 1));
    }
    rest = rest.slice(end + 1).trimStart();
  }

  let nick = "";
  if (rest.startsWith(":")) {
    const end = rest.indexOf(" ");
    const prefix = rest.slice(1, end);
    nick = prefix.split("!")[0];
    rest = rest.slice(end + 1).trimStart();
  }

  const params: string[] = [];
  const trailingAt = rest.indexOf(" :");
  const head = trailingAt === -1 ? rest : rest.slice(0, trailingAt);
  const [command = "", ...middle] = head.split(" ").filter(Boolean);
  params.push(...middle);
  if (trailingAt !== -1) params.push(rest.slice(trailingAt + 2));

  return { tags, nick, command, params };
}

export type MessagePart =
  | { type: "text"; text: string }
  | { type: "emote"; id: string; name: string };

/**
 * Splits a message into text and Twitch emotes. The `emotes` tag gives
 * positions in code points (`25:0-4,12-16/1902:6-10`), not UTF-16 units.
 */
export function splitEmotes(text: string, emotesTag: string): MessagePart[] {
  const chars = Array.from(text);
  const ranges: { start: number; end: number; id: string }[] = [];
  for (const entry of emotesTag ? emotesTag.split("/") : []) {
    const [id, positions] = entry.split(":");
    if (!id || !positions) continue;
    for (const position of positions.split(",")) {
      const [start, end] = position.split("-").map(Number);
      if (Number.isInteger(start) && Number.isInteger(end) && start <= end && end < chars.length) {
        ranges.push({ start, end, id });
      }
    }
  }
  ranges.sort((a, b) => a.start - b.start);

  const parts: MessagePart[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) continue;
    if (range.start > cursor) parts.push({ type: "text", text: chars.slice(cursor, range.start).join("") });
    parts.push({ type: "emote", id: range.id, name: chars.slice(range.start, range.end + 1).join("") });
    cursor = range.end + 1;
  }
  if (cursor < chars.length) parts.push({ type: "text", text: chars.slice(cursor).join("") });
  return parts;
}

/** Below this relative luminance a name colour is lifted toward white. */
const MIN_NAME_LUMINANCE = 0.3;
const FALLBACK_NAME_COLOR = "#d4d4d8";

function channelLuminance(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/**
 * A user's Twitch name colour, made readable on the dark panel: people pick
 * pure blue or dark purple, which Twitch itself brightens in dark mode.
 */
export function readableNameColor(color: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return FALLBACK_NAME_COLOR;
  let rgb = [0, 2, 4].map((at) => parseInt(match[1].slice(at, at + 2), 16));
  const luminance = (values: number[]) =>
    0.2126 * channelLuminance(values[0]) + 0.7152 * channelLuminance(values[1]) + 0.0722 * channelLuminance(values[2]);
  for (let step = 0; step < 10 && luminance(rgb) < MIN_NAME_LUMINANCE; step++) {
    rgb = rgb.map((value) => Math.round(value + (255 - value) * 0.2));
  }
  return `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/** `scale` is Twitch's size step: "1.0" (28px), "2.0" or "3.0". */
export function emoteImageUrl(id: string, scale = "1.0"): string {
  return `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(id)}/default/dark/${scale}`;
}

/**
 * Splits the user's own message into text and emotes by name, since Twitch
 * sends no emote positions for it. `emotes` maps emote names to their ids.
 */
export function partsWithEmotes(text: string, emotes: ReadonlyMap<string, string>): MessagePart[] {
  const parts: MessagePart[] = [];
  for (const token of text.split(/(\s+)/)) {
    if (!token) continue;
    const id = emotes.get(token);
    if (id) {
      parts.push({ type: "emote", id, name: token });
      continue;
    }
    const last = parts[parts.length - 1];
    if (last?.type === "text") last.text += token;
    else parts.push({ type: "text", text: token });
  }
  return parts;
}

export type ChatMessage = {
  id: string;
  channel: string;
  /** Login of the sender, for removing a timed-out user's messages. */
  login: string;
  displayName: string;
  /** Twitch name colour, or "" when the user never picked one. */
  color: string;
  parts: MessagePart[];
  /** `/me` messages and notices (subs, raids) are shown in italics. */
  isAction: boolean;
  isNotice: boolean;
};

export type ChatEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "delete"; channel: string; id: string }
  | { type: "clear-user"; channel: string; login: string }
  | { type: "clear-channel"; channel: string };

const ACTION = /^\u0001ACTION (.*)\u0001$/;

function channelOf(param: string | undefined): string {
  return (param ?? "").replace(/^#/, "").toLowerCase();
}

/** The chat panel's view of one IRC message, or null for everything it ignores. */
export function toChatEvent(message: IrcMessage): ChatEvent | null {
  const { tags, command, params } = message;
  const channel = channelOf(params[0]);

  if (command === "PRIVMSG") {
    let text = params[1] ?? "";
    const action = ACTION.exec(text);
    if (action) text = action[1];
    return {
      type: "message",
      message: {
        id: tags.id || `${channel}:${tags["tmi-sent-ts"] ?? ""}:${message.nick}`,
        channel,
        login: message.nick.toLowerCase(),
        displayName: tags["display-name"] || message.nick,
        color: tags.color ?? "",
        parts: splitEmotes(text, tags.emotes ?? ""),
        isAction: action !== null,
        isNotice: false,
      },
    };
  }

  if (command === "USERNOTICE") {
    const system = tags["system-msg"];
    if (!system) return null;
    return {
      type: "message",
      message: {
        id: tags.id || `${channel}:notice:${tags["tmi-sent-ts"] ?? ""}`,
        channel,
        login: (tags.login ?? "").toLowerCase(),
        displayName: "",
        color: "",
        parts: [{ type: "text", text: system }],
        isAction: false,
        isNotice: true,
      },
    };
  }

  // Twitch's replies to what the signed-in user sent: slow mode, followers
  // only, and so on. Notices for "*" concern the login and are handled by
  // the client.
  if (command === "NOTICE" && channel && channel !== "*") {
    return {
      type: "message",
      message: {
        id: `${channel}:notice:${tags["msg-id"] ?? ""}:${Date.now()}`,
        channel,
        login: "",
        displayName: "",
        color: "",
        parts: [{ type: "text", text: params[1] ?? "" }],
        isAction: false,
        isNotice: true,
      },
    };
  }

  if (command === "CLEARMSG" && tags["target-msg-id"]) {
    return { type: "delete", channel, id: tags["target-msg-id"] };
  }

  if (command === "CLEARCHAT") {
    const login = params[1];
    return login
      ? { type: "clear-user", channel, login: login.toLowerCase() }
      : { type: "clear-channel", channel };
  }

  return null;
}

/** Applies one event to the feed, keeping at most `limit` messages. */
export function applyChatEvent(feed: ChatMessage[], event: ChatEvent, limit: number): ChatMessage[] {
  switch (event.type) {
    case "message": {
      const next = feed.length >= limit ? feed.slice(feed.length - limit + 1) : feed.slice();
      next.push(event.message);
      return next;
    }
    case "delete":
      return feed.filter((m) => !(m.channel === event.channel && m.id === event.id));
    case "clear-user":
      return feed.filter((m) => !(m.channel === event.channel && m.login === event.login));
    case "clear-channel":
      return feed.filter((m) => m.channel !== event.channel);
  }
}

// ---------------------------------------------------------------------------
// Sending

/** Twitch rejects chat messages longer than this. */
export const MAX_CHAT_LENGTH = 500;

/** One line, trimmed to Twitch's limit; `/me text` becomes an action. */
function readOutgoing(text: string): { clean: string; action: RegExpExecArray | null } {
  const clean = text.replace(/[\r\n]+/g, " ").trim().slice(0, MAX_CHAT_LENGTH);
  return { clean, action: /^\/me\s+(.+)$/i.exec(clean) };
}

/** The IRC line that sends `text` to a channel, or null when there is nothing to send. */
export function outgoingLine(channel: string, text: string): string | null {
  const { clean, action } = readOutgoing(text);
  if (!clean) return null;
  const body = action ? `\u0001ACTION ${action[1]}\u0001` : clean;
  return `PRIVMSG #${channel.toLowerCase()} :${body}`;
}

export type ChatIdentity = { login: string; displayName: string; color: string };

/**
 * What the user just sent, as a feed message. Twitch doesn't echo a sender's
 * own messages back over IRC, so the feed adds it itself.
 */
export function ownMessage(
  channel: string,
  text: string,
  identity: ChatIdentity,
  sentAt: number,
  emotes?: ReadonlyMap<string, string>,
): ChatMessage {
  const { clean, action } = readOutgoing(text);
  const body = action ? action[1] : clean;
  return {
    id: `own:${channel}:${sentAt}`,
    channel: channel.toLowerCase(),
    login: identity.login,
    displayName: identity.displayName || identity.login,
    color: identity.color,
    parts: emotes?.size ? partsWithEmotes(body, emotes) : [{ type: "text", text: body }],
    isAction: action !== null,
    isNotice: false,
  };
}

// ---------------------------------------------------------------------------
// Connection

const IRC_URL = "wss://irc-ws.chat.twitch.tv:443";
const RECONNECT_MIN_MS = 1000;
const RECONNECT_MAX_MS = 30000;

export type ChatStatus = "connecting" | "connected" | "disconnected";

export type ChatCredentials = { login: string; token: string };

type ChatClientOptions = {
  onEvent: (event: ChatEvent) => void;
  onStatus: (status: ChatStatus) => void;
  /** Twitch refused the token: it was revoked or expired. */
  onAuthFailed?: () => void;
  /** A joined channel's numeric id, which Twitch's API asks for. */
  onRoomId?: (channel: string, roomId: string) => void;
};

/**
 * Without credentials, joins channels anonymously (a `justinfan` nick),
 * which Twitch serves read-only. With a signed-in user's token the same
 * connection can also send.
 */
export class TwitchChatClient {
  private socket: WebSocket | null = null;
  private channels = new Set<string>();
  private joined = new Set<string>();
  private retryMs = RECONNECT_MIN_MS;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  private credentials: ChatCredentials | null = null;
  private identity: ChatIdentity | null = null;
  private readonly options: ChatClientOptions;

  constructor(options: ChatClientOptions) {
    this.options = options;
  }

  setChannels(logins: readonly string[]): void {
    this.channels = new Set(logins.map((login) => login.toLowerCase()));
    if (this.channels.size === 0) {
      this.disconnect();
      return;
    }
    if (!this.socket) {
      this.connect();
      return;
    }
    if (this.socket.readyState === WebSocket.OPEN) this.syncJoins();
  }

  /** Switches between anonymous and signed-in by reconnecting. */
  setCredentials(credentials: ChatCredentials | null): void {
    const same =
      credentials?.login === this.credentials?.login && credentials?.token === this.credentials?.token;
    if (same) return;
    this.credentials = credentials;
    this.identity = credentials
      ? { login: credentials.login, displayName: credentials.login, color: "" }
      : null;
    if (this.socket) {
      this.disconnect();
      this.connect();
    }
  }

  /** True when a signed-in connection is up and has joined the channel. */
  canSend(channel: string): boolean {
    return (
      this.credentials !== null &&
      this.socket?.readyState === WebSocket.OPEN &&
      this.joined.has(channel.toLowerCase())
    );
  }

  /**
   * Sends a chat message and adds it to the feed, with `emotes` (name to id)
   * drawn as images. False when it could not be sent.
   */
  send(channel: string, text: string, emotes?: ReadonlyMap<string, string>): boolean {
    const line = outgoingLine(channel, text);
    if (!line || !this.identity || !this.canSend(channel)) return false;
    this.socket?.send(line);
    this.options.onEvent({
      type: "message",
      message: ownMessage(channel, text, this.identity, Date.now(), emotes),
    });
    return true;
  }

  close(): void {
    this.closed = true;
    this.disconnect();
  }

  private connect(): void {
    if (this.closed) return;
    this.options.onStatus("connecting");
    const socket = new WebSocket(IRC_URL);
    this.socket = socket;
    this.joined.clear();

    socket.onopen = () => {
      socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      if (this.credentials) {
        socket.send(`PASS oauth:${this.credentials.token}`);
        socket.send(`NICK ${this.credentials.login}`);
      } else {
        socket.send("PASS SCHMOOPIIE");
        socket.send(`NICK justinfan${Math.floor(10000 + Math.random() * 80000)}`);
      }
    };
    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      for (const line of event.data.split("\r\n")) this.handleLine(socket, line);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.options.onStatus("disconnected");
      this.scheduleReconnect();
    };
  }

  private handleLine(socket: WebSocket, line: string): void {
    const message = parseIrcLine(line);
    if (!message) return;
    switch (message.command) {
      case "PING":
        socket.send(`PONG :${message.params[0] ?? "tmi.twitch.tv"}`);
        return;
      case "001":
        // Logged in: the connection is good, so the next drop retries quickly.
        this.retryMs = RECONNECT_MIN_MS;
        this.options.onStatus("connected");
        this.syncJoins();
        return;
      case "RECONNECT":
        socket.close();
        return;
      case "ROOMSTATE": {
        // Sent on join with the full room state, later with changes only.
        const roomId = message.tags["room-id"];
        const channel = (message.params[0] ?? "").replace(/^#/, "").toLowerCase();
        if (roomId && channel) this.options.onRoomId?.(channel, roomId);
        return;
      }
      case "GLOBALUSERSTATE":
      case "USERSTATE":
        // How the signed-in user looks in chat, for the messages they send.
        if (this.identity) {
          this.identity = {
            login: this.identity.login,
            displayName: message.tags["display-name"] || this.identity.displayName,
            color: message.tags.color ?? this.identity.color,
          };
        }
        return;
      case "NOTICE":
        if (message.params[0] === "*" && /authentication failed|improperly formatted auth/i.test(message.params[1] ?? "")) {
          // Fall back to reading anonymously; the panel asks to sign in again.
          this.credentials = null;
          this.identity = null;
          this.options.onAuthFailed?.();
          this.disconnect();
          this.connect();
          return;
        }
        break;
    }
    const chatEvent = toChatEvent(message);
    if (chatEvent) this.options.onEvent(chatEvent);
  }

  private syncJoins(): void {
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const leave = [...this.joined].filter((login) => !this.channels.has(login));
    const join = [...this.channels].filter((login) => !this.joined.has(login));
    if (leave.length) socket.send(`PART ${leave.map((login) => `#${login}`).join(",")}`);
    if (join.length) socket.send(`JOIN ${join.map((login) => `#${login}`).join(",")}`);
    this.joined = new Set(this.channels);
  }

  private scheduleReconnect(): void {
    if (this.closed || this.channels.size === 0 || this.retryTimer) return;
    const delay = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, RECONNECT_MAX_MS);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }

  private disconnect(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const socket = this.socket;
    this.socket = null;
    this.joined.clear();
    if (socket) {
      socket.onclose = null;
      socket.close();
    }
    this.options.onStatus("disconnected");
  }
}
