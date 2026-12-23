# Canonical features

The explicit list of behaviors — and deliberate absences — that must never silently disappear.

Born 2026-06-11: the breath-timer rebuild silently dropped the start/end chimes, and it took
morning practice to notice. The architecture tests the pure-logic layers, so refactor losses
happen in the untested UI glue — and "canonical" lived only in the maker's head. This file is
the missing ladder step.

## The discipline

1. **Canon is captured at the go moment.** When a feature gets its "go", Claude confirms:
   "canonical bits I'm hearing: X, Y — confirm?" The builder knows at creation time what's
   settled vs. what will iterate; that knowledge is cheap to extract in the moment and
   ridiculous to reconstruct later. Feature-scoped — bug fixes skip the ritual.
2. **Entries are in the user's voice.** Every entry carries provenance (quote + date). Claude
   may *nominate*; only the user ratifies. This keeps the list small and sacred rather than
   comprehensive and dead.
3. **No retroactive sweep.** The list grows at go moments — and when practice trips on a
   missing step (that's the exception net, not the mechanism).
4. **Canonical can change — explicitly.** Amend this file in a commit that says so. A failing
   canonical test is a question ("did you mean to change canon?"), not a wall: amend the
   manifest in the same commit, or stop.
5. **Absences count.** A deliberately missing behavior is an entry too — negative space is
   what well-meaning "consistency" additions destroy.
6. **Refactors re-verify.** Rebuilding or replacing a component means re-verifying its entries
   before the work is called done. The release audit (step 0, docs/release-and-builds.md)
   walks this list.

Guard tiers: `manifest` (this file + audits) → `contract test` (pure-layer jest, pre-push
enforced) → `smoke test` (screen-level wiring test — the layer where losses actually happen).

---

## Ratified

### 1. Non-repeating timers chime at start and end
- **Pranayama/breath:** the start bell-hit (`playStart` — the same sound as the yoga tab's start)
  marks the beginning of the practice; session completion plays the end bell (`playEndChime`,
  end-bell.wav).
- **Amended 2026-06-19 (count-in, #7):** on a FRESH sequence the start bell now fires when the
  count-in reaches 0 (not on the button press); on resume from a pause it still fires
  immediately. The bell still marks the actual start of breathing — that intent is unchanged.
- **Canonical ABSENCE:** the yoga tab has **no end chime** — it repeats and plays transition
  sounds instead. Do not "fix" this by adding one.
- Provenance: user, 2026-06-11 — "always a start and end sound for pranayama. really for
  timers that don't repeat." (Declared after the rebuild lost both; restored in `6ddf53e`.)
- Guard: **smoke test** (`components/breath/__tests__/BreathScreen.canonical.test.tsx`) —
  this is UI wiring; pure tests can't see it, which is exactly how it got lost.

### 2. The Metronome survives (no longer first / default)
- The original uniform-grid pranayama lives on as the Metronome pattern: one interval, a click
  every N seconds, no phases. It must keep existing in the library — that is the canonical bit.
- Provenance: user, 2026-06-09 — "can not lose the metronome."
- Amended 2026-06-22 (user): the style order is now Nadi Shodhana, Viloma, Box, 4-7-8,
  Visamavritti, Metronome — so Metronome is LAST, and **Nadi Shodhana is the default selection**.
  Metronome is still present (canon preserved); being first/default was not.
- Guard: **contract test** (`assets/data/__tests__/canonical.test.ts`) — asserts Metronome
  still exists and that Nadi Shodhana is now first/default.

### 3. 4-7-8 is a lock-in practice: fixed counts, not editable
- Counts stay 4/7/8/0; the pattern exposes no editable fields. Lock-in is the design intent
  (the boundary IS the practice), not a missing feature.
- Provenance: design philosophy (docs/design-pranayama.md) + user, 2026-06-10: "on 4-7-8,
  lock is correct."
- Guard: **contract test**.

### 4. The audio grid stays uniform in time
- Boundary clicks never reschedule or shift to irregular timing. Accents (the planned downbeat
  work) may vary timbre/level — never timing. Fall-off-and-rejoin is sacred.
- Provenance: the locked design philosophy (docs/design-pranayama.md), 2026-06-02.
- **Held loosely (user, 2026-06-11):** "we may have to change the audio locked grid. i'm not
  sold on that exactly — there was talk of an aperiodic grid, more like a tessellation or
  fractal." Stands for the upcoming release; expect an explicit amendment if the
  aperiodic/fractal direction lands post-release.
- Guard: manifest + design doc (behavioral/aesthetic — verified by ear and design review).
- **1.1.0 audit note (2026-08-26): THIS ENTRY IS THE RELEASE'S ONE UNVERIFIED CANON.** 1.1.0
  reworked the audio cue path — every one-shot now loads through a shared `loadCue` with a single
  `CUE_VOLUME`, and the audio session re-arms only when a flag is clear instead of before every
  cue. Scheduling was NOT touched, so the uniform grid should be intact by construction, and the
  re-arm change should REDUCE per-cue latency rather than add jitter. But this entry's only guard
  is the ear, and no automated test can see it. **Needs a device listen before submitting for
  review**: a Nadi Shodhana session with clicks + downbeats, checking the grid stays even, and one
  session interrupted by a phone call to confirm audio survives (that path is what the re-arm
  logic exists for).

### 5. The promo-code field clears after Apply, on every outcome
- After pressing Apply the text input clears — valid, unrecognized, or already-active alike —
  and the feedback line reports what happened. The field never lingers with stale text.
- Provenance: user, 2026-06-19 — ratified "promo-clear". Regressed TWICE: first the clear was
  missing; then the success path cleared in React state but lingered on-device because the field
  was disabled (`editable={!busy}`) in the same render that cleared it, stranding the native iOS
  text update. Fix: don't disable the field during activation; re-entry guarded in handleApply.
- Guard: **smoke test** (`components/__tests__/promo-code-input.test.tsx`, RNTL) covers the state
  clear + "field stays editable while activation is in flight". CAVEAT: the native-reconciliation
  variant is below RNTL's mock renderer (it only sees React state) — that layer needs device/E2E.

### 6. A running timer gates tab switches behind a confirmation
- While any timer is running, switching tabs prompts "switch anyway?" first — an accidental tap
  (phone set down mid-practice) must not silently stop the session. Idle → instant switch as
  before; pressing the already-focused tab never prompts.
- Provenance: user, 2026-06-19 — "if timer is running confirm to continue switching"; ratified
  "tab switch confirm".
- Guard: **contract test** (`assets/utils/__tests__/tab-switch-guard.test.ts`) for the decision
  + **smoke test** (`components/__tests__/active-timer-context.test.tsx`) for the running-state
  plumbing.

### 7. Count-in ("Begin in") on the Pranayama tab
- Pressing Start on a FRESH sequence counts in from 8 seconds, labeled "Begin in"; when it
  reaches 0 the start chime plays and the existing functionality begins. Does NOT run on
  pause/resume (resume starts immediately). Pressing Stop during the count-in cancels it. The
  count-in counts as an active session (tab-switch guard + controls locked apply during it).
  Pranayama tab only — yoga/HIIT have no count-in.
- Provenance: user, 2026-06-19 — "create a 'count in' feature... 'count in' from 10 seconds.
  Label the counter as 'Begin in'. when the counter reaches 0, start chime plays and the existing
  functionality begins. This only happens from the beginning of a new breathe sequence. does not
  happen on a pause / resume case." (Duration amended 10 → 8 at ratification, same day.)
- Guard: **smoke test** (`components/breath/__tests__/BreathScreen.canonical.test.tsx`).

### 8. "Round N of M" shows only during a session, on its own line
- The round counter appears under the countdown **only while a session is underway** (running or
  counting in) — never while idle, so the idle setup sheet keeps its full height. It sits on its
  own line below the total time, NOT inline in the "Remaining" label row. The `ⓘ` on "Remaining"
  stays superscript regardless (see the note in BreathStage's styles).
- This REVERSES commit `7c76c10` ("keep Round n of x always visible beside Remaining") — the
  placement and the always-visible behavior were both deliberately changed, and the change was
  surfaced and ratified rather than allowed to slide.
- Provenance: user, 2026-08-26 — "round n of m can stay and it only shows during a session,
  'only visible while running' that is correct."
- Guard: manifest (release audit) + `components/breath/RoundsIndicator.tsx` returns null for a
  non-positive total; the visibility condition lives in BreathScreen (`active && rounds`).
  Verified on device 2026-08-26 (iPhone 17 Pro Max, iPad Pro 13"): absent when idle, present
  during count-in and while running.

### 9. Sadhana is a sphere, and circle size is frequency
- Sadhana shows the practices as circles on a turning sphere, NOT as a list. Drag turns it;
  circles swell near the centre and can bleed off the screen edges.
- A turning sphere: it drifts on its own when you arrive or touch it, then settles with a
  circle at the centre. It drifts for 1 minute, then glides the most-practised card to the
  centre and stops there (no slow-down after the glide). Arriving on the tab, coming back to
  the app, or any touch starts the minute again. Reduce Motion: no drift at all.
- A circle's size comes from **how often** that practice is done: a frequency measure, NOT
  minutes or total time. Today: distinct days practised within a recent window. The window
  length (14 days) is NOT canon; it is meant to be a user preference.
- The window is the User Preferences setting "Practice frequency over": 1 week, 2 weeks
  (default), 1 month or 3 months (`frequencyWindowDays`). The practice history summary counts
  over the same window. Built 2026-12-14.
- Provenance: user, 2026-12-14. The idea: "not a list, circles... orbits the center, drags on
  touch and gets bigger near the center... popular circles stay larger." Days over minutes: "let's
  go with days, not minutes." Ratified the same day with an edit: the 14 days is "a preference
  setting. size is based on some concept of frequency."
- Amended 2026-12-20 (user): the drift settles, so an idle Sadhana screen does no work.
  Wording ratified as written above ("wording's good"); "1 minute, most-practised, stop after
  the glide."
- Guard: **contract test** (`assets/utils/__tests__/sphere.test.ts`: `baseSize` grows with days;
  `settle`: one minute, then the most-practised card, never Goals;
  `assets/data/__tests__/practice-log.test.ts`: `practiceDaysByCard` counts days, not
  sessions or minutes) + manifest for the sphere itself.

### 10. Tap a circle to bring it forward; tap the centre circle to begin
- Tapping a circle glides it to the centre. Tapping the circle at the centre starts that
  practice (fade to its tab, then it starts as if set up by hand). A drag is never a tap.
- Provenance: user, 2026-12-14, ratifying Claude's nomination "tap a circle to bring it to the
  centre; tap the centre circle to begin."
- Guard: **contract test** (`assets/utils/__tests__/sphere.test.ts`: `hitTest` and the
  centred flag) + manifest for the wiring in `SadhanaSphere.tsx`.

### 11. VoiceOver gets a plain list instead of the sphere
- With VoiceOver (a screen reader) on, Sadhana shows the cards as a plain list, each one a
  button that begins it, because a screen reader cannot turn a globe.
- Provenance: user, 2026-12-14, ratifying Claude's nomination "VoiceOver gets a plain list
  instead of the sphere."
- Guard: manifest (release audit): `useScreenReader` branch in
  `components/sadhana/SadhanaScreen.tsx`.

### 12. Any tab's setup can be saved to Sadhana as a new circle
- A bookmark at the top right of Pranayama, Yoga and Meditation saves that tab's current setup
  as a new Sadhana card, which becomes a new circle on the sphere. It asks for a name first,
  pre-filled. Hidden during a session.
- Provenance: user, 2026-12-14: "add a button to 'save to sadhana' to each tab that saves the
  current state to the sadhana as a new circle." Bookmark placement: "bookmark icon is a good
  idea." Ratified 2026-12-15: "works now, add those two to canonical."
- Guard: **contract test** (`assets/data/__tests__/sadhana-store.test.ts`: saving, ids, names)
  + manifest for the bookmark wiring in each tab (`SaveToSadhanaButton`).

### 13. Drag the pencil onto a circle to rename or delete it
- The pencil at the top right of Sadhana is dragged ONTO a circle; letting go over it opens
  Rename / Delete. Delete asks first; the card's past sessions stay in the practice history.
- This is the pencil moving to the circle, NOT the circle moving to the pencil: the first build
  had it the other way round, and it did not work on the phone. Changed at the user's request,
  2026-12-14: "how about reverse it, so the user drags the pencil to the circle and then the edit
  box pops up."
- Provenance: user, 2026-12-14: "add a pencil edit icon in the top right... an edit dialog is
  displayed. include delete option." Ratified 2026-12-15: "works now, add those two to canonical."
- Guard: **contract test** (`assets/utils/__tests__/sphere.test.ts`: `hitTest` picks the circle
  under the pencil; `assets/data/__tests__/sadhana-store.test.ts`: rename and delete) + manifest
  for the gesture in `components/sadhana/SadhanaSphere.tsx`. VoiceOver users get Rename and
  Delete as actions on each list row (see entry 11).

---

### 14. Yoga has a breath sound that cues the breath; the timer stays visual
- Yoga's Timer Settings has a Breath Sound. "Ocean breath" is a continuous sound for ujjayi breathing:
  it swells as you breathe in (5 s) and falls back as you breathe out (5 s), for the whole session
  (running, half-mark pause, transition). The sound cues the breath; the remaining timer is visual
  only. Stop is silent: no end bell (amended 2026-12-17).
- The sound is the meditative ocean as a shaped loop, chosen by ear in Sound Lab's Breath Swell tab
  and rendered there as one breath plus the 1 s the app's crossfaded loop needs, so it repeats every
  10 s exactly. Do NOT swap it for a plain loop or an in-app volume ramp: the brightening on the
  inhale is part of the sound chosen.
- Provenance: user, 2026-12-15: "the new setting is a sound to direct the breath. breathing in and
  out with the continuous ambient sound"; "shaped loop with meditative ocean feels right, 5 in 5 out
  with the defaults"; "keep the current remaining timer. the sound cues breath, the timer is
  visual"; "bell when I press stop". Ratified 2026-12-15: "yes, add those to canonical".
  Amended 2026-12-17, the Stop bell removed: "we don't need the end chime for yoga. not sure what
  I though i said, but that doesn't work well for the user."
- Guard: **contract test** (`assets/data/__tests__/yoga-breath-sounds.test.ts`: the catalog, default
  none, safe parsing) + manifest for the playback in `components/yoga-view.tsx`
  (`useAmbience(... isRunning || isAutoTimerPaused || isInTransition)`); no sound in the Stop branch
  of `handleStartStop`.

### 15. Hatha and Vinyasa are the default yoga paces; each Sadhana circle plays its pace
- Two default paces, added once to the Paces list (a deleted one stays deleted):
  **Hatha**: 30 s holds, 5 s transition and half-mark pauses, the usual cues.
  **Vinyasa**: 10 s holds, no transition pause, half mark off, no cue sounds, Ocean breath.
- The Sadhana circles of the same names (formerly Cacao and Ujjayi Flow) play those paces: launching
  one loads its pace and makes it active, so the Yoga title is the pace's name, not "Pace".
- Provenance: user, 2026-12-15: "for yoga the named circles from the sadhana tab should match to a
  pace"; "Cacao and Ujjayi for yoga can be made as default paces. however Let's rename Cacao to Hatha
  and Ujjayi to Vinyasa and update the circles with these names as well"; Vinyasa's timing:
  "tranistions are zero with no sound, half mark is off and the timer is set to 10sec". Ratified
  2026-12-15: "yes, add those to canonical".
- Guard: **contract test** (`assets/data/__tests__/yoga-paces.test.ts`: the defaults' settings, added
  once, stay deleted, and match the circles that play them; `assets/data/__tests__/sadhana.test.ts`:
  the starters' names and pace links) + manifest for the launch in `components/yoga-view.tsx`
  (`getPaceById(paces, card.yoga.paceId)`).

### 16. Goals run Monday to Sunday and start over at the end of Sunday
- Goals (minutes a day, days a week, per tab) are measured over the calendar week, Monday 00:00
  to Sunday 23:59 in local time, NOT the last 7 days. The rings fill as the week goes and empty
  when it starts over. A goal is met by enough days OR enough time (minutes × days).
- Goals are the beginner measure; Abhyasa and My Sadhana carry the daily practice
  (`docs/ideas/`).
- Provenance: user, 2026-12-20: "it works like a weekly goal that starts over end of sunday";
  "abhyasa answers the last 7 days issue. emaphsis shifts to abhyasa and sadhana. weekly goals
  is more of a beginner feature." This reverses the rolling 7 days of 2026-12-17. Ratified at
  the go: "Go, both canon".
- Guard: **contract test** (`assets/data/__tests__/practice-goals.test.ts`: "the goal week",
  `goalWeekSpan` / `goalWeekStart`).

### 17. A met goal's reward shows on the next app open, never during a practice
- The lotus bloom for a met goal shows the next time the app opens (a launch or a return from
  the background), never at the end of a practice. Once per goal per week.
- Provenance: user, 2026-12-17: "the reward can show next time the app opens. i don't want to
  interupt the practice with gamification." Once a week: user, 2026-12-20. Ratified at the go:
  "Go, both canon".
- Guard: **contract test** (`assets/data/__tests__/practice-goals.test.ts`: "the reward on the
  next app open", `newlyMet` / `parseSeenMet` by week) + manifest for the open-only check in
  `components/sadhana/GoalsReward.tsx`.

### 18. Abhyasa: a circle on Sadhana coloured by steady practice, dull green to deep purple
- Always on the sphere, beside Goals; it cannot be renamed or deleted. Level = practice days in
  the last 180 ÷ 180. A day = at least 5 minutes, any tab, added together; longer days count the
  same; a missed day costs one day, nothing resets. Colour runs from dull green (none) to deep
  purple (all 180). Tapped at the centre it opens a summary only (days, scale, runs, last 28 days).
- Provenance: user, 2026-12-20: "from a dull green for min to a deep purple for max. the scale is
  one interaction per day continously for 180 days. to get above the half way point 90 days most
  have been in use"; "go with B". Ratified 2026-12-20: "Yes, ratify it".
- Guard: **contract test** (`assets/data/__tests__/abhyasa.test.ts`).

### 19. My Sadhana: a practice list on the sphere, run as a checklist
- Always on the sphere, beside Goals and Abhyasa; it cannot be renamed or deleted.
- **Tap it and it sticks to the centre.** While it is there the sphere turns as usual behind it,
  bringing the other circles into view. Long-press a saved circle and let go on My Sadhana to
  add it (only saved circles; repeats allowed). **Double-tap** it to open the checklist. To
  release it, **press and hold, then drag it out** past its edge; it goes back to the sphere.
- The checklist: tap an item to begin it; it ticks once practised today (a stopped practice
  counts at once). The list stays until you change it (drag a row aside, or Clear list); the
  ticks clear at midnight. **Drag a row's grip (≡) to set the order you'll practise in**
  (VoiceOver: Move up / Move down). User, 2026-12-21: "it's nice to arrange them in the order
  i want to do them in. it's nice as a part of setting up the intention, building the flow in
  order." Ratified 2026-12-21: "yes ratify it".
- **A mini flow's circle is also ticked by finishing that flow from the ring**, inside another
  practice: once per completion, and not for a flow left early. Amended 2026-12-22, asked "Should
  finishing a flow from the ring tick it in My Sadhana too?": "Yes, tick both".
- Provenance: user, 2026-12-20: "the user sits down in the morning with the app and makes a bit
  of a list of what they would like to practice that day"; "it should be limited to existing
  'book marked' circles"; "checklist for v1, list stays until i change it." Ratified
  2026-12-20: "Yes, ratify it". Amended the same day (after the first phone build): "the user
  can not drag circle to the my sadhana circle unless they are in view. update so that the my
  sadhana circle sticks to the center when tap, use double tap to open. then once my sadhana is
  stuck to the middle the larger sphere will orbit as regular to move other circles into view.
  to release the my sadhana the user presses and holds and then drags it free back into the
  orbit."
- **Easy to find, and shows what's in it:** a gold gradient fill; one small lettered circle per
  item round its rim (2–3 letters: initials, or the first three letters of a one-word name), in
  the item's discipline colour, filled once done today. While it is pinned, circles on the near
  half of the sphere pass over it, those on the far half behind. User, 2026-12-20: "when the my
  sadhana circle is stuck to the center have the other circles pass over so they are visible.
  For the circles inside my sadhana, make then large enough for 2 or 3 letter abrevation so the
  user knows what's in the my sadhana. give the my sadhana circle a gradient fill. so it's easy
  to find." Ratified 2026-12-21: "Yes, ratify both".
- Guard: **contract tests** (`assets/data/__tests__/my-sadhana.test.ts`, including `abbreviate`
  and `moveInMySadhana`; "My Sadhana pinned at
  the centre" in `assets/utils/__tests__/sphere.test.ts`: double-tap, release past its edge) +
  manifest for the gestures in `components/sadhana/SadhanaSphere.tsx`.

### 20. Practice circles wear their discipline's colour
- On the Sadhana sphere each practice circle wears its discipline's colour, matching the goal
  rings: orange yoga, aqua pranayama, blue meditation (`assets/theme/discipline-colors.ts`). The
  ticks in the My Sadhana list and its rim circles use the same colours.
- Provenance: user, 2026-12-20: "let's color code the 3 types of practice circles to match the
  goals rings." Ratified 2026-12-21: "Yes, ratify both".
- Guard: manifest (`components/sadhana/SadhanaSphere.tsx`, `MySadhanaDialog.tsx`).

## Nominees — observed by Claude, NOT yet ratified

Promote with the user's words, or strike.

- **App Support stays reachable** — it's an Apple App Store requirement. Lives on the App Settings
  page (header user menu → App Settings), alongside the promo code and purchases. Never remove it.
  (Provenance: user, 2026-06-20 — "app support is a requirement for Apple app store, can not lose
  that.") Guard: manifest (release audit) + the menu render test reaches App Settings.
- Header **account menu**: a user glyph opens a dropdown with "User Preferences" and
  "App Settings"; App Settings is the existing settings page. (Provenance: user, 2026-06-20.)
  Guard: **smoke test** (`components/__tests__/user-menu.test.tsx`) — opens + both links resolve.
- **Downbeat snap** (Pranayama): a per-pattern toggle plays the selected downbeat sound on each
  count of EVERY phase — inhale, retention, exhale, retention — a pulse on the EXISTING count
  grid (no new beats; honors #4).
  Viloma defaults ON, every other non-metronome pattern OFF; metronome has no downbeats. The
  downbeat sound + per-pattern enablement persist. (Provenance: user, 2026-06-20 — "play the
  downbeat/snap sound on each count during the inhale & exhale... on the existing grid — not
  adding new beats"; "Viloma by default has downbeats enabled... all the others are default off.
  excludes metronome.") Guard: **contract test**
  (`assets/data/__tests__/breath-timer-core.test.ts`, downbeatBeats/downbeatsBetween).
- The Start/Stop button is **bottom-anchored and fixed in place**, in the same spot across all
  three tabs (Pranayama / Yoga / HIIT) and above the banner ad. Tab content must scroll rather
  than push the button off-screen or behind the ad. (Provenance: user, 2026-06-20 — "make the
  start button fixed… place of start, so it matches all tabs in canonical." Surfaced when
  Visamavritti's controls pushed Start behind the banner; fixed by scrolling the controls.)
- Library pattern ids stay stable (`metronome/box/nadi/viloma/478`) — persisted selections
  key on them.
- Breath settings persist across restart (pattern, count edits, length, click, ambience —
  key `breath_timer_data`).
- HIIT start sound (`playHittStart`) on starting a HIIT session.
- Last-active Pace restored on launch (yoga tab).
- Click sounds preview when the picker wheel settles on them.
- Pranayama session length always ends on an EXHALE. Selecting a countdown time or editing the
  counts auto-adjusts the total UPWARD (never below the selected time) so the session ends at the
  end of an exhale phase — any trailing retention of the final cycle is dropped. Nadi Shodhana
  rounds to whole ROUNDS (2 sets, alternating nostrils): the round ends on set 2's exhale.
  Metronome is unaffected (no exhale phase). (Bug/feature nomination — provenance: user,
  2026-06-20: "auto adjust the total count down time so that the end is always on an exhale. Time
  will always adjust upward... a round is the 2 sets... the final ending should always be
  exhale.") Guard: **contract test** (`assets/data/__tests__/breath-patterns.test.ts`,
  adjustTotalToExhaleEnd).
- Creating a new Pace (yoga tab) LOADS it but does NOT start the timer — matches selecting an
  existing pace (handleApplyPace) and the hamburger "Save as Pace" path. The center-icon
  create-while-a-flow-is-running path used to leave the timer running into the new pace; fixed
  2026-06-20 by stopping (cancelHalfwayPauseAndStop) before applying, like pace selection.
  (Bug-fix nomination — provenance: user, 2026-06-20: "desired behavior is to not have the flow
  start when the user saved a new flow.") Guard: TBD (E2E flow or YogaView wiring test).
- Visamavritti exists right after 4-7-8 with all four counts independently editable,
  defaulting to the 1:4:2:3 ratio (4/16/8/12). (Nominated at its go moment, 2026-06-12 —
  user words on file: "this style requires all four box... the default should be the ratio
  of 1:4:2:3"; awaiting explicit ratification.)
