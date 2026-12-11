import { test } from "node:test";
import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import {
  FREE_MIN_SIZE,
  FREE_SCALE,
  applyFreeDrag,
  bringToFront,
  findFreeSpot,
  freezeRects,
  layoutOrder,
  legacyGridToFree,
  needsRearrange,
  reconcileLayout,
  templateRects,
} from "../../src/lib/layouts.ts";
import { buildShareSearch, decodeShareParams } from "../../src/lib/share-url.ts";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(`../../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
});
const { useSessionStore } = await import("../../src/store/session.ts");
hooks.deregister();

const STAGE_16_9 = { width: 1600, height: 900, chrome: 0, gap: 0 };

function drag(overrides) {
  return applyFreeDrag({
    handle: "move",
    origin: { x: 1000, y: 1000, w: 4000, h: 4000 },
    dx: 0,
    dy: 0,
    others: [],
    snap: null,
    lockAspect: false,
    stageAspect: 16 / 9,
    chrome: 0,
    ...overrides,
  });
}

test("templateRects fills a 16:9 stage with a 2x2 auto grid", () => {
  const rects = freezeRects(templateRects("auto", ["a", "b", "c", "d"], STAGE_16_9));
  assert.deepEqual(rects.a, { x: 0, y: 0, w: 5000, h: 5000 });
  assert.deepEqual(rects.d, { x: 5000, y: 5000, w: 5000, h: 5000 });
});

test("templateRects keeps 16:9 videos centred on a wider stage", () => {
  const rects = freezeRects(
    templateRects("stack", ["a", "b"], { width: 3200, height: 900, chrome: 0, gap: 0 }),
  );
  // Two stacked 16:9 cells are 800px wide on a 900px-tall stage: a quarter of 3200.
  assert.deepEqual(rects.a, { x: 3750, y: 0, w: 2500, h: 5000 });
  assert.deepEqual(rects.b, { x: 3750, y: 5000, w: 2500, h: 5000 });
});

test("templateRects leaves room for gaps and the info bar", () => {
  const rects = templateRects("cols-2", ["a", "b"], {
    width: 1606,
    height: 1000,
    chrome: 34,
    gap: 6,
  });
  const gapUnits = (6 / 1606) * FREE_SCALE;
  assert.ok(Math.abs(rects.b.x - (rects.a.x + rects.a.w) - gapUnits) < 1e-9);
  // 800px wide cells: a 450px video plus the 34px bar.
  assert.ok(Math.abs(rects.a.h - (484 / 1000) * FREE_SCALE) < 1e-9);
});

test("templateRects reserves space for both bars in full-stage coordinates", () => {
  const rects = templateRects("auto", ["a", "b", "c", "d"], {
    ...STAGE_16_9,
    height: 1000,
    insetTop: 100,
    insetBottom: 180,
  });
  const frozen = freezeRects(rects);
  assert.deepEqual(frozen.a, { x: 1000, y: 1000, w: 4000, h: 3600 });
  assert.deepEqual(frozen.d, { x: 5000, y: 4600, w: 4000, h: 3600 });
  assert.deepEqual(frozen, rects);
});

test("saved templates are restored, including old ids", () => {
  const { merge } = useSessionStore.persist.getOptions();
  const slots = [{ id: "a", mediaId: "x" }, { id: "b", mediaId: "y" }];
  const preset = (layout) => merge({ slots, layout }, useSessionStore.getState()).layout.preset;
  assert.equal(preset({ preset: "cols-3", order: ["b", "a"] }), "cols-3");
  assert.equal(preset({ preset: "focus-left" }), "focus-left");
  assert.equal(preset("stack-2"), "cols-2");
});

test("reconcileLayout keeps overlapping free rects and places new tiles", () => {
  const layout = {
    preset: "free",
    rects: {
      a: { x: 0, y: 0, w: 6000, h: 6000 },
      b: { x: 1000, y: 1000, w: 6000, h: 6000 },
      gone: { x: 0, y: 0, w: 100, h: 100 },
    },
    order: ["b", "gone", "a"],
  };
  const next = reconcileLayout(layout, ["a", "b", "c"]);
  assert.deepEqual(next.rects.a, layout.rects.a);
  assert.deepEqual(next.rects.b, layout.rects.b);
  assert.ok(next.rects.c.w > 0 && next.rects.c.x + next.rects.c.w <= FREE_SCALE);
  assert.equal(next.rects.gone, undefined);
  assert.deepEqual(next.order, ["b", "a", "c"]);
});

test("reconcileLayout replaces free rects that leave the stage", () => {
  const layout = { preset: "free", rects: { a: { x: 9000, y: 0, w: 4000, h: 4000 } }, order: [] };
  const rect = reconcileLayout(layout, ["a"]).rects.a;
  assert.ok(rect.x + rect.w <= FREE_SCALE);
});

test("reconcileLayout puts a new tile beside an existing tile", () => {
  const layout = {
    preset: "free",
    rects: { a: { x: 0, y: 0, w: 5000, h: 5000 } },
    order: ["a"],
  };
  const { rects } = reconcileLayout(layout, ["b", "a"]);
  assert.deepEqual(rects.b, { x: 5000, y: 0, w: 5000, h: 5000 });
  assert.deepEqual(rects.a, layout.rects.a);
});

test("reconcileLayout accounts for the stage aspect, info bar, and both insets", () => {
  const { rects } = reconcileLayout(
    { preset: "free", rects: {}, order: [] },
    ["a"],
    { aspect: 32 / 9, chrome: 250, insetTop: 1000.5, insetBottom: 2000.5 },
  );
  assert.deepEqual(rects.a, { x: 0, y: 1001, w: 3000, h: 6250 });
});

test("findFreeSpot shrinks the tile when the target width does not fit", () => {
  const rect = findFreeSpot([{ x: 0, y: 0, w: 6500, h: FREE_SCALE }]);
  assert.deepEqual(rect, { x: 6500, y: 0, w: 3500, h: 3500 });
});

test("findFreeSpot matches the size of the tiles already there", () => {
  assert.deepEqual(findFreeSpot([{ x: 0, y: 0, w: 5000, h: 5000 }]), { x: 5000, y: 0, w: 5000, h: 5000 });
});

test("findFreeSpot uses the median width, not the largest tile", () => {
  const others = [
    { x: 0, y: 0, w: 2000, h: 2000 },
    { x: 2000, y: 0, w: 2000, h: 2000 },
    { x: 0, y: 4000, w: 6000, h: 6000 },
  ];
  assert.equal(findFreeSpot(others).w, 2000);
});

test("findFreeSpot uses the smaller middle width for an even number of tiles", () => {
  const others = [
    { x: 0, y: 0, w: 2000, h: 2000 },
    { x: 0, y: 2000, w: 5000, h: 5000 },
  ];
  assert.equal(findFreeSpot(others).w, 2000);
});

test("needsRearrange accepts a gap that fits a tile as small as the others", () => {
  const rects = {};
  for (let index = 0; index < 15; index += 1) {
    rects[`t${index}`] = { x: (index % 4) * 2500, y: Math.floor(index / 4) * 2500, w: 2500, h: 2500 };
  }
  assert.equal(needsRearrange({ preset: "free", rects, order: Object.keys(rects) }, 1), false);
});

test("needsRearrange accepts a 30% gap between width steps", () => {
  const rects = {
    a: { x: 0, y: 0, w: 6800, h: FREE_SCALE },
    b: { x: 6800, y: 0, w: 200, h: FREE_SCALE },
    c: { x: 0, y: 0, w: 6800, h: FREE_SCALE },
  };
  assert.equal(needsRearrange({ preset: "free", rects, order: Object.keys(rects) }, 1), false);
});

test("needsRearrange only checks additions to a free layout", () => {
  const rects = { a: { x: 0, y: 0, w: FREE_SCALE, h: FREE_SCALE } };
  assert.equal(needsRearrange({ preset: "auto", rects, order: ["a"] }, 1), false);
  assert.equal(needsRearrange({ preset: "free", rects, order: ["a"] }, 0), false);
  assert.equal(needsRearrange({ preset: "free", rects, order: ["a"] }, 1), true);
});

test("needsRearrange rejects a 15% gap and accepts a 30% gap", () => {
  const layout = { preset: "free", rects: { a: { x: 0, y: 0, w: 8500, h: FREE_SCALE } }, order: ["a"] };
  assert.equal(needsRearrange(layout, 1), true);
  layout.rects.a.w = 7000;
  assert.equal(needsRearrange(layout, 1), false);
});

test("needsRearrange reserves space for each accepted video without changing the layout", () => {
  const rect = { x: 0, y: 0, w: 7000, h: FREE_SCALE };
  const layout = { preset: "free", rects: { a: rect }, order: ["a"] };
  assert.equal(needsRearrange(layout, 3), false);
  assert.equal(needsRearrange(layout, 4), true);
  assert.deepEqual(layout.rects, { a: rect });
});

test("needsRearrange uses the same aspect, info bar, and insets as placement", () => {
  const layout = { preset: "free", rects: {}, order: [] };
  const hint = { aspect: 32 / 9, chrome: 250, insetTop: 1500, insetBottom: 2250 };
  assert.equal(needsRearrange(layout, 1, hint), false);
  assert.equal(needsRearrange(layout, 1, { ...hint, insetBottom: 2251 }), true);
});

test("reconcileLayout falls back to cascading when the stage is full", () => {
  const fullStage = { x: 0, y: 0, w: FREE_SCALE, h: FREE_SCALE };
  assert.equal(findFreeSpot([fullStage]), null);
  const { rects } = reconcileLayout(
    { preset: "free", rects: { a: fullStage }, order: ["a"] },
    ["a", "b"],
  );
  assert.deepEqual(rects.b, { x: 800, y: 800, w: 4000, h: 4000 });
});

test("reconcileLayout places multiple new tiles without overlap", () => {
  const { rects } = reconcileLayout({ preset: "free", rects: {}, order: [] }, ["a", "b", "c", "d"]);
  assert.deepEqual(rects, {
    a: { x: 0, y: 0, w: 4000, h: 4000 },
    b: { x: 4000, y: 0, w: 4000, h: 4000 },
    c: { x: 0, y: 4000, w: 4000, h: 4000 },
    d: { x: 4000, y: 4000, w: 4000, h: 4000 },
  });
});

test("auto layouts keep no rects and list every id once", () => {
  const next = reconcileLayout({ preset: "auto", rects: {}, order: ["b", "x", "b"] }, ["a", "b"]);
  assert.deepEqual(next, { preset: "auto", rects: {}, order: ["b", "a"] });
});

test("layoutOrder follows the auto grid order or the free positions", () => {
  assert.deepEqual(layoutOrder({ preset: "auto", rects: {}, order: ["b", "a"] }, ["a", "b"]), [
    "b",
    "a",
  ]);
  const free = {
    preset: "free",
    rects: { a: { x: 5000, y: 0, w: 10, h: 10 }, b: { x: 0, y: 0, w: 10, h: 10 } },
    order: ["a", "b"],
  };
  assert.deepEqual(layoutOrder(free, ["a", "b"]), ["b", "a"]);
});

test("legacyGridToFree turns an old custom grid into the same picture", () => {
  const layout = legacyGridToFree(
    { cols: 2, rows: 2, rects: { a: { x: 0, y: 0, w: 2, h: 1 }, b: { x: 1, y: 1, w: 1, h: 1 } } },
    ["a", "b"],
  );
  assert.equal(layout.preset, "free");
  assert.deepEqual(layout.rects.a, { x: 0, y: 0, w: 10000, h: 5000 });
  assert.deepEqual(layout.rects.b, { x: 5000, y: 5000, w: 5000, h: 5000 });
});

test("bringToFront moves a free tile to the end of the order", () => {
  const layout = { preset: "free", rects: {}, order: ["a", "b", "c"] };
  assert.deepEqual(bringToFront(layout, "a").order, ["b", "c", "a"]);
  assert.equal(bringToFront(layout, "c"), layout);
  const auto = { preset: "auto", rects: {}, order: ["a", "b"] };
  assert.equal(bringToFront(auto, "a"), auto);
});

test("applyFreeDrag moves within the stage", () => {
  assert.deepEqual(drag({ dx: 500, dy: -200 }), { x: 1500, y: 800, w: 4000, h: 4000 });
  assert.deepEqual(drag({ dx: 50000, dy: -50000 }), { x: 6000, y: 0, w: 4000, h: 4000 });
});

test("applyFreeDrag snaps a moved edge to another tile", () => {
  const rect = drag({
    dx: 950,
    others: [{ x: 6000, y: 0, w: 1000, h: 1000 }],
    snap: { x: 100, y: 100 },
  });
  // The right edge (5950) snaps to the other tile's left edge (6000).
  assert.equal(rect.x, 2000);
});

const BARS = { top: 600, bottom: 9400, release: 400 };
const movedY = (dy, extra) => drag({ dy, snap: { x: 100, y: 100 }, bars: BARS, ...extra }).y;

test("a tile sticks under the top bar until pulled further", () => {
  assert.equal(movedY(-450), 600);
  assert.equal(movedY(-700), 600);
  assert.equal(movedY(-850), 150);
  assert.equal(movedY(-950), 0);
  assert.equal(movedY(-250), 750);
});

test("a tile sticks above the bottom bar until pulled further", () => {
  assert.equal(movedY(4700), 5400);
  assert.equal(movedY(4850), 5850);
  assert.equal(movedY(5000), 6000);
});

test("bar lines apply to resizing, and not without snapping or bars", () => {
  const snap = { x: 100, y: 100 };
  assert.equal(drag({ handle: "n", dy: -700, snap, bars: BARS }).y, 600);
  assert.equal(drag({ handle: "s", dy: 4700, snap, bars: BARS }).h, 8400);
  assert.equal(movedY(-700, { snap: null }), 300);
  assert.equal(movedY(-700, { bars: { top: 0, bottom: 10000, release: 400 } }), 300);
});

test("a bar releases after the pointer moves past it even if the tile hits the stage edge", () => {
  const bars = { top: 200, bottom: 9800, release: 400 };
  assert.equal(movedY(-1100, { bars }), 200);
  assert.equal(movedY(-1250, { bars }), 0);
  assert.equal(movedY(5100, { bars }), 5800);
  assert.equal(movedY(5250, { bars }), 6000);
});

test("the top bar wins over other snap lines when moving", () => {
  assert.equal(movedY(-450, {
    origin: { x: 1000, y: 1000, w: 4000, h: 8900 },
    others: [{ x: 0, y: 550, w: 1000, h: 1000 }],
  }), 600);
});

test("a corner resize can keep both its locked aspect ratio and its bar snap", () => {
  const rect = drag({ handle: "se", dx: 2000, dy: 4350, snap: { x: 100, y: 100 }, bars: BARS, lockAspect: true });
  assert.deepEqual(rect, { x: 1000, y: 1000, w: 8400, h: 8400 });
});

test("applyFreeDrag resizes from any edge and keeps a minimum size", () => {
  assert.deepEqual(drag({ handle: "se", dx: 1000, dy: 500 }), { x: 1000, y: 1000, w: 5000, h: 4500 });
  assert.deepEqual(drag({ handle: "nw", dx: -500, dy: -500 }), { x: 500, y: 500, w: 4500, h: 4500 });
  assert.deepEqual(drag({ handle: "w", dx: 10000 }), {
    x: 5000 - FREE_MIN_SIZE,
    y: 1000,
    w: FREE_MIN_SIZE,
    h: 4000,
  });
});

test("applyFreeDrag keeps 16:9 when the aspect is locked", () => {
  assert.deepEqual(drag({ handle: "e", dx: 1000, lockAspect: true }), {
    x: 1000,
    y: 1000,
    w: 5000,
    h: 5000,
  });
  assert.deepEqual(drag({ handle: "s", dy: 1000, lockAspect: true, chrome: 200 }), {
    x: 1000,
    y: 1000,
    w: 4800,
    h: 5000,
  });
  // On a stage twice as wide as 16:9, a 16:9 tile is twice as tall in units.
  assert.deepEqual(drag({ handle: "e", dx: -1000, lockAspect: true, stageAspect: 32 / 9 }), {
    x: 1000,
    y: 1000,
    w: 3000,
    h: 6000,
  });
  // Growing past the stage shrinks both sides together.
  const big = drag({ handle: "se", dx: 20000, lockAspect: true });
  assert.equal(big.w, big.h);
  assert.ok(big.y + big.h <= FREE_SCALE);
});

test("free layouts round-trip through the share URL", () => {
  const state = {
    sources: [
      { provider: "youtube", kind: "vod", mediaId: "dQw4w9WgXcQ", offset: 0, label: "" },
      { provider: "twitch", kind: "live", mediaId: "nasa", offset: 0, label: "" },
    ],
    masterTime: 0,
    playbackRate: 1,
    layout: {
      preset: "free",
      cols: FREE_SCALE,
      rows: FREE_SCALE,
      rects: [
        { x: 0, y: 0, w: 10000, h: 10000, z: 0 },
        { x: 6500, y: 6500, w: 3000, h: 3000, z: 1 },
      ],
    },
  };
  const search = buildShareSearch(state);
  assert.match(search, /l=f_0\.0\.10000\.10000\.0_6500\.6500\.3000\.3000\.1/);
  const decoded = decodeShareParams(new URLSearchParams(search));
  assert.deepEqual(decoded.layout, state.layout);
});

test("invalid free rects in a share URL are dropped", () => {
  const decoded = decodeShareParams(
    new URLSearchParams("?v=yt~dQw4w9WgXcQ&v=tl~nasa&l=f_9000.0.4000.4000.0_1.2.3"),
  );
  assert.deepEqual(decoded.layout.rects, [null, null]);
});
