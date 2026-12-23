/**
 * When the nudge shows (what it is for: assets/data/flow-nudge.ts). The screen
 * reports the end of each `breath` and each `poseChange`. After NUDGE_BREATHS the
 * next change of pose picks a flow, and it has the breath after that, whole: in
 * the lotus's place from one in-breath to the next.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { NUDGE_BREATHS } from "@/assets/data/flow-nudge";
import type { MiniFlow } from "@/assets/data/mini-flows";

interface Options {
  /** The pace is running and the lotus is breathing alone. */
  alone: boolean;
  /** The flow to bring in now, given the last one; null for none. */
  pick: (last: string | null) => Promise<MiniFlow | null>;
}

export function useFlowNudge(options: Options) {
  const [nudge, setNudge] = useState<MiniFlow | null>(null);
  const latest = useRef({ ...options, nudge });
  latest.current = { ...options, nudge };
  /** Breaths of the lotus since the last nudge. */
  const breaths = useRef(0);
  const last = useRef<string | null>(null);
  const picking = useRef(false);
  /** Picked, and waiting for the next breath to begin. */
  const due = useRef<MiniFlow | null>(null);

  const clear = useCallback(() => {
    breaths.current = 0;
    due.current = null;
    setNudge(null);
  }, []);

  const breath = useCallback(() => {
    if (!latest.current.alone) return;
    if (latest.current.nudge) return clear(); // it has had its breath
    breaths.current += 1;
    if (!due.current) return;
    last.current = due.current.id;
    setNudge(due.current);
    due.current = null;
  }, [clear]);

  const poseChange = useCallback(() => {
    const { alone, nudge: showing, pick } = latest.current;
    if (!alone || showing || due.current || picking.current || breaths.current < NUDGE_BREATHS) return;
    picking.current = true;
    pick(last.current)
      .catch(() => null)
      .then((flow) => {
        picking.current = false;
        if (!latest.current.alone) return; // stopped or looking at the ring: at a later change
        if (flow) due.current = flow;
        else breaths.current = 0;
      });
  }, []);

  // Stopped, or the ring brought back: the nudge has had its turn. Without one
  // showing, the breaths so far are kept, and the next change of pose picks again.
  useEffect(() => {
    if (options.alone) return;
    due.current = null;
    if (latest.current.nudge) clear();
  }, [options.alone, clear]);

  return { nudge, breath, poseChange, reset: clear };
}
