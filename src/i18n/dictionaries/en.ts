import type { HeroLabels } from "@/components/HeroPreview";
import type { LandingLabels } from "@/components/LandingStart";

export type Dictionary = {
  meta: {
    home: { title: string; description: string };
    guides: { title: string; description: string };
    guide: { title: string };
  };
  home: {
    eyebrow: string;
    h1: string;
    lead: string;
    statement: string;
    features: { title: string; body: string }[];
    howItWorks: string;
    steps: { title: string; body: string }[];
    shortcuts: { playPause: string; seek: string; fullscreen: string };
    useCasesHeading: string;
    useCases: string[];
    guidesHeading: string;
    readGuide: string;
    faqHeading: string;
    faq: { q: string; a: string }[];
    ctaHeading: string;
    ctaBody: string;
    ctaLink: string;
  };
  guidesIndex: {
    h1: string;
    lead: string;
    minRead: string;
  };
  guide: {
    back: string;
    updated: string;
    minRead: string;
    tip: string;
    tryItNow: string;
    guidance: string;
    startWatching: string;
    moreGuides: string;
  };
  landing: LandingLabels;
  hero: HeroLabels;
  nav: {
    guides: string;
    openViewer: string;
    privacy: string;
    notAffiliated: string;
    languages: string;
  };
};

export const en: Dictionary = {
  meta: {
    home: {
      title: "SyncGrid — Watch multiple YouTube & Twitch videos in sync",
      description:
        "Play multiple YouTube and Twitch videos side by side, synced to the same moment.",
    },
    guides: {
      title: "Guides | SyncGrid",
      description:
        "How to watch several YouTube and Twitch videos at once, line them up to the same moment, and compare them side by side.",
    },
    guide: {
      title: "{title} | SyncGrid",
    },
  },
  home: {
    eyebrow: "YouTube / Twitch / up to {n} videos",
    h1: "Watch multiple videos in sync",
    lead: "Put YouTube and Twitch videos side by side, line them up to the same moment, and control them all with one timeline.",
    statement: "Line them up once, and every screen plays the same moment",
    features: [
      {
        title: "Synced to the same moment",
        body: "One master timeline drives every video. Line each one up once and play, pause and seek them all together.",
      },
      {
        title: "Any layout you want",
        body: "Start from a template, or choose Free in Layout to move, resize, or double-click a video to maximize it. Pick a template to line them up again.",
      },
      {
        title: "YouTube and Twitch together",
        body: "Mix YouTube videos, Twitch VODs and Twitch live channels in the same screen.",
      },
      {
        title: "Share with a link",
        body: "The address bar always holds your setup: videos, offsets, layout and time. Copy it and send it.",
      },
    ],
    howItWorks: "How it works",
    steps: [
      {
        title: "Paste your links",
        body: "Add up to 12 YouTube or Twitch URLs. A timestamp in the link (like ?t=90) is used as the starting point.",
      },
      {
        title: "Line them up",
        body: "Seek each video to the same moment, or nudge it with the buttons in its corner. For a big gap, type the offset, like 1:02:03.",
      },
      {
        title: "Play them together",
        body: "Press play or Space. If one video drifts during playback, SyncGrid pulls it back in line.",
      },
    ],
    shortcuts: {
      playPause: "play or pause",
      seek: "seek 5 s",
      fullscreen: "fullscreen",
    },
    useCasesHeading: "What you can use it for",
    useCases: [
      "The same event from several cameras or streams",
      "Co-streams where each streamer has their own channel",
      "Comparing covers, performances or takes side by side",
      "Original video next to reactions or commentary",
      "Lectures, talks or tutorials alongside each other",
      "Sports, races and speedruns from different broadcasts",
    ],
    guidesHeading: "Guides",
    readGuide: "Read →",
    faqHeading: "FAQ",
    faq: [
      {
        q: "Is it free?",
        a: "Yes. There is nothing to install and no account to create.",
      },
      {
        q: "Does SyncGrid download or re-host videos?",
        a: "No. Every video plays in the official YouTube or Twitch embedded player, straight from the platform.",
      },
      {
        q: "How does syncing work?",
        a: "Each video stores an offset from a shared master timeline. When you play or seek, every player is moved to master time plus its offset, and small drift is corrected while playing.",
      },
      {
        q: "Can I sync videos that start hours apart?",
        a: "Yes. Click a video's offset and type the gap, like 1:02:03 or -45:00. Offsets up to 48 hours work.",
      },
      {
        q: "Can I sync Twitch live channels?",
        a: "Live channels can't be seeked, so they play and pause together but aren't time-aligned. YouTube videos and Twitch VODs are fully synced.",
      },
      {
        q: "Why won't a video load?",
        a: "Some uploaders turn off embedding, and some videos are age- or region-restricted. Those can only be watched on the original site.",
      },
      {
        q: "Is my session saved?",
        a: "Yes, in your browser. Reopen the viewer and your videos, offsets and layout are still there.",
      },
    ],
    ctaHeading: "Two videos are all it takes",
    ctaBody: "Nothing to install and no account. Just paste your links.",
    ctaLink: "↑ Paste your links",
  },
  guidesIndex: {
    h1: "Guides",
    lead: "Short how-tos for watching and comparing videos in sync.",
    minRead: "{n} min read",
  },
  guide: {
    back: "← All guides",
    updated: "Updated {date}",
    minRead: "{n} min read",
    tip: "Tip: ",
    tryItNow: "Try it now",
    guidance: "Paste your links to start. It's free and needs no account.",
    startWatching: "Start watching",
    moreGuides: "More guides",
  },
  landing: {
    placeholder:
      "Paste YouTube / Twitch URLs, one per line\nhttps://www.youtube.com/watch?v=…\nhttps://www.twitch.tv/videos/…",
    ariaLabel: "Video URLs",
    submit: "Open viewer",
    empty: "No YouTube or Twitch URL found in the text.",
    limit: "Up to {n} links, one per line",
    hintFilled: "Paste links to play them in sync",
    hintEmpty: "leave it empty to start with an empty viewer",
    continueOne: "Continue previous session ({n} video)",
    continueMany: "Continue previous session ({n} videos)",
    newSessionTitle: "Start a new session?",
    deleteOne: "Your {n} saved video and its sync offset will be deleted.",
    deleteMany: "Your {n} saved videos and their sync offsets will be deleted.",
    cancel: "Cancel",
    deleteAndOpen: "Delete and open new",
  },
  hero: {
    tiles: ["Match", "Watch-along", "Other angle", "Stats feed"],
    layout: "Layout",
  },
  nav: {
    guides: "Guides",
    openViewer: "Open viewer",
    privacy: "Privacy",
    notAffiliated:
      "Not affiliated with YouTube or Twitch. Videos play in their official embedded players.",
    languages: "Language",
  },
};
