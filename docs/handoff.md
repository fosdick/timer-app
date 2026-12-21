# Handoff: where we left off

The "mark it" file. **Read this first** at the start of a session; **rewrite it** at the end of
one (see the ritual in `CLAUDE.md`). It holds what is perishable: branch state, what is on the
phone, open threads. Lasting knowledge goes in the other docs; ideas go in [ideas/](ideas/).

Last updated: 2026-12-21 (closed: My Sadhana reorder).

## On Jarvis's phone

The build from `dev-my-sadhana-reorder` (141ff6f), installed and opened 2026-12-21: everything
in the stack below, ending with My Sadhana's drag-to-reorder (the ≡ grip on each row). DEV_TOOLS
is on (the dev Clear history button). The reorder has not been tried on screen yet (the
simulator's drifting sphere caught the taps); Jarvis tries it first on the phone.

## Branch stack

Nothing is merged to `main` since v1.3.0 (`main` = 62dcc0d, 2026-12-14). Each branch stacks on
the one above it, one concern per branch, no PRs.

All `dev-*` branches are pushed to `origin` (github.com/fosdick/timer-app) as of 2026-12-20,
with upstream tracking set, except `dev-my-sadhana-reorder` (local, Jarvis's call); `eval-1.3.0`
stays local.

| Branch | What it holds |
|---|---|
| `dev-sadhana` | The Sadhana tab |
| `dev-practice-log` | Practice log and history, Sadhana sphere, Save to Sadhana |
| `dev-breath-sound` | Ocean breath in Yoga, Hatha/Vinyasa paces, canon 14–15 |
| `dev-japa` | Japa on Meditation (two mantras, in Jarvis's voice) |
| `dev-history-summary` | Practice summary bars in User Preferences |
| `dev-ujjayi` | Ujjayi pattern in Pranayama (5 in, 5 out, Ocean) |
| `dev-pronoun-wrap` | "they" no longer splits across lines |

Further down the stack:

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
| `dev-sphere-idle-fps` | Sadhana idle drift at 15 fps; labels scale with their circle (idle CPU 77–93% → 2–17% on the simulator) |
| `dev-sphere-settle` | Drift 1 min, then settle on the most-practised card (canon 9 amended); ~1% CPU once settled |
| `dev-weekly-goals` | Goals Monday–Sunday, bloom once per goal per week (canon 16, 17); the three idea notes |
| `dev-abhyasa` | Abhyasa circle + summary (canon 18); `npm run seed:dev` (simulator only, never bundled) |
| `dev-my-sadhana` | My Sadhana circle: long-press a circle onto it to build the list; a checklist at the centre |
| `dev-my-sadhana-reorder` | Drag a row's grip (≡) to set the list's order; VoiceOver Move up/down (canon 19 amended) |

Side branches: `dev-screenshots` (pushed) and `dev-screenshot-test` (local, off
`dev-goals-reward`): the App Store screenshot pipeline, one Meditation shot proven 2026-12-17.

## Open threads

- **Next thread (Jarvis, 2026-12-21):** back to the SVG lab to build some yoga flows, so a few
  different flows can go into My Sadhana. Start it as a new session.
- **This thread is closed:** session-log background fix, history delete, dev clear, My Sadhana
  reorder. Jarvis is practising on a cleared log; "pull the phone data" in a few days checks
  Yoga time against holds.

- **2026-12-20 stack, on the phone since 2026-12-20 evening:** idle fps, labels, settle,
  weekly goals, Abhyasa, My Sadhana. Jarvis to feel the settle, the Abhyasa colours and the
  long-press to add.
- **Abhyasa canon:** ratified as canon 18 (2026-12-20).
- **My Sadhana** ([ideas/my-sadhana.md](ideas/my-sadhana.md)): v1 built (checklist, the list
  stays, ticks clear at midnight). Canon 19 (ratified 2026-12-20). Reorder built and ratified
  2026-12-21. v2 candidate: play the list straight through. A circle far back on the sphere can't be tapped (by design), so
  finding My Sadhana can take a turn of the globe.
- Dev seed on the simulator: `npm run seed:dev -- <full|half|steady|holiday|beginner|week|clear>`,
  `-- --restore` for the real log. The simulator's "goals celebrated this week" record holds
  all three from seeding, so no bloom there until Monday.

- **Feature dives from Jarvis's testing on the morning of 2026-12-18**: to capture in
  [ideas/](ideas/), in Jarvis's words first.
- Push the unpushed stack (Jarvis's call).
- The next release: what merges to `main`, release notes, App Store screenshots (full tour
  not yet run).
- Canon nominees from the goals and resume work, not yet put to Jarvis.
- My Sadhana look ratified into canon 19, discipline colours on the sphere as canon 20
  (2026-12-21).
- Japa resume (the cut-off chant replays whole) is unit-tested but not yet heard on the phone.
- **Goals dive (2026-12-18), still brainstorming:** split into today's ring plus 7-day beads
  ("I compressed that idea into one"). Clear history and swipe-to-delete are built; Jarvis will
  test for a few days, then the dev clear comes out and we decide what the live app needs.
  Still open: session detail with how it ended; should testing blips count as a day?
- Record when and how a session ended (Stop, background, idle, app killed). The log has no end
  time, so the 12-18 over-count had to be inferred.

## Decisions worth remembering (recent)

- Goals run Monday to Sunday (2026-12-20, reversing the rolling 7 days): "abhyasa answers the
  last 7 days issue ... weekly goals is more of a beginner feature." A goal is met by EITHER
  N days OR minutes × days. The reward shows on the next app open, never at practice end,
  once per goal per week (canon 16, 17).
- My Sadhana v1 (2026-12-20): "checklist for v1, list stays until i change it." A stopped
  practice ticks at once, though it is logged only when it closes. Its order is the user's:
  "it's nice as a part of setting up the intention, building the flow in order" (2026-12-21).
- Abhyasa = practice days in the last 180 ÷ 180 (option B), 5 min any tab makes a day; dull
  green → deep purple, fixed colours.
- Stop pauses on Pranayama and Meditation; the button always reads Start, never "Resume".
  Yoga's Stop is silent.
- Time away from the app is never practice. Jarvis ends Yoga by putting the app away, not
  Stop; the phone log showed 12-16 and 12-17 flows logging 29 and 41 extra minutes. Backgrounding
  now pauses the session; back within 10 min resumes it, later closes it.
