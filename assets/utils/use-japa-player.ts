import { useCallback, useEffect, useMemo, useRef } from "react";
import { Audio } from "expo-av";

import type { Mantra } from "@/assets/data/japa";
import { CUE_VOLUME, armAudioSession } from "@/assets/utils/sounds";

/**
 * The four takes of a japa mantra, loaded once and kept ready.
 *
 * A chant must start on its beat, every 5.8 s for a whole mala. Loading a file
 * per chant (as the one-shot cues do) would add a variable delay to each one,
 * so the takes are preloaded while Japa is selected and replayed from the start.
 * Pass null when Japa isn't selected: nothing is loaded.
 */
export function useJapaPlayer(mantra: Mantra | null) {
  const sounds = useRef<Audio.Sound[]>([]);

  useEffect(() => {
    if (!mantra) return;
    let cancelled = false;
    const loaded: Audio.Sound[] = [];
    (async () => {
      await armAudioSession();
      for (const take of mantra.takes) {
        try {
          const { sound } = await Audio.Sound.createAsync(take, { volume: CUE_VOLUME });
          loaded.push(sound);
        } catch {
          return; // a take that won't load leaves the mala silent, not crashed
        }
        if (cancelled) break;
      }
      if (!cancelled) sounds.current = loaded;
    })();
    return () => {
      cancelled = true;
      sounds.current = [];
      for (const s of loaded) s.unloadAsync().catch(() => {});
    };
  }, [mantra]);

  /** Plays take i (0-3) from its start. */
  const play = useCallback((i: number) => {
    sounds.current[i]?.replayAsync().catch(() => {});
  }, []);

  /** Silences any take still sounding (Stop, leaving the tab). */
  const stopAll = useCallback(() => {
    for (const s of sounds.current) s.stopAsync().catch(() => {});
  }, []);

  // One object for the life of the screen: callers put it in effect and callback
  // deps, and a new one each render would re-run them (the Meditation tab's
  // leave-the-tab cleanup would stop every sit the moment it began).
  return useMemo(() => ({ play, stopAll }), [play, stopAll]);
}
