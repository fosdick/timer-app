/**
 * The nudge: while only a pace is running, the lotus breathes alone, and every
 * so often a flow you meant to do today takes its place for one breath.
 *
 * Jarvis, 2026-12-23: "after x times of the lotus expand/contract bring in one
 * of the flows listed in my sadhana (if no flow exists skip this nudge feature)";
 * "use 24 breaths and it's okay to repeat if it's undone."; "revise so that the
 * flow icon REPLACES the lotus and expands and contracts for one cycle".
 *
 * Pure logic (tested in __tests__/flow-nudge.test.ts).
 */

/** Breaths of the lotus alone before a flow comes in (the first breath after the next change of pose). */
export const NUDGE_BREATHS = 24;

/**
 * The flows in My Sadhana still to do today, in the list's order, each once.
 * `ticked` is the checklist as shown; `counts` is the flows finished today, which
 * knows about the practice still underway. A flow listed twice wants doing twice.
 */
export function flowsToDo(
  items: readonly string[],
  ticked: readonly boolean[],
  flowOf: (cardId: string) => string | undefined,
  counts: Readonly<Record<string, number>>,
): string[] {
  const flows = items.map(flowOf);
  const unique = [...new Set(flows)].filter((f): f is string => f !== undefined);
  return unique.filter((flow) => {
    const listed = flows.filter((f) => f === flow).length;
    const done = flows.filter((f, i) => f === flow && ticked[i]).length;
    return listed > Math.max(done, counts[flow] ?? 0);
  });
}

/** Whose turn it is: the one after the last nudge, round and round; null when none are left. */
export function nextNudge(toDo: readonly string[], last: string | null): string | null {
  if (toDo.length === 0) return null;
  return toDo[(last === null ? 0 : toDo.indexOf(last) + 1) % toDo.length];
}
