export type MediaProvider = "youtube" | "twitch";
export type MediaKind = "vod" | "live";

export type MediaPlayer = {
  provider: MediaProvider;
  canSeek: boolean;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  isPaused: () => boolean;
  destroy: () => void;
};

export type ParsedMediaInput = {
  provider: MediaProvider;
  kind: MediaKind;
  /** YouTube videoId, Twitch VOD id (digits), or Twitch channel login */
  mediaId: string;
  offset: number;
  sourceKey: string;
};
