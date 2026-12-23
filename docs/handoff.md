# Handoff: where we left off

The "mark it" file. **Read this first** at the start of a session; **rewrite it** at the end of
one (see the ritual in `CLAUDE.md`). It holds what is perishable: branch state, what is on the
phone, open threads. Lasting knowledge goes in the other docs; ideas go in [ideas/](ideas/).

Last updated: 2026-12-23 (closed: the full pigeon flow in the ring; mini flows committed).

## On Jarvis's phone

`dev-yoga-mini-flows` at 56be7ee, a Release build installed 2026-12-23 15:31. It holds everything
in the stack below, plus the Yoga ring with three flows (headstand 7 min, gate 5 min, pigeon
38 min) and the breath nudge (an undone flow's icon replaces the lotus for one breath after 24).
The build didn't open on the phone because it was locked, so Jarvis has to open it. DEV_TOOLS is
still on.

## Branch stack

Nothing is merged to `main` since v1.3.0 (`main` = 62dcc0d, 2026-12-14). Each branch stacks on
the one above it, one concern per branch, no PRs.

All `dev-*` branches are pushed to `origin` (github.com/fosdick/timer-app) as of 2026-12-20,
with upstream tracking set (`dev-my-sadhana-reorder` pushed 2026-12-21); `eval-1.3.0` stays
local.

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
| `dev-session-transitions` | Yoga Finish button; live history/My Sadhana/Abhyasa; post-session transition (not pushed) |
| `dev-today-circle` | Today circle on Sadhana: today's practice against the daily goals (not pushed) |
| `dev-yoga-mini-flows` | Mini flows ring (headstand, gate, pigeon), paces in the menu, breath nudge, SVG lab pose rig (not pushed) |

Side branches: `dev-screenshots` (pushed) and `dev-screenshot-test` (local, off
`dev-goals-reward`): the App Store screenshot pipeline, one Meditation shot proven 2026-12-17.

## Open threads

- **Mini flows (`dev-yoga-mini-flows`, committed 2026-12-23):** a ring of flow icons on the Yoga
  tab (lotus = plain practice). Tapped mid-practice, a flow plays inside the same logged session and
  ticks its circle in My Sadhana (canon 19, amended 2026-12-22). The bookmark saves the centred
  flow as a circle (`flowId`). Stacks are built but off (`STACKS_ENABLED` false: "nearly
  impossible" to hit a moving circle). While a pace runs, the ring gives way to the breathing lotus.
  **Pigeon** (filmed 2026-12-23, IMG_1959): 37 steps. Blocks are drawn dimmer behind the body.
  Timings are Jarvis's: "most all should be 30sec", 2 min for pigeon, both foot holds, both elbow
  twists and sleeping pigeon, reaches 2 s, so 38 min. Next: Jarvis practises it on the phone; the
  step names and the 38 min may want tuning. The sounds of the flows haven't been heard on a phone.
- **The lotus and the nudge, to try on the phone:** is one breath (12 s, 10 with ocean breath) long
  enough to reach the phone? Is the icon alone, with no name, clear? Does the lotus stay with the
  ocean breath by ear? Seen working on the simulator only, without the breath sound. The same
  build fixes Stop between poses, which used to leave the timer stuck at 00:00.
- **Canon nominees from the flows work, not yet put to Jarvis:** a flow drops into the practice
  underway, which carries on after it; the ring's icons are for flows and paces live in the menu; a
  running pace shows the breathing lotus, a touch brings the ring back; the nudge (24 breaths, one
  breath long, only flows undone today, repeats).
- **Stacks need another way in:** the code is kept; a next try must not mean hitting a moving circle.
- **Simulator leftovers from testing:** circles "Gate", "Headstand" and the "Gate + Headstand" stack,
  Gate twice in My Sadhana, and some short sessions in its history. The phone has none of these.
- **SVG lab** (`../svg-pipeline/`, NOT in git; back it up some other way): `rig/keyframes.json`
  (47 poses), `rig/flows.json` (Pose Rig flow picker: headstand, gate, pigeon, pigeon-full),
  fitters `rig/fit-gate.js` / `rig/fit-pigeon.js`, video tools in `rig/video-tools/`. App outlines:
  `rig/app-paths/run.sh [pose ...]` re-traces only the poses named into `assets/data/flow-pose-paths.ts`
  (blocks go to `FLOW_POSE_PROPS`). The method is in [ideas/yoga-flows.md](ideas/yoga-flows.md).
- **Builds on this Mac:** set `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8` and pass `--no-install` (pod install
  fails otherwise). Pass the phone by UDID (`xcrun xctrace list devices`), not by the name "iPhone".
  Run `scripts/fresh-bundle.sh` before a build, and `scripts/verify-bundle.sh <new string>` after it.
- **Not pushed:** `dev-session-transitions`, `dev-today-circle`, `dev-yoga-mini-flows` (Jarvis's call).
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
