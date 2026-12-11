# Edit 모드 1단계 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 영상 조작과 창 배치를 `Edit` 모드로 분리하고, 배치 템플릿을 없애며, 바 경계 자석과 `Undo`·`Grid`를 추가한다.

**Architecture:** 배치 계산은 `src/lib/layouts.ts`의 순수 함수로 두고 단위 테스트한다. Edit 상태와 되돌릴 기준 배치는 세션 스토어에 두되 저장하지 않는다. 컴포넌트는 `isEditing`일 때만 드래그 영역과 크기 조절 손잡이를 렌더링한다.

**Tech Stack:** Next.js 16.3.1, React 19, zustand 5, Tailwind 4, `node --test`

**Spec:** `docs/superpowers/specs/2026-12-11-edit-mode-design.md` (1단계만)

## Global Constraints

- 코드를 쓰기 전에 `AGENTS.md`에 따라 `node_modules/next/dist/docs/`의 관련 문서를 읽는다.
- 화면 문구는 영어다. 새 의존성을 추가하지 않는다.
- 플레이어 iframe의 DOM 순서를 바꾸지 않는다.
- 플레이어 위를 덮는 요소는 `opacity-0`이어야 한다(Twitch가 재생을 멈추지 않게).
- Edit 상태는 localStorage에도 공유 링크에도 저장하지 않는다.
- 자석: 기존 10px 흡착을 유지하고, 바 경계에서는 40px 더 끌면 풀린다. Alt는 자석을 모두 끈다.
- 재배치 경고 기준: 너비 3000 units(화면의 30%) 이상인 빈칸이 없을 때. 기존 타일이 그보다 작으면 기존 타일 너비를 기준으로 한다.
- 커밋은 사용자가 승인한 경우에만 한다. 아래 Commit 단계는 승인이 없으면 건너뛴다.
- `CLAUDE.md` 삭제, `.agents/`, `.claude/skills/`, `skills-lock.json`은 이 작업과 무관하므로 건드리지 않는다.

## Review Focus

- 예전에 저장한 템플릿 값(`cols-3`, `focus-left`, 문자열 `"stack-2"`): 오류 없이 `auto`로 열려야 한다(Task 1).
- Edit 중 마지막 영상을 삭제: Edit이 꺼져야 한다(Task 4).
- Edit 중 영상을 추가·삭제한 뒤 `Undo`: 삭제한 영상이 되살아나거나 새 영상의 자리가 사라지지 않아야 한다(Task 4).
- 바가 타일을 덮지 않는 환경(터치, 전체화면 상단): 바 높이가 0이면 자석선이 생기지 않아야 한다(Task 3).
- 드래그하는 도중 Esc로 Edit 종료: 포인터 캡처와 커서가 남지 않아야 한다(Task 5).

---

### Task 1: 배치 템플릿 제거

**Files:**
- Modify: `src/lib/layouts.ts`, `src/store/session.ts`, `src/lib/share-sync.ts`, `src/components/PlayerGrid.tsx`, `src/components/MasterControls.tsx`, `src/components/PlayerSlot.tsx`, `src/components/TileFrame.tsx`
- Delete: `src/components/LayoutPanel.tsx`
- Test: `tests/unit/free-layout.test.mjs`

**Interfaces:**
- Produces:
  - `type Layout = { preset: "auto" | "free"; rects: Record<string, Rect>; order: string[] }`
  - `autoRects(order: string[], stage: StageSize): Record<string, Rect>`: 너비 640 미만의 세로 화면은 1열, 그 밖에는 기존 `autoColumns`
  - 스토어 `arrangeGrid(): void`: 화면에 보이는 순서(`layoutOrder`)를 유지한 채 `preset: "auto"`로 만든다
- 제거: `PresetId`, `PresetOption`, `PRESETS`, `isPresetId`, `buildPreset`, `templateRects`, focus 계열 함수, `applyPreset`

- [ ] **Step 1: 폐기한 `Move` 버튼 코드를 되돌린다**

Run: `git diff --stat -- src/components` 로 세 파일의 변경이 `Move` 버튼 수정뿐임을 확인한 뒤
`git checkout -- src/components/PlayerGrid.tsx src/components/PlayerSlot.tsx src/components/TileFrame.tsx`
Expected: `git status`에 `src/components` 변경이 없다.

- [ ] **Step 2: 실패하는 테스트를 작성한다**

기존 `templateRects` 테스트 4개를 `autoRects`로 바꾼다. 2x2 테스트와 inset 테스트는 인자 `"auto"`만 빼고, gap 테스트는 `autoRects(["a", "b"], stage)`로 바꾼다(기댓값 동일). `stack` 테스트는 아래로 교체하고, 저장 세션 테스트를 추가한다(스토어를 불러오는 방식은 `tests/unit/twitch-playback.test.mjs`의 `registerHooks`를 따른다).

```js
test("autoRects stacks videos on a narrow portrait stage", () => {
  const rects = freezeRects(autoRects(["a", "b"], { width: 600, height: 900, chrome: 0, gap: 0 }));
  assert.deepEqual(rects.a, { x: 0, y: 1250, w: 10000, h: 3750 });
  assert.deepEqual(rects.b, { x: 0, y: 5000, w: 10000, h: 3750 });
});

test("saved template layouts open as the auto grid", () => {
  const { merge } = useSessionStore.persist.getOptions();
  const slots = [{ id: "a", mediaId: "x" }, { id: "b", mediaId: "y" }];
  for (const layout of [{ preset: "cols-3", order: ["b", "a"] }, { preset: "focus-left" }, "stack-2"]) {
    const state = merge({ slots, layout }, useSessionStore.getState());
    assert.equal(state.layout.preset, "auto");
    assert.equal(state.layout.order.length, 2);
  }
  assert.deepEqual(merge({ slots, layout: { preset: "cols-3", order: ["b", "a"] } }, useSessionStore.getState()).layout.order, ["b", "a"]);
});
```

- [ ] **Step 3: 실패를 확인한다**

Run: `npm run test:unit`
Expected: `autoRects`가 없어서 FAIL

- [ ] **Step 4: 템플릿을 제거한다**

- `hydrateLayout`: `free`와 `custom`은 지금처럼 읽고, 나머지 값은 모두 `auto`로 읽는다. 순서는 저장된 `order`, 없으면 `visualOrder(ids, rects)`다. `legacyPreset`은 지운다.
- `SharedSessionInput.layout`의 이름 있는 preset은 `{ preset: "auto" }`만 남긴다. `share-sync.ts`는 `free`와 `custom`이 아닌 값을 `auto`로 바꾼다. `share-url.ts`는 바꾸지 않는다.
- `PlayerGrid`: `narrowPortrait` 분기를 `autoRects`로 옮긴다.
- `MasterControls`: `Layout` 버튼, `LayoutPanel`, `layoutOpen` 상태를 지운다. `Show label & offset bar` 체크박스는 `MoreMenu`의 Tips 아래에 넣는다.

- [ ] **Step 5: 통과를 확인한다**

Run: `npm run test:unit; npx tsc --noEmit -p .; npm run lint`
Expected: 모두 exit 0

- [ ] **Step 6: Commit** `refactor(layout): drop layout templates, keep the auto grid`

---

### Task 2: 빈칸 우선 배치와 타일 크기 맞춤

**Files:**
- Modify: `src/lib/layouts.ts`
- Test: `tests/unit/free-layout.test.mjs`

**Interfaces:**
- 시그니처는 바꾸지 않는다: `findFreeSpot(others, hint?)`, `needsRearrange(layout, count, hint?)`
- Produces: 새 타일의 목표 너비는 `others` 너비의 중앙값(짝수 개면 작은 쪽, 최대 `FREE_SCALE`)이고, 타일이 없으면 `FREE_NEW_TILE_SIZE`다. 자리가 없으면 `FREE_NEW_TILE_STEP`씩 줄인다.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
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

test("needsRearrange accepts a gap that fits a tile as small as the others", () => {
  const rects = {};
  for (let index = 0; index < 15; index += 1) {
    rects[`t${index}`] = { x: (index % 4) * 2500, y: Math.floor(index / 4) * 2500, w: 2500, h: 2500 };
  }
  assert.equal(needsRearrange({ preset: "free", rects, order: Object.keys(rects) }, 1), false);
});
```

- [ ] **Step 2: 실패를 확인한다** — Run: `npm run test:unit`, Expected: 위 세 테스트 FAIL
- [ ] **Step 3: 구현한다.** `needsRearrange`의 기준 너비는 `Math.min(FREE_REARRANGE_MIN_WIDTH, 추가 전 목표 너비)`다.
- [ ] **Step 4: 통과를 확인한다** — Run: `npm run test:unit`, Expected: PASS. 기존 테스트 중 새 타일 크기만 달라진 기댓값은 새 규칙에 맞게 고치고, 그 밖의 실패는 구현을 고친다.
- [ ] **Step 5: Commit** `feat(layout): size new free tiles like the existing ones`

---

### Task 3: 바 경계 자석

**Files:**
- Modify: `src/lib/layouts.ts` (`applyFreeDrag`)
- Test: `tests/unit/free-layout.test.mjs`

**Interfaces:**
- Produces: `FreeDragInput.bars?: { top: number; bottom: number; release: number }`
  - `top`: 상단 바 아래 경계의 y(units). 0이면 상단 자석선이 없다.
  - `bottom`: 하단 바 위 경계의 y(units). `FREE_SCALE`이면 하단 자석선이 없다.
  - `release`: 40px에 해당하는 units
- 규칙: 타일의 위 가장자리가 `[top - release, top + snap.y]`에 있으면 `top`에 붙는다. 아래 가장자리는 `[bottom - snap.y, bottom + release]`에 있으면 `bottom`에 붙는다. 바 자석은 다른 흡착보다 우선한다. `snap`이 null이면 적용하지 않는다. 이동과 `n`·`s` 크기 조절에 모두 적용한다. 이동에서 두 선에 동시에 해당하면 위쪽이 우선한다.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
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
  assert.equal(drag({ handle: "n", dy: -700, snap: { x: 100, y: 100 }, bars: BARS }).y, 600);
  assert.equal(movedY(-700, { snap: null }), 300);
  assert.equal(movedY(-700, { bars: { top: 0, bottom: 10000, release: 400 } }), 300);
});
```

- [ ] **Step 2: 실패를 확인한다** — Run: `npm run test:unit`, Expected: FAIL
- [ ] **Step 3: 구현한다.** 흡착 결과를 계산한 뒤 바 규칙이 해당하는 가장자리는 원래 위치를 기준으로 덮어쓴다.
- [ ] **Step 4: 통과를 확인한다** — Run: `npm run test:unit`, Expected: PASS
- [ ] **Step 5: Commit** `feat(layout): make tiles stick at the bar edges`

---

### Task 4: Edit 상태와 Undo

**Files:**
- Modify: `src/store/session.ts`, `src/lib/layouts.ts`
- Test: `tests/unit/edit-mode.test.mjs` (새 파일)

**Interfaces:**
- Consumes: `Layout`, `arrangeGrid()` (Task 1)
- Produces:
  - `hasLayoutChanged(a: Layout, b: Layout): boolean`: `preset`이나 `rects`가 다르면 true다. `order`만 다르면 false다.
  - 스토어: `isEditing: boolean`, `editBaseline: Layout | null`, `setEditing(isEditing: boolean): void`, `undoEdit(): void`
- 규칙: `setEditing(true)`는 영상이 있을 때만 켜고 현재 배치를 기준으로 저장한다. `addVideos`, `removeSlot`, `restoreRemoved`, `loadShared`는 Edit 중이면 기준을 새 배치로 바꾼다. 영상이 0개가 되거나 `resetSession`이면 끈다. `partialize`에는 넣지 않는다.

- [ ] **Step 1: 실패하는 테스트를 작성한다** (`registerHooks`는 `twitch-playback.test.mjs`와 같다. 각 테스트는 `resetSession()`으로 시작하고, `add(n)`은 서로 다른 `sourceKey`의 YouTube 항목 n개를 `addVideos`에 넘긴다.)

```js
const rect = { x: 100, y: 100, w: 3000, h: 3000 };

test("undo returns to the layout Edit started with", () => {
  add(2);
  state().setEditing(true);
  const before = state().layout;
  state().freezeLayout(autoRects(before.order, { width: 1600, height: 900, chrome: 0, gap: 0 }));
  state().setFreeRect(state().slots[0].id, rect);
  assert.equal(hasLayoutChanged(state().layout, state().editBaseline), true);
  state().undoEdit();
  assert.deepEqual(state().layout, before);
});

test("adding or removing a video moves the undo baseline", () => {
  add(2);
  state().setEditing(true);
  add(1);
  assert.equal(hasLayoutChanged(state().layout, state().editBaseline), false);
  state().removeSlot(state().slots[0].id);
  state().undoEdit();
  assert.equal(state().slots.length, 2);
  assert.deepEqual(state().layout.order.slice().sort(), state().slots.map((slot) => slot.id).sort());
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

test("Edit mode is not saved", () => {
  const { partialize } = useSessionStore.persist.getOptions();
  assert.equal("isEditing" in partialize(state()), false);
});
```

- [ ] **Step 2: 실패를 확인한다** — Run: `npm run test:unit`, Expected: FAIL
- [ ] **Step 3: 구현한다**
- [ ] **Step 4: 통과를 확인한다** — Run: `npm run test:unit`, Expected: PASS
- [ ] **Step 5: Commit** `feat(session): add edit mode state with undo`

---

### Task 5: Edit 모드 화면

**Files:**
- Modify: `src/components/TileFrame.tsx`, `PlayerGrid.tsx`, `PlayerSlot.tsx`, `MasterControls.tsx`, `Viewer.tsx`

**Interfaces:**
- Consumes: Task 3의 `bars`, Task 4의 스토어
- Produces: `PlayerGrid` props `barTop: number`, `barBottom: number`(바 높이 px. 전체화면에서도 `playbackBarHeight`를 넘기고, 숨긴 상단 바는 0), `PlayerSlot` prop `isEditing: boolean`

- [ ] **Step 1: `useTileDrag`를 바꾼다.** 클릭으로 전체 재생하는 코드(`playOrPauseAll`, `clickTimer`)를 지우고 더블 프레스 최대화는 남긴다. 옵션에 `barTop`, `barBottom`, `isEditing`을 받아 `bars`를 `{ top, bottom: FREE_SCALE - …, release: 40px }`의 units로 넘긴다. `isEditing`이 false가 되면 `stopListening.current?.()`를 부른다.
- [ ] **Step 2: `DragSurface`를 타일 영상 전체를 덮는 한 장으로 바꾼다.** `absolute inset-0 z-[15] cursor-grab touch-none opacity-0`. 재생 버튼 구멍과 컨트롤 영역 상수는 지운다. `useRaiseOnPlayerFocus`는 그대로 둔다.
- [ ] **Step 3: `PlayerGrid`는 `isEditing`일 때만 `DragSurface`와 `ResizeFrame`을 렌더링한다.**
- [ ] **Step 4: `PlayerSlot`은 `isEditing`이면 `border border-rose-500/60 rounded-lg`를 표시하고 overlay 칩을 렌더링하지 않는다.** 터치 환경의 하단 라벨 바(`chrome === "bar"`)는 그대로 둔다.
- [ ] **Step 5: `MasterControls`에 버튼을 넣는다.** `Layout` 버튼이 있던 자리에 `LayoutIcon` + `Edit` 토글(`aria-pressed`)을 둔다. Edit 중에는 그 앞에 `Grid`(`arrangeGrid`)를, 배치가 바뀌었으면 `Undo`(`undoEdit`)를 둔다. `MoreMenu`의 Tips에 `Press Edit to move and resize videos.`를 넣는다.
- [ ] **Step 6: `Viewer`를 바꾼다.** 두 `useAutoHideChrome`의 `holds`에 `|| isEditing`을 더한다. 입력 중이 아닐 때 `Escape`로 Edit을 끈다.
- [ ] **Step 7: 검사한다** — Run: `npm run test:unit; npx tsc --noEmit -p .; npm run lint`, Expected: 모두 exit 0
- [ ] **Step 8: 브라우저에서 확인한다** (`http://localhost:3000`, 개발 서버가 이미 떠 있으면 그대로 사용한다)
  - Edit 꺼짐: YouTube 설정 → Quality 선택이 된다. 영상 클릭은 그 영상만 재생·정지한다.
  - Edit 켜짐: 재생 중 이동과 크기 조절, 더블클릭 최대화/복원, 바 경계 흡착과 해제, Alt, `Undo`, `Grid`
  - 입력 칸에 글자를 쓰는 중의 Esc는 Edit을 끄지 않는다. 드래그 중 Esc 뒤에 커서가 남지 않는다.
  - Twitch 영상: Edit을 켜고 꺼도 재생이 멈추지 않는다.
- [ ] **Step 9: Commit** `fix(viewer): move tile dragging into an edit mode (#70)`

---

### Task 6: 안내 문구와 마무리

**Files:**
- Modify: `src/content/guides.ts`, `guides.ko.ts`, `guides.ja.ts`, `src/i18n/dictionaries/en.ts`, `ko.ts`, `ja.ts`, `src/components/HeroPreview.tsx`

- [ ] **Step 1: 템플릿, `Layout` 메뉴, "영상을 끌어 이동"을 설명하는 문장을 고친다.** 새 설명: 영상은 균일 격자로 놓이고, `Edit`을 켜면 이동·크기 조절·더블클릭 최대화가 되며, `Grid`로 다시 정렬한다. 대상은 `grep -rniE "template|layout menu|템플릿|テンプレート|drag the picture|화면을 끌면|映像をドラッグ" src/content src/i18n`으로 찾는다. 각 언어의 문체를 유지한다.
- [ ] **Step 2: 홈 미리보기의 배치 버튼 라벨을 `Auto`에서 `Edit`으로 바꾼다.** `HeroLabels.auto`를 `edit`으로 이름을 바꾸고 세 사전의 값을 `"Edit"`으로 둔다.
- [ ] **Step 3: 전체 검사** — Run: `npm run test:unit; npx tsc --noEmit -p .; npm run lint; npm run build`, Expected: 모두 exit 0. 이어서 `npm run start:vinext` 계열 서버를 띄울 수 있으면 `npm run build:vinext` 후 `npm run test:smoke`를 실행한다(`http://localhost:3001`).
- [ ] **Step 4: Commit** `docs(content): describe edit mode instead of templates`
- [ ] **Step 5: 이슈 #70의 결과와 Todo를 갱신한다.** push, PR, 배포는 사용자에게 확인받는다. PR 본문에는 `Fixes #70`을 넣는다.
