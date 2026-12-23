import AsyncStorage from "@react-native-async-storage/async-storage";
type storageData = {
  key?: string;
  numberRounds?: number;
  workoutTime?: number;
  restTime?: number;
  yogaIntervalTime?: number;
  beatInterval?: number;
  beatCount?: number;
  totalTime?: number;
  yogaTotalInterval?: number;
  selectedFlowId?: string;
  durationMultiplier?: number;
  removeAds?: boolean;
  appUserId?: string;
  message?: string;
  // Timer settings panel (durations, toggle, and sound selection)
  transitionPauseMs?: number;
  halfMarkPauseMs?: number;
  halfMarkEnabled?: boolean;
  transitionSound?: string;
  halfMarkSound?: string;
  /** Yoga: the breath sound looped for the session (yoga-breath-sounds.ts). */
  breathSound?: string;
  // Pranayama: looping sound bed during long holds (Antara/Bahya Kumbhaka)
  holdAmbience?: string;
  // Breath timer (new pranayama)
  breathPatternId?: string;
  breathTotalSec?: number;
  /** Legacy global sound ids — read only to migrate to the per-pattern maps below. */
  breathAmbience?: string;
  breathClick?: string;
  /** Downbeat snap sound id (uses the click-sound catalog for now). */
  breathDownbeat?: string;
  /** Per-pattern sound ids, keyed by pattern id (like breathCustomCounts). */
  /** Session length in seconds, keyed by breath pattern id. breathTotalSec above
   *  stays as the fallback for any pattern with no entry (upgrade path). */
  breathTotalByPattern?: Record<string, number>;
  breathClickByPattern?: Record<string, string>;
  breathDownbeatByPattern?: Record<string, string>;
  breathAmbienceByPattern?: Record<string, string>;
  /** Per-pattern user-edited counts, keyed by pattern id. */
  breathCustomCounts?: Record<
    string,
    { inhale: number; holdIn: number; exhale: number; holdOut: number }
  >;
  // User Preferences page (see components/user-preferences-context.tsx)
  autoCorrectExhaleEnd?: boolean;
  /** Per-pattern downbeat-snap enablement, keyed by pattern id. */
  downbeatByPattern?: Record<string, boolean>;
  /** Goals already celebrated this week, and the week (its Monday): GoalsReward.tsx. */
  goalsSeenMet?: { week: string; kinds: string[] } | string[];
  /** Mini flows completed today, by flow id: the record is assets/data/mini-flows.ts. */
  counts?: Record<string, number>;
};
const storeData = async (key: string, value: Partial<storageData>) => {
  try {
    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(key, jsonValue);
  } catch {
    // saving error
  }
};
const getData = async (key: string | undefined) => {
  if (key) {
    try {
      const jsonValue = await AsyncStorage.getItem(key);
      return jsonValue != null ? JSON.parse(jsonValue) : null;
    } catch {
      // error reading value
    }
  }
};

export { storeData, getData };
