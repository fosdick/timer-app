# Guided practice: voice, app timers and short how-tos

## In Jarvis's words (2026-12-23)

> i have a new audio recording of a guided meditation. i'd like to process it and brainstorm how
> something like this can fit into the timer app. additionally i'd like to think about creating
> some instructional screen recordings as we talked about to educate about all the new features
> i'm adding.

After listening to the recording:

> it's not polished but surprisingly good. and yes i do have recorded music, my voice and the
> timer app sound cues all playing in the same room. that ambience works pretty well. the built in
> macbook mic is not the best. clearly.

> this app is not indented for users to record there own options. or limited.

> I want to treat the instructions as short meditations. a beginner may find 3 minutes very
> difficult. so if you work in the how to with the touches needed on the app they may preform, for
> instance, 2 rounds of Nadi Shodhana, which is a big ask for a first timer.

> back to your idea of stacking and transitioning between tabs as a meditation flow. [...]
> currently there are demo videos linked user app settings to youtube video. a new user is
> unlikely to find that content. i do image re-purposing this content and creating some ways to
> inform users how to find the 'how to' docs.

## The first recording

`sound-lab/sounds-inbox/guided-01.m4a` (27 min), with its transcript and timeline beside it in
`guided-01-transcript.md`. It is a whole practice, three app timers in a row with the voice
between them: welcome → Nadi Shodhana (8-4-8-4, about 4 min) → settling → Om Namah Shivaya, one
mala → Vagus, 5 min → closing.

## What Jarvis has said it should be

- Practices come from Jarvis. Users recording their own is out of scope, or very limited.
- The room is part of the sound: voice, music and app cues heard together. The microphone is what
  needs improving.
- **A how-to is a short meditation.** It teaches the touches while the person does a small, real
  practice. The size is a beginner's: 3 minutes may already be hard.
- A longer guided practice moves through the tabs as one flow.
- How-tos have to be easy for a new user to find.

## Today

- `components/support.tsx`: three YouTube buttons (Overview, Pranayama, Yoga) under "Demo Videos"
  in the settings. Nothing on Meditation or Sadhana.
- Nothing moves from one practice to the next by itself. The post session transition (black
  screen, ambience playing on) is built: [session-transitions.md](session-transitions.md).

## Suggestions (Claude, not decided)

1. **One engine, two sizes.** A guided practice is a list of steps: a voice clip, or an app timer
   with its settings. A how-to is one or two steps; the 27-minute practice is about six.
2. **First how-to: two rounds of Nadi Shodhana**, about a minute and a half of breathing at the
   app's 10-2-10-2, with a gentler count worth trying. The voice asks for a touch, the control it
   means glows, and the app waits for it.
3. **"First sit" circle on the sphere** for a new user, which steps back once done.
4. **A small "?" on each tab** opens that tab's how-to. The YouTube links stay as "watch instead".
5. **A how-to can always be stopped with no sense of failing**, and ends by offering to save the
   practice to Sadhana.
6. **Fade between steps, not a visible tab change.** The post session transition's black screen
   covers the move.
7. **Keep the room, but record in layers.** Play the music and cues in the room if it helps the
   practice, and also take one voice pass without the app, so its live cues don't double up.

First how-to, drafted: [how-to-nadi-shodhana.md](how-to-nadi-shodhana.md).

## Open questions

- Fixed lengths, or voice lines without numbers? guided-01 says "about four minutes", "a mala",
  "five to seven minutes".
- Is the music something Jarvis may ship (own recording or licensed)?
- Does a how-to count as practice? At 5 minutes for an Abhyasa day, a short one would not on
  its own.
- Where a flow crosses tabs, does it show each tab's screen, or one quiet screen throughout?

## Status

Talking it through. Not a go.
