import {
  VALIDATE_INTERVAL_MS,
  revokeToken,
  takeAuthFragment,
  validateToken,
} from "@/lib/twitch-auth";
import { useChatStore } from "@/store/chat";

const EXPIRED_NOTICE = "Your Twitch sign-in has expired. Sign in again to chat.";

/**
 * Finishes a Twitch sign-in when the page was opened by Twitch's redirect.
 * Returns true when it was, so the viewer can reopen the chat panel the
 * user signed in from. Call before anything rewrites the URL.
 */
export function finishTwitchSignIn(): boolean {
  const reply = takeAuthFragment();
  if (!reply) return false;
  const { setTwitchAuth, setAuthNotice } = useChatStore.getState();
  if (reply.type === "error") {
    setAuthNotice(reply.message);
    return true;
  }
  setAuthNotice(null);
  validateToken(reply.token)
    .then((auth) => {
      setTwitchAuth(auth);
      if (!auth) setAuthNotice("Twitch didn't grant chat access. Please try again.");
    })
    .catch((error: unknown) => {
      console.error("Twitch sign-in check failed", error);
      setAuthNotice("Couldn't reach Twitch to finish signing in. Please try again.");
    });
  return true;
}

async function checkStoredToken(): Promise<void> {
  const { twitchAuth, setTwitchAuth, setAuthNotice } = useChatStore.getState();
  if (!twitchAuth) return;
  try {
    const fresh = await validateToken(twitchAuth.token);
    // Signed out or in again while the check ran: leave the newer state alone.
    if (useChatStore.getState().twitchAuth?.token !== twitchAuth.token) return;
    setTwitchAuth(fresh);
    if (!fresh) setAuthNotice(EXPIRED_NOTICE);
  } catch (error) {
    // Twitch unreachable: keep the token and try again at the next check.
    console.error("Twitch token check failed", error);
  }
}

/** Re-checks the stored token now and hourly, as Twitch asks of apps. */
export function startTwitchTokenChecks(): () => void {
  void checkStoredToken();
  const timer = window.setInterval(() => void checkStoredToken(), VALIDATE_INTERVAL_MS);
  return () => window.clearInterval(timer);
}

export async function signOutOfTwitch(): Promise<void> {
  const { twitchAuth, setTwitchAuth, setAuthNotice } = useChatStore.getState();
  setTwitchAuth(null);
  setAuthNotice(null);
  if (!twitchAuth) return;
  try {
    await revokeToken(twitchAuth.token);
  } catch (error) {
    // The token is already gone from this browser; Twitch expires it anyway.
    console.error("Twitch sign-out could not revoke the token", error);
  }
}

/** Called when the chat connection rejects the token. */
export function dropExpiredTwitchAuth(): void {
  const { setTwitchAuth, setAuthNotice } = useChatStore.getState();
  setTwitchAuth(null);
  setAuthNotice(EXPIRED_NOTICE);
}
