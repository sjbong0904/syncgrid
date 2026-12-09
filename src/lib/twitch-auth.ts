/**
 * Twitch sign-in for sending chat from the merged feed.
 *
 * Uses the implicit grant flow: Twitch hands the token straight back to the
 * browser in the URL fragment, so there is no server and no client secret
 * (the app is registered as a Public client). The token stays in this
 * browser only.
 *
 * Kept free of `@/` imports so the unit tests can load it with plain Node.
 */

/** Public by design: it identifies the app on Twitch's sign-in page. */
export const TWITCH_CLIENT_ID = "z94e3zdv3nhjw5c26j8zkqnhs3a1i3";
export const TWITCH_CHAT_SCOPES = ["chat:read", "chat:edit"] as const;
/** Optional: lists the user's emotes for the picker. Older sign-ins lack it. */
export const TWITCH_EMOTE_SCOPE = "user:read:emotes";
/** Registered on the Twitch app; Twitch only redirects to exact matches. */
export const TWITCH_REDIRECT_PATH = "/watch";

const STATE_KEY = "syncgrid-twitch-oauth-state";
/** Twitch asks apps to re-validate tokens on start and at least hourly. */
export const VALIDATE_INTERVAL_MS = 60 * 60 * 1000;

export type TwitchAuth = {
  token: string;
  login: string;
  userId: string;
  /** Epoch ms; 0 when Twitch gave no expiry. */
  expiresAt: number;
  /** Granted the emote scope. Missing on sign-ins saved before it was asked for. */
  canReadEmotes?: boolean;
};

export function buildAuthorizeUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    response_type: "token",
    client_id: TWITCH_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: [...TWITCH_CHAT_SCOPES, TWITCH_EMOTE_SCOPE].join(" "),
    state,
  });
  return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`;
}

export type AuthFragment =
  | { type: "token"; token: string }
  | { type: "error"; message: string };

/**
 * Reads Twitch's reply from the URL fragment. Null when the fragment is not
 * a sign-in reply; an error when the state does not match the one we sent,
 * so a token planted in a link is never used.
 */
export function parseAuthFragment(hash: string, expectedState: string | null): AuthFragment | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const token = params.get("access_token");
  const error = params.get("error");
  if (!token && !error) return null;
  if (!expectedState || params.get("state") !== expectedState) {
    return { type: "error", message: "Twitch sign-in could not be verified. Please try again." };
  }
  if (error) {
    return {
      type: "error",
      message: error === "access_denied" ? "Twitch sign-in was cancelled." : "Twitch sign-in failed.",
    };
  }
  return { type: "token", token: token as string };
}

/** Sends the browser to Twitch's sign-in page. */
export function startTwitchSignIn(): void {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, state);
  window.location.assign(buildAuthorizeUrl(`${window.location.origin}${TWITCH_REDIRECT_PATH}`, state));
}

/**
 * Takes a sign-in reply out of the address bar (so it is never shared or
 * bookmarked) and returns it. Call before anything rewrites the URL.
 */
export function takeAuthFragment(): AuthFragment | null {
  const reply = parseAuthFragment(window.location.hash, sessionStorage.getItem(STATE_KEY));
  if (!reply) return null;
  sessionStorage.removeItem(STATE_KEY);
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  return reply;
}

type ValidateResponse = {
  login?: string;
  user_id?: string;
  expires_in?: number;
  scopes?: string[];
};

/** Checks a token with Twitch. Null when it is no longer valid or lacks the chat scopes. */
export async function validateToken(token: string): Promise<TwitchAuth | null> {
  const response = await fetch("https://id.twitch.tv/oauth2/validate", {
    headers: { Authorization: `OAuth ${token}` },
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Twitch token check failed (${response.status})`);
  const body = (await response.json()) as ValidateResponse;
  const scopes = new Set(body.scopes ?? []);
  if (!body.login || !body.user_id || !TWITCH_CHAT_SCOPES.every((scope) => scopes.has(scope))) {
    return null;
  }
  return {
    token,
    login: body.login,
    userId: body.user_id,
    expiresAt: body.expires_in ? Date.now() + body.expires_in * 1000 : 0,
    canReadEmotes: scopes.has(TWITCH_EMOTE_SCOPE),
  };
}

/** Tells Twitch to forget the token. Best effort: sign-out goes ahead regardless. */
export async function revokeToken(token: string): Promise<void> {
  await fetch("https://id.twitch.tv/oauth2/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: TWITCH_CLIENT_ID, token }).toString(),
  });
}
