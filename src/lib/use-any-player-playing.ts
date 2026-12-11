import { useEffect, useState } from "react";
import { hasPlayingPlayer } from "@/lib/player-registry";

const POLL_MS = 250;

/**
 * True while any video is playing, including one started from its own embed
 * while the master timeline is stopped. Polled because the embeds don't share
 * a playback event.
 */
export function useAnyPlayerPlaying(): boolean {
  const [isAnyPlaying, setIsAnyPlaying] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setIsAnyPlaying(hasPlayingPlayer()), POLL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return isAnyPlaying;
}
