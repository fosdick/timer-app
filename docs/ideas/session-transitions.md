# Session transitions: before and after a practice

## In Jarvis's words (2026-12-22)

> on mediation and pranayama tab. when the timer ends transition or fade the screen to just all
> black or 90% faded out and just hold there. if ambient sound is playing continue that sound. on
> meditation leave only the candle or lotus and any ambient sounds. for tracking history the
> meditation / breath work session is ended however allow the user time to open eyes or continue
> meditating until they touch any place on the screen and then continue on with the regular user
> interface. it might help to conceptualize this request as adding in a 'post session transition'.
> additionally we can think of the count in that exists as the 'pre session transition'.

## Built (2026-12-22)

- **Pre session transition:** the count-in ("Begin in"), as it was.
- **Post session transition** (`components/PostSessionTransition.tsx`), Meditation and Pranayama:
  the end bell rings, the session is logged, and the whole screen (header, ad and tab bar too)
  fades to black over 4 s and holds. Meditation keeps the lotus or candle, still moving. The
  ambient sound, and Ujjayi's ocean breath, play on.
- A touch anywhere brings the regular screen back and ends the sound. That touch presses nothing
  underneath. Putting the app away ends it too.
- Only when the timer runs out. Stop goes straight back, as before. Time spent resting is not
  counted as practice.

Not canon yet: to put to Jarvis after trying it.
