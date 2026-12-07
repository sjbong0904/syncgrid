/**
 * Long-form guides. Kept as plain data so pages stay static and the text can
 * be edited without touching layout code.
 */

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "tip"; text: string };

export const GUIDE_SLUGS = [
  "watch-multiple-youtube-videos-at-once",
  "sync-twitch-vods-side-by-side",
  "compare-videos-side-by-side",
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

export type Guide = {
  slug: GuideSlug;
  title: string;
  description: string;
  /** ISO date the guide was last reviewed. */
  updated: string;
  readMinutes: number;
  blocks: GuideBlock[];
};

export type GuideText = Pick<Guide, "title" | "description" | "blocks">;

export const GUIDES: Guide[] = [
  {
    slug: "watch-multiple-youtube-videos-at-once",
    title: "How to watch multiple YouTube videos at the same time",
    description:
      "Play two or more YouTube videos side by side, line them up to the same moment, and control them with a single timeline.",
    updated: "2026-11-28",
    readMinutes: 4,
    blocks: [
      {
        type: "p",
        text: "YouTube only plays one video per tab. Opening several tabs works for a quick look, but the moment you want them to start together, pause together or jump to the same scene, juggling tabs falls apart. A multi-video player puts every video on one screen and drives them from one set of controls.",
      },
      { type: "h2", text: "What you need" },
      {
        type: "ul",
        items: [
          "The links of the videos you want to watch (up to 12).",
          "A desktop or laptop browser. Phones can play several videos, but most mobile browsers limit how many can play at once.",
          "Videos that allow embedding. Most do; a few uploaders turn it off.",
        ],
      },
      { type: "h2", text: "Step by step" },
      {
        type: "ol",
        items: [
          "Copy the link of each video from the address bar or the Share button on YouTube.",
          "Open SyncGrid and paste all the links into the box, one per line. Press Enter.",
          "Every video loads into its own tile. Choose a layout from the Layout menu: 2 columns, a single row, or one large video with the others beside it.",
          "Press Play all (or the Space key). All videos start together.",
        ],
      },
      {
        type: "tip",
        text: "If a link already contains a timestamp such as ?t=90 or &t=1m30s, that video starts from there. This is the quickest way to line videos up before you even open the viewer.",
      },
      { type: "h2", text: "Lining videos up to the same moment" },
      {
        type: "p",
        text: "Videos of the same event rarely start at the same second. SyncGrid gives every video an offset: how far ahead or behind it is compared with a shared master timeline. You can set it two ways.",
      },
      {
        type: "ul",
        items: [
          "Seek inside a video's own player to the moment that matches the others. SyncGrid notices the jump and saves it as that video's offset.",
          "Use the small buttons under each tile to nudge it by 0.1, 1 or 5 seconds when you need fine control.",
        ],
      },
      {
        type: "p",
        text: "Once the offsets are right, the master timeline at the bottom moves every video together. Drag it, or use the ← and → keys to jump 5 seconds. While playing, small drift between videos is corrected automatically.",
      },
      { type: "h2", text: "Sound" },
      {
        type: "p",
        text: "Browsers only allow automatic playback when videos start muted, so videos load without sound. Unmute and set the volume in each video's own player. Usually you want one main audio track and the rest quiet.",
      },
      { type: "h2", text: "Saving and sharing" },
      {
        type: "p",
        text: "Your session is saved in the browser, so the videos, offsets and layout are still there next time. The address bar also always contains the whole setup. Copy the URL and anyone who opens it gets the same videos, already lined up, in the same layout.",
      },
    ],
  },
  {
    slug: "sync-twitch-vods-side-by-side",
    title: "How to sync Twitch VODs side by side",
    description:
      "Watch several Twitch past broadcasts, or Twitch and YouTube together, aligned to the same moment of a shared event.",
    updated: "2026-11-28",
    readMinutes: 4,
    blocks: [
      {
        type: "p",
        text: "When several streamers broadcast the same event, such as a co-stream, a tournament or a community game night, each VOD starts at a different time. Watching them together means finding the same moment in each one. Once you mark it, SyncGrid keeps them in step.",
      },
      { type: "h2", text: "Supported Twitch links" },
      {
        type: "ul",
        items: [
          "Past broadcasts and highlights: twitch.tv/videos/123456789",
          "Videos under a channel path: twitch.tv/channel/videos/123456789",
          "Live channels: twitch.tv/channelname",
        ],
      },
      {
        type: "p",
        text: "VODs can be seeked and synced. Live channels can't be seeked, so they play and pause with everything else but aren't time-aligned.",
      },
      { type: "h2", text: "Find a shared reference moment" },
      {
        type: "p",
        text: "Pick something that happens at an exact instant on every stream: a countdown hitting zero, a round starting, a sound everyone reacts to. The sharper the moment, the tighter the sync.",
      },
      {
        type: "ol",
        items: [
          "Paste all the VOD links into SyncGrid and press Enter.",
          "In the first tile, seek to the reference moment using its own player.",
          "Do the same in every other tile. Each seek is saved as that video's offset.",
          "Press Play all and watch one of them closely. If one is a beat early or late, use its −0.1 / +0.1 buttons until they match.",
        ],
      },
      {
        type: "tip",
        text: "Pausing one video during Play all stops the master timeline at that moment, while the other videos keep playing. Their offsets grow until you pause them, so you can line them up against the paused one. Play the paused video again (or press Play all) and everything resumes with those offsets.",
      },
      {
        type: "tip",
        text: "Twitch links with ?t=1h2m3s keep their timestamp. If the people sharing VODs with you include the timestamp of the reference moment, the videos arrive almost lined up.",
      },
      { type: "h2", text: "Mixing Twitch and YouTube" },
      {
        type: "p",
        text: "Many streamers upload their broadcasts to YouTube as well. You can put Twitch VODs and YouTube videos in the same grid. They share the same master timeline, and offsets work the same way.",
      },
      { type: "h2", text: "Known limits" },
      {
        type: "ul",
        items: [
          "The Twitch embedded player doesn't support playback speed changes, so speed settings only affect YouTube videos.",
          "Subscriber-only VODs require being signed in to Twitch in the same browser, and some may not play in embeds at all.",
          "Twitch deletes VODs after a while unless they are saved as highlights, so old shared links can stop working.",
        ],
      },
    ],
  },
  {
    slug: "compare-videos-side-by-side",
    title: "Compare videos side by side: layouts and tips",
    description:
      "Setups for comparing performances, reactions, tutorials and multi-camera recordings in one synced view.",
    updated: "2026-11-28",
    readMinutes: 3,
    blocks: [
      {
        type: "p",
        text: "Side-by-side viewing makes differences easy to spot: how two musicians phrase the same passage, how a reaction lines up with the original, or how two cameras caught the same moment. Choose a layout that fits what you're comparing.",
      },
      { type: "h2", text: "Pick a layout" },
      {
        type: "ul",
        items: [
          "2 columns: the default for comparing two videos. Both get the same size.",
          "Focus left / right / top: one large main video plus smaller ones. Good for an original with several reactions, or a main broadcast with extra cameras.",
          "Single row: many videos in a strip. Works best on wide or ultrawide screens.",
          "Anything else: every video works like a window. Drag the picture to move it and drag its edges or corners to resize it; videos can overlap. The title row at the top, the play button in the middle and the control bar at the bottom still belong to the player. Click a video to play or pause them all, and double-click it to fill the screen and again to restore. Hold Shift while resizing to keep 16:9. Pick a template to line everything up again.",
        ],
      },
      {
        type: "tip",
        text: "Templates size every video at 16:9, so there are no black bars around them. Turn off the label & offset bar when you just want to watch, or press F for fullscreen, which hides everything but the videos.",
      },
      { type: "h2", text: "Ideas" },
      {
        type: "ul",
        items: [
          "Covers and performances: line up the first note and compare tempo, phrasing and arrangement.",
          "Reactions: put the original large and reactions beside it so the original drives the timing.",
          "Tutorials: follow two instructors doing the same technique.",
          "Multi-camera recordings: the same talk, concert or match from different angles.",
          "Before and after: an original edit next to a remaster or re-upload.",
        ],
      },
      { type: "h2", text: "Share the comparison" },
      {
        type: "p",
        text: "The page address stores the whole setup: the videos, their offsets, the layout and the current time. Copy it into a chat or a post and the link preview shows thumbnails of every video. Whoever opens it lands on exactly the comparison you built.",
      },
    ],
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}
