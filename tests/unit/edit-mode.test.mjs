import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { templateRects, hasLayoutChanged } from "../../src/lib/layouts.ts";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { useSessionStore } = await import("../../src/store/session.ts");
const { currentShareState } = await import("../../src/lib/share-sync.ts");
hooks.deregister();

const state = useSessionStore.getState;
const rect = { x: 100, y: 100, w: 3000, h: 3000 };
let nextSource;

test.beforeEach(() => {
  state().resetSession();
  nextSource = 0;
});

function source() {
  const mediaId = String(nextSource++);
  return { provider: "youtube", kind: "vod", mediaId, offset: 0, sourceKey: `youtube:vod:${mediaId}` };
}

function add(count) {
  state().addVideos(Array.from({ length: count }, source));
}

function freezeGrid() {
  state().freezeLayout(templateRects("auto", state().layout.order, { width: 1600, height: 900, chrome: 0, gap: 0 }));
}

test("undo returns to the layout Edit started with", () => {
  add(2);
  state().setEditing(true);
  const before = state().layout;
  freezeGrid();
  state().setFreeRect(state().slots[0].id, rect);
  assert.equal(hasLayoutChanged(state().layout, state().editBaseline), true);
  state().undoEdit();
  assert.deepEqual(state().layout, before);
});

test("adding or removing a video updates the undo baseline", () => {
  add(2);
  freezeGrid();
  state().setEditing(true);
  add(1);
  assert.equal(hasLayoutChanged(state().layout, state().editBaseline), false);
  const removedId = state().slots[0].id;
  state().removeSlot(removedId);
  const afterRemoval = state().layout;
  const addedId = state().slots.at(-1).id;
  state().setFreeRect(addedId, rect);
  state().undoEdit();
  assert.equal(state().slots.length, 2);
  assert.deepEqual(state().layout.order.slice().sort(), state().slots.map((slot) => slot.id).sort());
  assert.deepEqual(state().layout, afterRemoval);
  assert.equal(state().layout.rects[removedId], undefined);
  assert.ok(state().layout.rects[addedId]);
});

test("restoring a removed video and loading a share update the undo baseline", () => {
  add(2);
  state().setEditing(true);
  state().removeSlot(state().slots[0].id);
  state().restoreRemoved();
  assert.equal(state().slots.length, 2);
  assert.deepEqual(state().editBaseline, state().layout);
  state().loadShared({ sources: [source()], masterTime: 0, playbackRate: 1, layout: null });
  assert.equal(state().isEditing, true);
  assert.deepEqual(state().editBaseline, state().layout);
  state().loadShared({ sources: [], masterTime: 0, playbackRate: 1, layout: null });
  assert.equal(state().isEditing, false);
  assert.equal(state().editBaseline, null);
});

test("Edit needs a video and ends with the last one", () => {
  state().setEditing(true);
  assert.equal(state().isEditing, false);
  add(1);
  state().setEditing(true);
  state().removeSlot(state().slots[0].id);
  assert.equal(state().isEditing, false);
  assert.equal(state().editBaseline, null);
});

test("resetSession clears Edit mode", () => {
  add(1);
  state().setEditing(true);
  state().resetSession();
  assert.equal(state().isEditing, false);
  assert.equal(state().editBaseline, null);
});

test("changing only the stacking order does not change the layout for Undo", () => {
  add(2);
  freezeGrid();
  state().setEditing(true);
  state().raiseTile(state().slots[0].id);
  assert.notDeepEqual(state().layout.order, state().editBaseline.order);
  assert.equal(hasLayoutChanged(state().layout, state().editBaseline), false);
});

test("Edit mode is excluded from storage and shared sessions", () => {
  add(1);
  const share = currentShareState();
  state().setEditing(true);
  const { partialize } = useSessionStore.persist.getOptions();
  const persisted = partialize(state());
  assert.equal("isEditing" in persisted, false);
  assert.equal("editBaseline" in persisted, false);
  assert.deepEqual(currentShareState(), share);
});
