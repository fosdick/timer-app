import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, AppState, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { usePathname, useRouter, type Href } from "expo-router";
import { DisplayAdsContext } from "@/components/display-ads-context";
import { SCREENSHOT_MODE } from "@/constants/screenshot-mode";
import { useBreathTheme, type BreathTheme } from "@/components/breath/breath-theme";
import { fixedColors, type Accent } from "@/assets/theme/accent";
import { useAccent } from "@/components/user-preferences-context";
import { PROMO_SHOW_MS, shouldShowPromo } from "@/assets/data/remove-ads-promo";

const SLIDE_MS = 260;
const HIDDEN_Y = -120;

/**
 * Slides in at the top of a tab, stays 10 s, slides away: once on each tab
 * every time the app is opened (a launch, or a return from the background).
 * A tap opens App Settings, where the Remove Ads purchase and the promo code
 * live; × closes it early. Never shown to anyone without ads. The rule is
 * shouldShowPromo (assets/data/remove-ads-promo.ts). Drawn on the accent's
 * track colour with a bright border, so it stands out from the dark ground.
 */
export function RemoveAdsPromo() {
  const { displayAds, adsResolved } = useContext(DisplayAdsContext);
  const router = useRouter();
  const t = useBreathTheme();
  const accent = useAccent();
  const styles = useMemo(() => makeStyles(t, accent), [t, accent]);
  const pathname = usePathname();
  const y = useRef(new Animated.Value(HIDDEN_Y)).current;
  // Tabs it has shown on since the app was last opened.
  const shownOn = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [visible, setVisible] = useState(false);
  // Bumped on each return from the background: a new "open".
  const [opens, setOpens] = useState(0);

  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    Animated.timing(y, { toValue: HIDDEN_Y, duration: SLIDE_MS, useNativeDriver: true }).start(() =>
      setVisible(false),
    );
  };

  // Back from the background counts as opening the app again. ("inactive",
  // e.g. pulling down Control Centre, does not.)
  useEffect(() => {
    let prev = AppState.currentState;
    const sub = AppState.addEventListener("change", (next) => {
      if (prev === "background" && next === "active") {
        shownOn.current = [];
        setOpens((n) => n + 1);
      }
      prev = next;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    // Up already: the tab it is showing over counts as shown.
    if (visible) {
      if (!shownOn.current.includes(pathname)) shownOn.current.push(pathname);
      return;
    }
    if (
      !shouldShowPromo({
        adsResolved,
        displayAds,
        screenshotMode: SCREENSHOT_MODE,
        pathname,
        shownOn: shownOn.current,
      })
    )
      return;
    shownOn.current.push(pathname);
    setVisible(true);
    y.setValue(HIDDEN_Y);
    Animated.timing(y, { toValue: 0, duration: SLIDE_MS, useNativeDriver: true }).start();
    timer.current = setTimeout(hide, SLIDE_MS + PROMO_SHOW_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hide is stable in effect
  }, [adsResolved, displayAds, pathname, opens, visible]);

  // Ads removed while it is up (a purchase, a promo code): go at once.
  useEffect(() => {
    if (visible && !displayAds) setVisible(false);
  }, [visible, displayAds]);

  if (!visible) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, { transform: [{ translateY: y }] }]}
    >
      <View style={styles.card}>
        <TouchableOpacity
          testID="remove-ads-promo"
          style={styles.body}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Remove the ads. Opens App Settings."
          onPress={() => {
            hide();
            router.navigate("/settings" as Href);
          }}
        >
          <Text style={styles.title}>Practice without ads</Text>
          <Text style={styles.line}>Remove them for good in App Settings ›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="remove-ads-promo-close"
          style={styles.close}
          onPress={hide}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={styles.closeText}>×</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const makeStyles = (t: BreathTheme, accent: Accent) =>
  StyleSheet.create({
    wrap: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: t.space.sm, paddingTop: t.space.xs },
    card: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: accent.track,
      borderWidth: 1.5,
      borderColor: accent.bright,
      borderRadius: t.radius,
      shadowColor: "#000",
      shadowOpacity: 0.5,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    body: { flex: 1, paddingVertical: t.space.sm, paddingLeft: t.space.md },
    title: { color: fixedColors.ink, fontSize: 17, fontWeight: "700" },
    line: { color: accent.bright, fontSize: 14, marginTop: 2 },
    close: { paddingHorizontal: t.space.md, paddingVertical: t.space.sm },
    closeText: { color: fixedColors.ink, fontSize: 22, lineHeight: 24 },
  });
