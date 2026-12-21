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

## Other open questions

1. The minimum: 5 minutes across all tabs, or 5 minutes of one practice?
2. Which practices count: all three tabs, or any started Sadhana card?
3. The summary pop-up: what's in it? (days practised, current run, longest run, a calendar of
   dots, the colour scale)
4. Its size on the sphere: fixed, or sized like the others?
5. Gradient colours: fixed green → purple, or themed with the app's accent?
6. Does it start already on the sphere for everyone, or appear after the first practice day?

## Status

Idea, not a go.
