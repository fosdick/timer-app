/**
 * Your saved Sadhana cards: the circles on the sphere.
 *
 * Pure list logic (tested); storage and React live in
 * components/sadhana/sadhana-cards.tsx.
 *
 * - First run: the list starts as the starter cards. From then on they are
 *   ordinary cards that can be renamed or deleted like any other.
 * - A starter added in a later version (Ujjayi Flow) is added once to an
 *   existing list, at the end. The list remembers which starters it has been
 *   offered, so one you delete stays deleted.
 * - Save to Sadhana (the bookmark on each tab) adds the tab's current setup as
 *   a new card.
 * - Deleting a card removes its circle only. Practice history keeps the card's
 *   name on its past sessions.
 */
import { cardFlow, FORMER_STARTER_NAMES, stackDrop, STARTER_SADHANA, type SadhanaCard } from "./sadhana";

export const SADHANA_CARDS_KEY = "sadhana_cards";
export const MAX_NAME_LENGTH = 40;
export const MAX_CARDS = 60;

export interface SadhanaList {
  v: 1;
  cards: SadhanaCard[];
  /** Starter ids this list has been offered. Missing on lists from before. */
  offered?: string[];
}

/** The starters every list saved before `offered` existed was given. */
const FIRST_STARTERS = ["cacao", "vagus-tone-reset", "nadi-shodhana"];

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const optStr = (v: unknown) => v === undefined || typeof v === "string";
const optNum = (v: unknown) => v === undefined || isNum(v);

/** Whether a stored value is a card this version can launch. */
export function isValidCard(c: unknown): c is SadhanaCard {
  if (!c || typeof c !== "object") return false;
  const card = c as Record<string, unknown>;
  if (typeof card.id !== "string" || !card.id || typeof card.name !== "string") return false;
  switch (card.tab) {
    case "yoga": {
      const y = card.yoga as Record<string, unknown> | undefined;
      return !!y && isNum(y.holdSec) && isNum(y.transitionPauseMs) && isNum(y.halfMarkPauseMs) &&
        typeof y.halfMarkEnabled === "boolean" &&
        optStr(y.transitionSound) && optStr(y.halfMarkSound) && optStr(y.breathSound) && optStr(y.paceId) && optStr(y.flowId) &&
        (y.flowIds === undefined || (Array.isArray(y.flowIds) && y.flowIds.every((f) => typeof f === "string")));
    }
    case "meditation": {
      const m = card.meditation as Record<string, unknown> | undefined;
      return !!m && typeof m.typeId === "string" && isNum(m.totalSec) && optStr(m.mantraId) && optNum(m.malas);
    }
    case "breath": {
      const b = card.breath as Record<string, unknown> | undefined;
      return !!b && typeof b.patternId === "string" && isNum(b.inhale) && isNum(b.holdIn) &&
        isNum(b.exhale) && isNum(b.holdOut) && isNum(b.rounds) &&
        (b.totalSec === undefined || isNum(b.totalSec));
    }
    default:
      return false;
  }
}

/**
 * A stored starter brought up to date: a former name becomes the current one
 * (Cacao → Hatha), and a yoga starter gets its pace link. Anything the user
 * changed is left alone.
 */
function updateStarter(card: SadhanaCard): SadhanaCard {
  const starter = STARTER_SADHANA.find((s) => s.id === card.id);
  if (!starter || starter.tab !== card.tab) return card;
  let next = card;
  if (FORMER_STARTER_NAMES[card.id]?.includes(card.name)) next = { ...next, name: starter.name };
  if (next.tab === "yoga" && starter.tab === "yoga" && starter.yoga.paceId && next.yoga.paceId === undefined) {
    next = { ...next, yoga: { ...next.yoga, paceId: starter.yoga.paceId } };
  }
  return next;
}

/** The list as first seen: the starter cards. */
export function starterList(): SadhanaList {
  return { v: 1, cards: STARTER_SADHANA.map((c) => ({ ...c })), offered: STARTER_SADHANA.map((c) => c.id) };
}

/**
 * Whatever storage holds, as a list. Nothing stored yet means the starters;
 * a stored list (even an empty one: everything deleted) is kept as is, minus
 * any card this version cannot read, plus any starter it has not been offered.
 */
export function parseSadhanaList(raw: unknown): SadhanaList {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as SadhanaList).cards)) return starterList();
  const seen = new Set<string>();
  const cards = (raw as SadhanaList).cards.filter((c) => {
    if (!isValidCard(c) || seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  }).map(updateStarter);
  const stored = (raw as SadhanaList).offered;
  const offered = new Set(
    Array.isArray(stored) ? stored.filter((x): x is string => typeof x === "string") : FIRST_STARTERS,
  );
  for (const starter of STARTER_SADHANA) {
    if (offered.has(starter.id)) continue;
    offered.add(starter.id);
    if (!seen.has(starter.id) && cards.length < MAX_CARDS) cards.push({ ...starter });
  }
  return { v: 1, cards, offered: [...offered] };
}

/** A name trimmed and capped, or null when there is nothing left of it. */
export function cleanName(name: string): string | null {
  const n = name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  return n ? n : null;
}

/** A fresh id for a card saved at `nowMs`, unlike any id already in the list. */
export function newCardId(list: SadhanaList, tab: SadhanaCard["tab"], nowMs: number): string {
  let id = `${tab}-${nowMs.toString(36)}`;
  for (let n = 2; list.cards.some((c) => c.id === id); n++) id = `${tab}-${nowMs.toString(36)}-${n}`;
  return id;
}

export type NewCard =
  | { name: string; tab: "yoga"; yoga: Extract<SadhanaCard, { tab: "yoga" }>["yoga"] }
  | { name: string; tab: "meditation"; meditation: Extract<SadhanaCard, { tab: "meditation" }>["meditation"] }
  | { name: string; tab: "breath"; breath: Extract<SadhanaCard, { tab: "breath" }>["breath"] };

/** Add a card (newest last). Null when the name is empty or the list is full. */
export function addCard(list: SadhanaList, card: NewCard, nowMs: number): { list: SadhanaList; card: SadhanaCard } | null {
  const name = cleanName(card.name);
  if (!name || list.cards.length >= MAX_CARDS) return null;
  const saved = { ...card, name, id: newCardId(list, card.tab, nowMs) } as SadhanaCard;
  return { list: { ...list, cards: [...list.cards, saved] }, card: saved };
}

/**
 * The new stack two flow circles make, unnamed: both flows, over the pace the
 * circle dropped on was saved beside. The two circles stay as they are.
 */
export function newStack(carried: SadhanaCard, onto: SadhanaCard): NewCard | null {
  if (stackDrop(carried, onto) !== "new" || onto.tab !== "yoga") return null;
  const { flowId, ...pace } = onto.yoga;
  return { name: `${onto.name} + ${carried.name}`, tab: "yoga", yoga: { ...pace, flowIds: [flowId!, cardFlow(carried)!.id] } };
}

const setFlows = (list: SadhanaList, id: string, change: (flowIds: string[]) => string[]): SadhanaList => ({
  ...list,
  cards: list.cards.map((c) =>
    c.id === id && c.tab === "yoga" && c.yoga.flowIds ? { ...c, yoga: { ...c.yoga, flowIds: change(c.yoga.flowIds) } } : c,
  ),
});

/** Put a flow in a stack, last. Unchanged if it is there already. */
export const addToStack = (list: SadhanaList, stackId: string, flowId: string): SadhanaList =>
  setFlows(list, stackId, (ids) => (ids.includes(flowId) ? ids : [...ids, flowId]));

/** Take a flow out of a stack. The last one stays: a stack holds something, or is deleted. */
export const takeFromStack = (list: SadhanaList, stackId: string, flowId: string): SadhanaList =>
  setFlows(list, stackId, (ids) => (ids.length > 1 ? ids.filter((f) => f !== flowId) : ids));

/** Rename a card. Unchanged when the id is unknown or the new name is empty. */
export function renameCard(list: SadhanaList, id: string, name: string): SadhanaList {
  const n = cleanName(name);
  if (!n || !list.cards.some((c) => c.id === id)) return list;
  return { ...list, cards: list.cards.map((c) => (c.id === id ? { ...c, name: n } : c)) };
}

/** Remove a card. */
export function removeCard(list: SadhanaList, id: string): SadhanaList {
  return { ...list, cards: list.cards.filter((c) => c.id !== id) };
}
