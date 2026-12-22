# My Sadhana: today's practice list

## In Jarvis's words (2026-12-20)

> Adding a thing called 'My Sadhana'. the concept here is that the user sits down in the morning
> with the app and makes a bit of a list of what they would like to practice that day.
> we can iterate on this as it's a bigger feature. what happens is the my sadhanan circle is
> dragged to the center and it becomes a type of bucket that the user can then drag in other
> circles. for instance, a regular practice for me is a 20min slow vynasna flow, followed by a
> long hatha session and then 2-3 types of pranayama. it should be limited to existing 'book
> marked' circles.

## What it means

- A new circle on the Sadhana sphere: **My Sadhana**.
- Brought to the centre, it becomes a **bucket**: you drag other circles into it to build
  today's list, in order.
- Only existing saved Sadhana cards ("bookmarked" circles) can go in. No new setups made
  inside the bucket.
- The morning ritual: sit down, make the list, then practise.

Jarvis's example list: 20 min slow Vinyasa flow → long Hatha → 2–3 pranayama.

## Open questions

Building the list
1. Order: is the list in the order you drag the circles in, and can you reorder it?
2. Can the same card go in twice (e.g. the same pranayama morning and evening)?
3. Taking a card out: drag it back out, or tap an ×?
4. Does the drag-in work like the pencil today (carry it onto the target circle), or the other
   way (drag My Sadhana onto cards)?

Using the list
5. When you start: does it run the whole list in sequence (finish Vinyasa, then Hatha starts),
   or is it a checklist where you tap each one to start it?
6. Between items: a pause, a bell, or a "next up" screen?
7. Ticking off: does a finished item show as done in the bucket?

The day
8. Does the list clear at midnight, or carry over until you change it?
9. Can you save a list as a template ("my weekday sadhana") to reuse, or is it fresh each
   morning by design?
10. Does finishing the whole list mean anything (counts toward goals, Abhyasa)?

Shape
11. On the sphere, what does My Sadhana look like with items in it (small circles inside, a
    count, a list)?

## Claude's suggestions (2026-12-20, for Jarvis to take or change)

Not decided; a starting point so the talk can be quick. A first version could be small and
grow:

1. **Order** is the order you drag them in; reorder later (v2).
2. **Twice:** yes, the same card can go in twice.
3. **Taking one out:** drag it back out of the bucket.
4. **Drag:** carry a circle onto My Sadhana while it sits at the centre (like the pencil today).
5. **Running it: a checklist first.** Tap the next item to start it; it ticks off when its
   session logs. A play-through sequence (Vinyasa ends → Hatha starts) is v2: it touches all
   three tabs' timers.
6. **Between items:** the checklist itself is the pause; no extra bell in v1.
7. **Done items** show ticked in the bucket.
8. **The day:** the list clears at midnight; ticks clear with it.
9. **Templates:** not in v1. Yesterday's list offered as a one-tap "same as yesterday" could
   come first, as it is the cheapest form of a template.
10. **Counting:** each item's session already counts toward goals and Abhyasa; finishing the
    whole list adds nothing extra in v1.
11. **On the sphere:** My Sadhana shows small dots around its rim, one per item, filled when
    done; at the centre it opens the list.

## Decided (2026-12-20)

Jarvis: "checklist for v1, list stays until i change it." The other suggestions above were taken
as written ("good work, you did a great job interpreting my request! please continue moving
foward"), with two changes:

- **The list stays until you change it** (not cleared at midnight). The ticks are today's: an
  item is ticked when a session started from its card is logged today, so they clear at
  midnight on their own while the list stays. With the list kept, "same as yesterday" is not
  needed.
- **Adding:** long-press a circle to lift it, carry it onto My Sadhana, let go. A quick drag
  still turns the sphere, and a long-press let go without moving does nothing (no accidental
  start).
- **Running it:** a checklist. My Sadhana at the centre, tapped, opens the list; tap an item to
  begin it. Done items show ticked; finishing the list adds nothing extra.
- **Taking one out:** drag its row sideways out of the list. There is also Clear list.
- My Sadhana is a fixed circle like Goals and Abhyasa: always there, not editable, one only.
- On the sphere: one dot per item around its rim, filled when done.

v2 candidates: play the list straight through; reorder.

## Built (2026-12-20, `dev-my-sadhana`)

- `assets/data/my-sadhana.ts` (pure, tested): the list, repeats, prune deleted cards, which
  items are done today. A card in the list twice needs two sessions today.
- The circle on the sphere (`SadhanaSphere.tsx`): long-press a circle (450 ms, without moving)
  to lift it; it rides above the finger; let go on My Sadhana to add it. The globe holds still
  after a drop so several can be added in a row. Rim dots, filled when done.
- The checklist (`MySadhanaDialog.tsx`): tap to begin (Next / Begin / Again), drag a row aside
  to take it out, Clear list. VoiceOver: a My Sadhana row, and "Add to My Sadhana" on each card.
- Ticks count a practice stopped but not yet logged: Stop pauses on Pranayama and Meditation,
  and the session is logged only when it closes (reset, 10 idle minutes), so the open session
  counts too (`loadOpenSessions`).
- Simulator-tested: add (twice in a row), take out, begin from the list, tick on return, "All
  done today", the list kept across a reinstall.

## Correction (2026-12-20, after the phone build)

> one correction. the user can not drag circle to the my sadhana circle unless they are in
> view. update so that the my sadhana circle sticks to the center when tap, use double tap to
> open. then once my sadhana is stuck to the middle the larger sphere will orbit as regular to
> move other circles into view. to release the my sadhana the user presses and holds and then
> drags it free back into the orbit.

- Tap My Sadhana: it glides to the centre and **sticks** there (pinned), drawn above the sphere.
- While it is pinned the sphere turns as usual behind it (drag, fling, drift), bringing other
  circles into view to long-press and drop in. Tapping another circle does nothing then (it
  would only glide behind My Sadhana); the sphere does not settle on a card while pinned.
- **Double-tap** My Sadhana to open the checklist (a single tap no longer opens it).
- **Release:** press and hold My Sadhana until it lifts, drag it out past its own edge and let
  go; it goes back to its place on the sphere. Let go inside its edge and it stays pinned.

Built the same evening on `dev-my-sadhana` and simulator-tested: tap to pin, the sphere turns
behind it, long-press and drop in while pinned, double-tap opens, hold and drag out releases.

## Enhancements (2026-12-20, late)

> when the my sadhana circle is stuck to the center have the other circles pass over so they
> are visible. For the circles inside my sadhana, make then large enough for 2 or 3 letter
> abrevation so the user knows what's in the my sadhana. give the my sadhana circle a gradient
> fill. so it's easy to find. also let's color code the 3 types of practice circles to match
> the goals rings.

- Pinned My Sadhana sits mid-globe: circles on the near half pass over it, the far half behind.
  A long-press on a circle passing over it lifts that circle (to drop in); a tap or double-tap
  still reaches My Sadhana.
- Rim circles carry a 2–3 letter tag (Nadi Shodhana → NS, Vagus Tone Reset → VTR, Hatha → Hat),
  ringed in the item's discipline colour, filled when done today; plain dots when the circle is
  small, far back on the sphere.
- Gold radial gradient fill (gold because every other colour on the sphere already means
  something), dark text on it; it fades less round the back of the sphere.
- Practice circles: discipline-colour border and a solid tint of it; the list's ticks match.

Ratified 2026-12-21 ("Yes, ratify both"): amendment to canon 19, and canon 20 (discipline colours on the sphere).

## Trial: other circles stay tappable while it is pinned (2026-12-22)

> if the my sadhana is stuck in the center let's allow the other circles to keep their tap feature
> working. so for instance if goals is centered tapping will open goals. almost like the my sadhana
> could be there all the time. currious how this will work in practice so let's try it but make sure
> we can roll back if needed.

- Tap a circle: it comes forward, over My Sadhana. Tap it again there: it opens or begins.
- Turn the sphere to uncover My Sadhana. Double-tap, drop-in and hold-to-release are unchanged.
- To roll back: `PINNED_TAPS = false` in `components/sadhana/SadhanaSphere.tsx`. Not canon yet.

## Status

Built for v1. Canon 19, ratified 2026-12-20.
