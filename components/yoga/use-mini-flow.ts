/**
 * The clock for a mini flow. It counts whole seconds while running, on the same
 * wall-clock second as the Yoga timer, and reports each change and the end.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  nextPose,
  previousPose,
  startMiniFlow,
  tickMiniFlow,
  type MiniFlow,
  type MiniFlowEvent,
  type MiniFlowState,
} from "@/assets/data/mini-flows";

export interface MiniFlowPlayer {
  /** The flow underway (running or stopped), or null. */
  flow: MiniFlow | null;
  state: MiniFlowState | null;
  running: boolean;
  start: (flow: MiniFlow) => void;
  pause: () => void;
  resume: () => void;
  /** Go on to the next pose; from the last one, completes the flow. */
  skip: () => void;
  /** Go back to the start of the pose before. */
  back: () => void;
  /** Put the flow away without completing it. */
  clear: () => void;
}

export function useMiniFlow(on: { change: () => void; done: (flow: MiniFlow) => void }): MiniFlowPlayer {
  const [play, setPlay] = useState<{ flow: MiniFlow; state: MiniFlowState } | null>(null);
  const [running, setRunning] = useState(false);
  const onRef = useRef(on);
  onRef.current = on;

  const clear = useCallback(() => {
    setPlay(null);
    setRunning(false);
  }, []);

  const go = (flow: MiniFlow, r: { state: MiniFlowState; event: MiniFlowEvent }) => {
    if (r.event === "done") {
      clear();
      onRef.current.done(flow);
      return;
    }
    setPlay({ flow, state: r.state });
    if (r.event === "change") onRef.current.change();
  };

  useEffect(() => {
    if (!running || !play) return;
    const id = setTimeout(() => go(play.flow, tickMiniFlow(play.flow, play.state)), 1000 - (Date.now() % 1000));
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one tick per state; `go` reads the latest callbacks by ref
  }, [running, play]);

  return {
    flow: play?.flow ?? null,
    state: play?.state ?? null,
    running: running && play !== null,
    start: useCallback((flow: MiniFlow) => {
      setPlay({ flow, state: startMiniFlow(flow) });
      setRunning(true);
    }, []),
    pause: useCallback(() => setRunning(false), []),
    resume: useCallback(() => setRunning(true), []),
    skip: () => {
      if (play) go(play.flow, nextPose(play.flow, play.state));
    },
    back: () => {
      if (play) go(play.flow, { state: previousPose(play.flow, play.state), event: "change" });
    },
    clear,
  };
}
