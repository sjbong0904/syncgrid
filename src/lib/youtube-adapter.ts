import type { MediaPlayer } from "@/lib/media";
import type { YTPlayer } from "@/types/youtube";

export function readYouTubeLiveFlag(player: YTPlayer): boolean | undefined {
  try {
    return player.getVideoData?.()?.isLive;
  } catch {
    // Some embeds don't expose video data yet.
    return undefined;
  }
}

export function wrapYouTubePlayer(player: YTPlayer): MediaPlayer {
  return {
    provider: "youtube",
    canSeek: true,
    play: () => player.playVideo(),
    pause: () => player.pauseVideo(),
    seekTo: (seconds) => player.seekTo(Math.max(0, seconds), true),
    getCurrentTime: () => {
      try {
        return player.getCurrentTime();
      } catch {
        return 0;
      }
    },
    getDuration: () => {
      try {
        return player.getDuration();
      } catch {
        return 0;
      }
    },
    mute: () => player.mute(),
    unMute: () => player.unMute(),
    setPlaybackRate: (rate) => {
      try {
        player.setPlaybackRate(rate);
      } catch {
        // Some videos do not allow rate changes.
      }
    },
    isPaused: () => {
      try {
        const state = player.getPlayerState();
        return state === 2 || state === 5 || state === -1 || state === 0;
      } catch {
        return true;
      }
    },
    destroy: () => {
      try {
        player.destroy();
      } catch {
        // Already destroyed.
      }
    },
  };
}
