/**
 * My Sadhana: the list of what you mean to practise, made from your saved
 * Sadhana cards (docs/ideas/my-sadhana.md).
 *
 * Jarvis, 2026-12-20: "the user sits down in the morning with the app and
 * makes a bit of a list of what they would like to practice that day";
 * "checklist for v1, list stays until i change it."
 *
 * - The list is card ids, in the order they were added. The same card may go
 *   in more than once (the same pranayama morning and evening).
 * - The list stays until you change it. The ticks are today's: an item is
 *   ticked when a session started from its card is logged today, or its mini
 *   flow was completed today, so they clear at midnight on their own.
 * - A card deleted from Sadhana drops out of the list.
 *
 * Pure logic (tested in __tests__/my-sadhana.test.ts); storage and the dialog
 * live in components/sadhana/.
 */
import { FLOW_COUNT } from "./mini-flows";
import type { PracticeLog } from "./practice-log";

export const MY_SADHANA_KEY = "my_sadhana";
/** The most items the list holds: a long morning, with room to spare. */
export const MAX_MY_SADHANA = 12;

export interface MySadhanaList {
  v: 1;
  /** Card ids, in order; repeats allowed. */
  items: string[];
}

export const emptyMySadhana = (): MySadhanaList => ({ v: 1, items: [] });

/** Whatever storage holds, as a list; anything unrecognised is an empty list. */
export function parseMySadhana(raw: unknown): MySadhanaList {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as MySadhanaList).items)) return emptyMySadhana();
  const items = (raw as MySadhanaList).items.filter((x): x is string => typeof x === "string" && x.length > 0);
  return { v: 1, items: items.slice(0, MAX_MY_SADHANA) };
}

/** Add a card at the end. Unchanged when the list is full. */
export function addToMySadhana(list: MySadhanaList, cardId: string): MySadhanaList {
  if (!cardId || list.items.length >= MAX_MY_SADHANA) return list;
  return { v: 1, items: [...list.items, cardId] };
}

/** Take out the item at `index` (one of a repeated card, not all of them). */
export function removeFromMySadhana(list: MySadhanaList, index: number): MySadhanaList {
  if (index < 0 || index >= list.items.length) return list;
  return { v: 1, items: list.items.filter((_, i) => i !== index) };
}

/**
 * Move the item at `from` to `to` (drag to reorder in the checklist). User,
 * 2026-12-21: "it's nice to arrange them in the order i want to do them in.
 * it's nice as a part of setting up the intention, building the flow in order."
 */
export function moveInMySadhana(list: MySadhanaList, from: number, to: number): MySadhanaList {
  const n = list.items.length;
  if (from < 0 || from >= n || to < 0 || to >= n || from === to) return list;
  const items = [...list.items];
  const [moved] = items.splice(from, 1);
  items.splice(to, 0, moved);
  return { v: 1, items };
}

/** The list without cards that no longer exist. */
export function pruneMySadhana(list: MySadhanaList, cardIds: readonly string[]): MySadhanaList {
  const known = new Set(cardIds);
  const items = list.items.filter((id) => known.has(id));
  return items.length === list.items.length ? list : { v: 1, items };
}

/**
 * Which items are done today, one flag per item. A card in the list twice
 * needs two sessions today: the first session ticks the first of them.
 *
 * A mini flow's card is also ticked by completing that flow from the ring,
 * inside another practice (Jarvis, 2026-12-22: "Yes, tick both"). `flowOf`
 * gives the flow a card plays, if any. Finishing the flow from its own card is
 * one tick, not two.
 */
export function mySadhanaDone(
  items: readonly string[],
  log: PracticeLog,
  today: string,
  flowOf: (cardId: string) => string | undefined = () => undefined,
): boolean[] {
  const sessions: Record<string, number> = {};
  const flows: Record<string, number> = {};
  for (const s of log.sessions) {
    if (s.localDate !== today) continue;
    if (s.sadhanaId) sessions[s.sadhanaId] = (sessions[s.sadhanaId] ?? 0) + 1;
    const own = s.sadhanaId ? flowOf(s.sadhanaId) : undefined;
    for (const [key, n] of Object.entries(s.counts ?? {})) {
      if (!key.startsWith(FLOW_COUNT)) continue;
      const flow = key.slice(FLOW_COUNT.length);
      flows[flow] = (flows[flow] ?? 0) + (flow === own ? n - 1 : n);
    }
  }
  const take = (from: Record<string, number>, key: string | undefined) => {
    if (!key || !from[key]) return false;
    from[key] -= 1;
    return true;
  };
  return items.map((id) => take(sessions, id) || take(flows, flowOf(id)));
}

/** The flows completed today, in any practice: a stack's small circles fill from these. */
export function flowsDoneToday(log: PracticeLog, today: string): Set<string> {
  const keys = log.sessions.filter((s) => s.localDate === today).flatMap((s) => Object.keys(s.counts ?? {}));
  return new Set(keys.filter((k) => k.startsWith(FLOW_COUNT)).map((k) => k.slice(FLOW_COUNT.length)));
}

/** The first item not yet done today, or -1 when all are (or the list is empty). */
export function mySadhanaNext(done: readonly boolean[]): number {
  return done.indexOf(false);
}

/**
 * A practice's 2–3 letter tag, for the small circles around My Sadhana's rim
 * (Jarvis, 2026-12-20: "large enough for 2 or 3 letter abrevation so the user
 * knows what's in the my sadhana"). Several words: their initials, up to
 * three (Nadi Shodhana → NS, Vagus Tone Reset → VTR). One word: its first
 * three letters (Vinyasa → Vin).
 */
export function abbreviate(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length > 1) {
    return words
      .slice(0, 3)
      .map((w) => w[0].toUpperCase())
      .join("");
  }
  const w = words[0].slice(0, 3);
  return w[0].toUpperCase() + w.slice(1);
}
