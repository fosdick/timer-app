/**
 * Calls `onLog` with the practice history now and whenever it may have changed,
 * while the screen is in focus: a session logged, stopped or deleted, and the
 * app coming back to the front (the day may have turned).
 */
import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

import type { PracticeLog } from "@/assets/data/practice-log";
import { loadPracticeHistory, subscribePracticeLog } from "@/assets/utils/use-session-log";

/** `onLog` must be stable (useCallback, or a state setter). */
export function usePracticeHistory(onLog: (log: PracticeLog) => void): void {
  useFocusEffect(
    useCallback(() => {
      let live = true;
      const reload = () => {
        loadPracticeHistory()
          .then((log) => {
            if (live) onLog(log);
          })
          .catch(() => undefined);
      };
      reload();
      const unsubscribe = subscribePracticeLog(reload);
      const app = AppState.addEventListener("change", (s) => {
        if (s === "active") reload();
      });
      return () => {
        live = false;
        unsubscribe();
        app.remove();
      };
    }, [onLog]),
  );
}
