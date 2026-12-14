# 1.3.0 — release notes

Draft for App Store Connect "What's New". Pick one and edit.

---

## Short (recommended)

```
A new Meditation tab.

Sit in silence, with the ocean, or with Vagus — a slow, even breath to settle
you: inhale on one click, exhale on the next, six seconds each, over the
ocean. Gaze at a gently flickering candle or a lotus that opens and closes
with the breath. Bells mark the start and the end; add a soft cue at the
halfway point or every quarter if you like.

Pranayama now remembers your session length for each breath practice.
```

---

## Medium

```
A new Meditation tab replaces HIIT.

• Four ways to sit: Silent, Ocean, and Vagus — a 6-second inhale and
  6-second exhale, paced by a soft click over the ocean.
• Something to rest your eyes on: a watercolour candle with a gentle
  flicker, or a lotus that opens and closes over six seconds. The candle
  takes on the colour theme you've chosen.
• Bells at the start and the end, a "Begin in" count-in, and an optional
  mid-session cue at the half or every quarter.
• The countdown is a tap away: set any length, or pick 5, 10, 15, 20 or 30
  minutes.

Pranayama: each breath practice now keeps its own session length, so 10
rounds of Nadi Shodhana and 5 of Box stay as you left them.
```

---

## Release-day record (fill in at submission)

- Branch: `build-v1.3.0-ios-submit` (from `main` = `dev-meditation` + `dev-breath-length-per-pattern`).
- Canonical walk, 2026-12-14:
  - #1 start/end chimes: the meditation tab follows the Pranayama pattern (start bell at
    count-in 0, end bell at finish); breath tab untouched apart from length storage. Tests green.
  - #2, #3, #5, #7, #8: unaffected by this release; tests green.
  - #4 uniform grid: breath scheduling untouched. Jarvis has used Vagus and Pranayama on the
    phone through user testing. A deliberate grid listen is still the release-day check.
  - #6 tab-switch confirm: the meditation tab reports its running state (`TimerKey` renamed
    `hitt` → `meditation`); contract and smoke tests green.
- Not in this release: Om Namah Shivaya (shown greyed out, "available: false"); saving
  meditation settings between launches; My Sadhana (next, on its own branch).
