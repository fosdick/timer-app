/** Which mini flows are complete today. Kept on the phone; clears at midnight. */
import { useCallback, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  markMiniFlowDone,
  MINI_FLOWS_DONE_KEY,
  parseMiniFlowsDone,
  type MiniFlowsDone,
} from "@/assets/data/mini-flows";
import { localDateOf } from "@/assets/data/practice-log";
import { getData, storeData } from "@/assets/utils/persistent-storage";

const today = () => localDateOf(new Date());

export function useMiniFlowsDone(): { counts: Record<string, number>; markDone: (flowId: string) => void } {
  const [done, setDone] = useState<MiniFlowsDone>(() => parseMiniFlowsDone(null, today()));

  useFocusEffect(
    useCallback(() => {
      const load = () => void getData(MINI_FLOWS_DONE_KEY).then((raw: unknown) => setDone(parseMiniFlowsDone(raw, today())));
      load();
      const sub = AppState.addEventListener("change", (s) => s === "active" && load());
      return () => sub.remove();
    }, []),
  );

  const markDone = useCallback((flowId: string) => {
    void getData(MINI_FLOWS_DONE_KEY).then((raw: unknown) => {
      const next = markMiniFlowDone(parseMiniFlowsDone(raw, today()), flowId, today());
      setDone(next);
      return storeData(MINI_FLOWS_DONE_KEY, next);
    });
  }, []);

  return { counts: done.counts, markDone };
}
