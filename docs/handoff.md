# Handoff: where we left off

The "mark it" file. **Read this first** at the start of a session; **rewrite it** at the end of
one (see the ritual in `CLAUDE.md`). It holds what is perishable: branch state, what is on the
phone, open threads. Lasting knowledge goes in the other docs; ideas go in [ideas/](ideas/).

Last updated: 2026-12-18.

## On Jarvis's phone

The build from `dev-history-clear` (918c2ab), installed 2026-12-18: background pauses the
session log, swipe-to-delete history rows, and the dev Clear history button (DEV_TOOLS on).
Jarvis will clear history, practise as normal for a few days and check the charts.

## Branch stack

Nothing is merged to `main` since v1.3.0 (`main` = 62dcc0d, 2026-12-14). Each branch stacks on
the one above it, one concern per branch, no PRs.

Pushed to `origin` (github.com/fosdick/timer-app):

| Branch | What it holds |
|---|---|
| `dev-sadhana` | The Sadhana tab |
| `dev-practice-log` | Practice log and history, Sadhana sphere, Save to Sadhana |
| `dev-breath-sound` | Ocean breath in Yoga, Hatha/Vinyasa paces, canon 14–15 |
| `dev-japa` | Japa on Meditation (two mantras, in Jarvis's voice) |
| `dev-history-summary` | Practice summary bars in User Preferences |
| `dev-ujjayi` | Ujjayi pattern in Pranayama (5 in, 5 out, Ocean) |
| `dev-pronoun-wrap` | "they" no longer splits across lines |

**Not pushed** (local only, at risk until pushed):

| Branch | What it holds |
|---|---|
| `dev-timer-digits` | Equal-width countdown digits, all tabs |
| `dev-breath-menu` | Pranayama menu hides during a session; Ujjayi disables Ambience |
| `dev-breath-natural` | "Natural" breath style, a plain countdown |
| `dev-japa-repeat` | 1–9 malas, bell and 3 s between malas |
| `dev-promo-banner` | "Practice without ads" banner; Japa "×N" suffix |
| `dev-practice-goals` | Goals (min/day, days/wk) above Practice history |
| `dev-goals-sphere` | Goals circle on Sadhana, centred dialog |
| `dev-goals-reward` | Rolling 7-day goals, rings, lotus bloom on next open |
| `dev-goals-colors` | Fixed discipline colours; promo 10 s, once per tab per open |
| `dev-yoga-stop-quiet` | Yoga Stop is silent (canon 14 amended) |
| `dev-meditation-resume` | Meditation Stop pauses, Start resumes |
| `dev-brain` | This handoff, `ideas/`, the session ritual |
| `dev-session-background` | Putting the app away pauses the session log |
| `dev-history-delete` | Swipe a Practice history row left to delete it |
| `dev-history-clear` | DEV ONLY: Clear history in the Goals dialog, Undo toast; `DEV_TOOLS` must be off for release |

Side branches: `dev-screenshots` (pushed) and `dev-screenshot-test` (local, off
`dev-goals-reward`): the App Store screenshot pipeline, one Meditation shot proven 2026-12-17.

## Open threads

- **Feature dives from Jarvis's testing on the morning of 2026-12-18**: to capture in
  [ideas/](ideas/), in Jarvis's words first.
- Push the unpushed stack (Jarvis's call).
- The next release: what merges to `main`, release notes, App Store screenshots (full tour
  not yet run).
- Canon nominees from the goals and resume work, not yet put to Jarvis.
- Japa resume (the cut-off chant replays whole) is unit-tested but not yet heard on the phone.
- **Goals dive (2026-12-18), still brainstorming:** split into today's ring plus 7-day beads
  ("I compressed that idea into one"). Clear history and swipe-to-delete are built; Jarvis will
  test for a few days, then the dev clear comes out and we decide what the live app needs.
  Still open: session detail with how it ended; should testing blips count as a day?
- Record when and how a session ended (Stop, background, idle, app killed). The log has no end
  time, so the 12-18 over-count had to be inferred.

## Decisions worth remembering (recent)

- Goals are a rolling last 7 days, never a calendar week. A goal is met by EITHER practising on
  N days OR total time ≥ minutes × days. The reward shows on the next app open, never at
  practice end: "i don't want to interupt the practice with gamification".
- Stop pauses on Pranayama and Meditation; the button always reads Start, never "Resume".
  Yoga's Stop is silent.
- Time away from the app is never practice. Jarvis ends Yoga by putting the app away, not
  Stop; the phone log showed 12-16 and 12-17 flows logging 29 and 41 extra minutes. Backgrounding
  now pauses the session; back within 10 min resumes it, later closes it.
