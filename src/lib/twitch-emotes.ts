/**
 * The signed-in user's Twitch emotes, for the chat panel's picker.
 *
 * Kept free of imports so the unit tests can load it with plain Node.
 */

export type UserEmote = {
  id: string;
  name: string;
  /** Twitch's emote_type: "globals", "smilies", "subscriptions", "follower", … */
  type: string;
  /** Broadcaster who owns it; "0" for Twitch's own. */
  ownerId: string;
};

type HelixEmote = { id: string; name: string; emote_type: string; owner_id: string };
type HelixPage = { data?: HelixEmote[]; pagination?: { cursor?: string } };

const USER_EMOTES_URL = "https://api.twitch.tv/helix/chat/emotes/user";
/** Stops a runaway cursor; real accounts fit in far fewer pages. */
const MAX_PAGES = 30;

/** Twitch's own emote types, shown under Global. */
const TWITCH_EMOTE_TYPES = new Set(["globals", "smilies"]);

type FetchOptions = {
  token: string;
  clientId: string;
  userId: string;
  /** Includes that channel's follower emotes when the user follows it. */
  broadcasterId?: string;
};

/** Every emote the user can send, following Twitch's pages. */
export async function fetchUserEmotes({ token, clientId, userId, broadcasterId }: FetchOptions): Promise<UserEmote[]> {
  const byId = new Map<string, UserEmote>();
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({ user_id: userId });
    if (broadcasterId) params.set("broadcaster_id", broadcasterId);
    if (after) params.set("after", after);
    const response = await fetch(`${USER_EMOTES_URL}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}`, "Client-Id": clientId },
    });
    if (!response.ok) throw new Error(`Twitch emote list failed (${response.status})`);
    const body = (await response.json()) as HelixPage;
    for (const emote of body.data ?? []) {
      byId.set(emote.id, { id: emote.id, name: emote.name, type: emote.emote_type, ownerId: emote.owner_id });
    }
    after = body.pagination?.cursor;
    if (!after) break;
  }
  return [...byId.values()];
}

export type EmoteGroupKey = "channel" | "other" | "global";
export type EmoteGroup = { key: EmoteGroupKey; emotes: UserEmote[] };

/**
 * Groups emotes for the picker: the channel being written to first, then the
 * user's other channel emotes, then Twitch's global ones. Empty groups are
 * left out; `query` keeps names containing it, ignoring case.
 */
export function groupEmotes(emotes: readonly UserEmote[], channelId: string | undefined, query = ""): EmoteGroup[] {
  const needle = query.trim().toLowerCase();
  const groups: Record<EmoteGroupKey, UserEmote[]> = { channel: [], other: [], global: [] };
  for (const emote of emotes) {
    if (needle && !emote.name.toLowerCase().includes(needle)) continue;
    if (channelId && emote.ownerId === channelId) groups.channel.push(emote);
    else if (emote.ownerId === "0" || TWITCH_EMOTE_TYPES.has(emote.type)) groups.global.push(emote);
    else groups.other.push(emote);
  }
  return (["channel", "other", "global"] as const)
    .map((key) => ({ key, emotes: groups[key] }))
    .filter((group) => group.emotes.length > 0);
}

/** Emote names to ids, for drawing the user's own messages. */
export function emoteLookup(emotes: readonly UserEmote[]): Map<string, string> {
  return new Map(emotes.map((emote) => [emote.name, emote.id]));
}
