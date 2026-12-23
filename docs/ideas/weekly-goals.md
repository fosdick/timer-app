# Weekly goals

## In Jarvis's words (2026-12-20)

> update to goals and progess display. after testing i think does work okay, or good enough for
> now.
>
> Goals and be 'weekly goals' that can stay more or less the same as it is now, but it works like
> a weekly goal that starts over end of sunday.

## What it means

The Goals circle and the goals in User Preferences stay as they are (minutes a day, days a
week, one goal per tab, rings close when met). What changes is the window: a **calendar week
that resets at the end of Sunday**, instead of the last 7 days.

## Tension: this reverses a decision

On 2026-12-17 the rolling window was chosen *over* a calendar week, in Jarvis's words
(`assets/data/practice-goals.ts`):

> "I don't want goals to track as weekly, it should just be the last 7 days ... it's a bit of a
> cop-out to hit a weekly goal on thursday and not start again till monday, espeically when
> sadhana is daily"

Not canon (goals are not in `canonical-features.md`), so no canon amendment, but the reversal
should be said out loud and the code comment rewritten.

## Why the reversal (Jarvis, 2026-12-20)

> "abhyasa answers the last 7 days issue. emaphsis shifts to abhyasa and sadhana. weekly goals
> is more of a beginner feature."

The Thursday problem is now Abhyasa's job: it rewards every practice day, whatever the goals
say. Goals become the simple, beginner-friendly measure; [Abhyasa](abhyasa.md) and
[My Sadhana](my-sadhana.md) carry the daily practice.

## Decided (2026-12-20)

Jarvis took all the suggestions ("all your suggestions are good, go with them"):

1. **The week:** Monday 00:00 to Sunday 23:59, the phone's local time.
2. **Met on Thursday:** the ring stays closed for the rest of the week; extra practice just
   counts. No extra target.
3. **Partway through:** the rings fill as you go (2 of 4 days = half a ring), so a Monday
   doesn't look like failure.
4. **Two ways to meet a goal, unchanged:** enough days (any amount, N days) OR enough time
   (minutes × days), both counted Monday to Sunday.
5. **Lotus bloom:** on the next open after a goal is met, never during practice; once per goal
   per week.
6. **Practice history charts and circle sizes:** unchanged; they keep their own "Practice
   frequency over" window. Only goals move to the calendar week. The per-tab goal bars in
   Practice history and the Goals dialog are goal measures, so they move with the goals
   ("This week").
7. **Sunday night:** the rings simply empty. No "last week" summary for now.

## Status

Built on `dev-weekly-goals` (2026-12-20). Canon 16 and 17.

## Today (2026-12-23)

> i have a quick enhancement. on the goals pop-up currently we have a 'this week' view. let's
> add a daily view titled TODAY. add it as a new circle in orbiting sphere.

A **Today** circle beside Goals, always there. Same three rings, for today alone: each tab's
time against its minutes a day. Tapped at the centre it opens TODAY, the same bars as "This
week". Starts over at midnight. No bloom for a day's goal: canon 17's reward stays weekly.

Differs from the week on purpose: there any practice makes a day, here a ring closes only on
the full minutes. Not canon yet.
