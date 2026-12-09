import { isVideoPage } from "./config.js";

const addButton = document.getElementById("add");
const goButton = document.getElementById("go");
const countLabel = document.getElementById("count");
const statusLabel = document.getElementById("status");

function showCount({ hasViewer, count }) {
  countLabel.textContent = hasViewer ? `${count} ${count === 1 ? "video" : "videos"}` : "";
}

function describe(result) {
  if (!result || result.error) return "Couldn't reach SyncGrid. Try again.";
  if (result.status === "opening") return "Added. SyncGrid is opening in the background.";
  if (result.status === "queued") return "Added. SyncGrid will pick it up once it loads.";
  if (result.added > 0) return "Added.";
  if (result.duplicate > 0) return "Already in SyncGrid.";
  if (result.full > 0) return "SyncGrid is full. Remove a video first.";
  return "SyncGrid can't play this page.";
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const canAdd = isVideoPage(tab?.url);
addButton.disabled = !canAdd;
if (!canAdd) statusLabel.textContent = "Open a YouTube or Twitch video to add it.";
showCount(await chrome.runtime.sendMessage({ type: "state" }));

addButton.addEventListener("click", async () => {
  addButton.disabled = true;
  const result = await chrome.runtime.sendMessage({
    type: "add",
    urls: [tab.url],
    sourceTabId: tab.id,
  });
  statusLabel.textContent = describe(result);
  if (result?.count !== undefined) showCount({ hasViewer: true, count: result.count });
  addButton.disabled = false;
});

goButton.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "go" });
  window.close();
});
