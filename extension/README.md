# SyncGrid extension

Adds YouTube and Twitch videos to the SyncGrid viewer without leaving the page.

- **Add:** the SyncGrid button in front of the like button on YouTube video pages, the right-click menu on video links and pages, the toolbar popup, or `Alt+Shift+S`.
- **Where it goes:** the most recently used viewer tab. With none open, a viewer opens in a background tab next to the current one, so the current tab keeps focus.
- **Go:** the toast's Go button and the popup's "Go to SyncGrid" only switch to the viewer tab.
- The toolbar badge shows how many videos the viewer holds.

## How it talks to the viewer

`background.js` sends the URLs to the viewer tab's content script (`content-site.js`), which passes them to the page with `window.postMessage`. The page side is `src/lib/extension-bridge.ts`, and the message shapes are in `src/lib/extension-protocol.ts`.

A viewer that is still loading cannot answer yet. Its URLs wait in `chrome.storage.session` under its tab id, and `content-site.js` collects them once the page announces itself as ready. New tabs and loading tabs both go through this queue.

## Try it locally

1. Run `npm run dev` and open `http://localhost:3000/watch`. New tabs always open the live site, so open the local viewer first.
2. Open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick this folder.
3. Open a YouTube video and press "Add to SyncGrid".

After editing the extension, press the reload button on its card in `chrome://extensions` and reload the open tabs.

Icons are rendered from `src/app/icon.svg` with `npm run extension:icons`.
