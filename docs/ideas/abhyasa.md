# Abhyasa: steady daily practice

## In Jarvis's words (2026-12-20)

> The next thing is called 'Abhyasa' this is a circle that tapped in the center is just a summary
> display pop up. the circle when drifting is a color themed gradient. from a dull green for min
> to a deep purple for max. the scale is one interaction per day continously for 180 days. to
> get above the half way point 90 days most have been in use. will need to figure out how it
> scales when days are not continuous.
> there is no reward for longer single days it's just at least one per day (maybe 5 min minimum).

## What it means

- A new circle on the Sadhana sphere: **Abhyasa** (steady, continued practice).
- Its colour is the measure: **dull green (start) → deep purple (180 days)**.
- Tapped at the centre: a summary pop-up, no practice to start.
- A day counts if you practised at least once (maybe 5 min minimum). Longer days count no
  more.
- 180 days of practice in a row is full purple. Above halfway needs at least 90 practice
  days.

## The open design problem: gaps

How should the colour move when days are missed? Some shapes to choose from:

A. **Count of days, no penalty.** Colour = practice days ever ÷ 180. Simple and kind, but it
   only grows: a year off still shows purple.
B. **Days within a recent window.** Colour = practice days in the last 180 ÷ 180. Missing days
   drop out slowly. Matches "to get above halfway, 90 days must have been in use". A long
   break fades it, but gently.
C. **Streak.** Colour = current run of days in a row. Clear, but one missed day resets
   six months: harsh, and the opposite of the abhyasa spirit.
D. **Fill and fade.** Each practice day adds; each missed day drains a little (less than a
   day adds). Steady practice climbs; a holiday dips but doesn't wipe it.

B is the closest to your words. D is the closest to how abhyasa feels (a missed day is a
small loss, not a reset).

## Decided (2026-12-20)

Jarvis: "all your suggestions are good, go with B and in a data seed feature for test/dev only
that is not part of the build so we can test without having to use it for 6 months."

1. **Gaps: option B.** The level is practice days within the last 180 (today included) ÷ 180.
   A missed day costs one day; nothing resets; a long break fades it slowly.
2. **A practice day:** at least 5 minutes, any tab, added together (3 min pranayama + 2 min
   meditation counts). A longer day counts the same.
3. **Colours:** fixed, not themed. A straight blend from dull green `#6b7e58` to deep purple
   `#4a148c` (a hue sweep through teal and blue was tried first and read as a rainbow).
4. **Size:** like Goals, by the days practised at all in the frequency window. Its colour is
   its measure.
5. **The summary pop-up** (tap it at the centre): days out of 180, the colour scale with a
   marker, the current run, the longest run, the last 28 days as dots, and the rule written
   out.
6. **From the start:** always on the sphere, dull green until the first practice day.
7. **Settling:** never settles on Abhyasa (or Goals); the most-practised card, as before.
8. **Dev seed:** `npm run seed:dev -- <profile>` (`scripts/dev-seed-practice.mjs`) writes a
   practice log into the simulator app's storage from the Mac. Not imported by the app, so
   never in a build. Profiles: full, half, steady, holiday, beginner, week, clear; `--restore`
   puts back the log it replaced.

## Built

On `dev-abhyasa` (2026-12-20): `assets/data/abhyasa.ts` (+ tests),
`components/sadhana/AbhyasaFill.tsx`, `AbhyasaDialog.tsx`, wired into `SadhanaSphere.tsx` and
`SadhanaScreen.tsx` (and the VoiceOver list). Canon: nominee, awaiting Jarvis.
