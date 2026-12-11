# New / continue session entry, and a warning before a free layout is rearranged

Issue: #68. Approved 2026-12-11.

## Intent

- Adding a video to a saved free layout squeezes it into a leftover gap (15% of
  the stage width in the reproduced case). The viewer reads this as a bug.
- Pasting links on the landing page replaces the saved session with no warning.

## Non-goals

Share links, the header's "Open viewer" link and direct `/watch` visits keep
today's behaviour. No change to how drag and resize work.

## Approaches

1. Only split the landing page into new / continue. Simple, but adding a video
   during a session still produces a tiny tile.
2. Split the landing page, and open a normal-sized overlapping tile when there
   is no room. Keeps the free layout, but Twitch stops under an overlapping tile.
3. Split the landing page, and switch back to Auto after a warning when there is
   no room. **Chosen.**

## Design

### Landing page

- The `Open viewer` button always starts a new session (pasted links, or empty).
- When a saved session has videos, a text link "Continue previous session
  (N videos)" sits next to the button and opens `/watch` as it is.
- Pressing the button with a saved session first asks: the N saved videos will be
  deleted — `Cancel` / `Delete and open new`. No "don't show again", because the
  list and sync offsets cannot be recovered.
- A new empty session removes the saved videos and layout; the tile info
  preference stays.
- All new text is localised (en, ko, ja).

### Adding a video in the viewer

- The check runs only for a free layout, for the videos that would really be
  added (duplicates and over-limit ones excluded). It needs a rearrange when any
  of them has no empty spot at least 3000 of `FREE_SCALE` wide.
- When needed, ask: `Cancel` / `Add`, with a "Don't show again" checkbox.
  `Add` switches to Auto and adds. `Cancel` adds nothing and keeps the input.
- "Don't show again" is stored in this browser only when confirmed with `Add`;
  afterwards the switch happens without asking.
- Videos added by the browser extension never open a dialog (the viewer tab is
  usually in the background). They follow a stored "don't show again", and
  otherwise behave as today.
- Viewer text stays English, like the rest of the viewer.

## Known limit

A dialog drawn over a Twitch player can stop it. The viewer's existing restart on
play covers this; check it in the browser.
