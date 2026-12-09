# SyncGrid extension

Adds YouTube and Twitch videos to the SyncGrid viewer without leaving the page.

- **Add:** the SyncGrid button in front of the like button on YouTube video pages, the right-click menu on video links and pages, the toolbar popup, or `Alt+Shift+S`.
- **Where it goes:** the most recently used viewer tab. With none open, a viewer opens in a background tab next to the current one, so the current tab keeps focus.
- **Result:** a toast at the bottom left of the YouTube or Twitch tab says whether the video was added, was already there, or could not be played (`content-toast.js`). Tabs opened before the extension was installed or updated get the toast script when they first need it.
- **Go:** the toast's Go button and the popup's "Go to SyncGrid" only switch to the viewer tab.
- The toolbar badge and the popup show how many videos the most recently used viewer tab holds. Each viewer tab's count is kept separately, so closing or switching tabs updates the badge.
- **List:** the popup lists the viewer's videos in grid order with a thumbnail, title and channel. Click a row to open the video on YouTube or Twitch; its × button removes it from the viewer.

## How it talks to the viewer

`background.js` sends the URLs to the viewer tab's content script (`content-site.js`), which passes them to the page with `window.postMessage`. The page side is `src/lib/extension-bridge.ts`, and the message shapes are in `src/lib/extension-protocol.ts`.

The page reports its tiles (id, provider, kind, media id, sourceKey) with every count. `background.js` keeps them per tab in `chrome.storage.session`, and the popup redraws when they change. Titles and channels come from `metadata.js`: YouTube's oEmbed endpoint and the Open Graph tags in Twitch's video and channel pages, both public and keyless, so the extension needs host access to `www.youtube.com` and `www.twitch.tv`. Found details are cached in `chrome.storage.local`. When a Twitch video has none (deleted or subscriber-only), the popup uses the title of the tab it was added from, if any.

A viewer that is still loading cannot answer yet. Its URLs wait in `chrome.storage.session` under its tab id, and `content-site.js` collects them once the page announces itself as ready. New tabs and loading tabs both go through this queue.

Viewer tabs that were open when the extension updated or reloaded lose their content script. `background.js` injects `content-site.js` into them again on install and update, and again whenever a loaded viewer tab does not answer, so their queue is collected without a reload.

## Try it locally

1. Run `npm run dev` and open `http://localhost:3000/watch`. New tabs always open the live site, so open the local viewer first.
2. Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick this folder.
3. Open a YouTube video and press "Add to SyncGrid".

After editing the extension, press the reload button on its card in `chrome://extensions`. Open viewer tabs reconnect on their own; reload YouTube tabs to get the new button script.

Icons are rendered from `src/app/icon.svg` with `npm run extension:icons`.
