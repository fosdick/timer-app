# Product direction

Recorded 2026-12-14, during user testing of the 1.3.0 candidate (meditation tab + per-pattern
Pranayama length). Read this before proposing features: it is the lens for what belongs.

## Where the app is heading

In Jarvis's words: the app is evolving **from a generic timer app for yoga to a specific tool
that matches my style of yoga**. That style centres on three things:

- **Holding poses for about 30 seconds.** The Yoga tab's pose timer is built around holds, not
  flows or fast transitions.
- **Breath work.** Pranayama and the meditation tab's Vagus preset.
- **Sipping tea, coffee or cacao.** The practice is unhurried and seated, with a warm drink at
  hand. The app should suit that pace: calm visuals, nothing that demands constant attention,
  sound cues you can follow with your eyes closed or away from the screen.

What this means for decisions: when a choice is between "what a generic yoga timer would have"
and "what fits this practice", pick the practice. Features that serve a different style, such as
HIIT (already replaced by meditation), are candidates for removal rather than polish.

## The Vagus preset (meditation tab)

The preset is **6 seconds in, 6 seconds out**: a click marks each turn, over the ocean bed. Its
purpose is to relax and engage the vagus nerve, and it is how Jarvis already uses the app.

What the research says, briefly (checked 2026-12-14):

- 6 s in and 6 s out is **5 breaths a minute**. Heart rhythm and breath tend to fall into step
  ("resonance") at around 6 breaths a minute. The resonance rate varies from person to person,
  usually between 4.5 and 7 a minute, so 5 sits inside the usual range.
  ([Steffen et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5575449))
- The usual explanation is better vagal tone, via the heart's pressure reflex. Comparisons
  suggest a slow pace does most of the work, and hitting someone's exact resonance rate adds
  little. That supports a fixed preset over a per-user setting for now.
- Effects on stress *feelings* are more consistent than effects on measured heart rate
  variability (HRV), so copy should invite rather than promise. Say "settle" or "relax"; avoid
  medical claims.
  ([Sevoz-Couche & Laborde 2022, review](https://hal.sorbonne-universite.fr/hal-03578368/file/Sevoz-Couche%20et%20Laborde%20-%202022%20-%20Heart%20rate%20variability%20and%20slow-paced%20breathingwh.pdf))

Possible later, not requested: a 5 s / 5 s option (6 breaths a minute) or a longer exhale, if
Jarvis wants to experiment.

## My Sadhana as home: the practice log and the sphere (exploring, 2026-12-14)

My Sadhana is meant to become more of a home than a list. Two pieces, in this order:

- **The practice log** (built on `dev-practice-log`): one record per session, across all three
  tabs. Each record has the date and time, active minutes (pauses don't count), the tab, the
  pattern, pace or flow by name, the settings it ran with, finished or stopped early, and the
  My Sadhana card that started it. It's JSON in AsyncStorage (`practiceLog`). Format and rules:
  `assets/data/practice-log.ts`.
- **The sphere** (mockup only so far): practices as circles on a slowly turning globe. Drag to
  turn it; a circle grows as it comes to the front and centre, then fades round the back and off
  the screen. Tap a circle to bring it to the centre, and tap the centre circle to begin.

**Circle size = days, not minutes.** A circle's size is how many of the last 14 days that
practice was done. Counting minutes would let long flows dominate, and counting sessions treats a
6-minute sit and a 30-minute flow alike. Counting days reflects rhythm ("did I breathe today?"),
which fits a daily practice. Decided by Jarvis, 2026-12-14.

**The sankalpa is out of scope for now.** Jarvis's own sankalpa is 10,000 malas, but that goal is
personal, not a data point every user has. Don't build it into the shared log or the sphere.
