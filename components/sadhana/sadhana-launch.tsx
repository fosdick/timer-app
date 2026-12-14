/**
 * Launching a Sadhana card from the My Sadhana tab.
 *
 * `launch(card)` fades the tabs to the background colour (first half of
 * SADHANA_FADE_MS), switches to the card's tab underneath, then fades back in
 * (second half). The target screen picks the card up with
 * `useSadhanaRequest`, applies its settings and starts — through its own
 * count-in and start bell — so the session begins as if set up by hand.
 *
 * The request is held here, not passed as route params, because the target
 * screen may not be mounted yet (tabs mount lazily) and must first finish
 * restoring its own saved settings, or that restore would overwrite the card.
 * Screens therefore consume a request only once they say they are `ready`.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { SADHANA_FADE_MS, type SadhanaCard, type SadhanaTab } from "@/assets/data/sadhana";
import { useAppColors } from "@/components/user-preferences-context";

/** Route for each tab a card can launch (files in app/(timer-app)). */
export const SADHANA_ROUTES: Record<SadhanaTab, Href> = {
  breath: "/pranayama",
  yoga: "/yoga",
  meditation: "/meditation",
};

interface Request {
  card: SadhanaCard;
  nonce: number;
}

interface SadhanaLaunch {
  launch: (card: SadhanaCard) => void;
  request: Request | null;
  consume: (nonce: number) => void;
}

const SadhanaLaunchContext = createContext<SadhanaLaunch>({
  launch: () => {},
  request: null,
  consume: () => {},
});

export function SadhanaLaunchProvider({ children }: { children: React.ReactNode }) {
  const c = useAppColors();
  const fade = useRef(new Animated.Value(0)).current;
  const [request, setRequest] = useState<Request | null>(null);
  const busy = useRef(false);

  const launch = useCallback(
    (card: SadhanaCard) => {
      if (busy.current) return; // a second tap mid-fade is ignored
      busy.current = true;
      const half = SADHANA_FADE_MS / 2;
      const ease = Easing.inOut(Easing.quad);
      Animated.timing(fade, { toValue: 1, duration: half, easing: ease, useNativeDriver: true }).start(() => {
        setRequest({ card, nonce: Date.now() });
        router.navigate(SADHANA_ROUTES[card.tab]);
        Animated.timing(fade, { toValue: 0, duration: half, easing: ease, useNativeDriver: true }).start(() => {
          busy.current = false;
        });
      });
    },
    [fade],
  );

  const consume = useCallback((nonce: number) => {
    setRequest((r) => (r && r.nonce === nonce ? null : r));
  }, []);

  const value = useMemo(() => ({ launch, request, consume }), [launch, request, consume]);

  return (
    <SadhanaLaunchContext.Provider value={value}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: c.backgroundColor, opacity: fade }]}
      />
    </SadhanaLaunchContext.Provider>
  );
}

export const useSadhanaLaunch = () => useContext(SadhanaLaunchContext).launch;

/**
 * For a practice screen: when a card for `tab` is waiting, the screen is
 * focused, and it has finished restoring its own settings (`ready`), hand the
 * card to `apply` exactly once.
 */
export function useSadhanaRequest<T extends SadhanaTab>(
  tab: T,
  ready: boolean,
  apply: (card: Extract<SadhanaCard, { tab: T }>) => void,
) {
  const { request, consume } = useContext(SadhanaLaunchContext);
  // Focus tracked with useFocusEffect, like the screens' own stop-on-blur, so
  // this works anywhere they do (including their smoke tests).
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    if (!request || request.card.tab !== tab || !ready || !focused) return;
    consume(request.nonce);
    applyRef.current(request.card as Extract<SadhanaCard, { tab: T }>);
  }, [request, tab, ready, focused, consume]);
}
