import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { DisplayAdsContext } from "@/components/display-ads-context";
import { SCREENSHOT_MODE } from "@/constants/screenshot-mode";
import { useBreathTheme, type BreathTheme } from "@/components/breath/breath-theme";
import { fixedColors } from "@/assets/theme/accent";
import { PROMO_SHOW_MS, shouldShowPromo } from "@/assets/data/remove-ads-promo";

const SLIDE_MS = 260;
const HIDDEN_Y = -120;

/**
 * Slides in at the top of the tabs when the app opens, stays 5 s, slides away.
 * A tap opens App Settings, where the Remove Ads purchase and the promo code
 * live; × closes it early. Never shown to anyone without ads. The rule is
 * shouldShowPromo (assets/data/remove-ads-promo.ts).
 */
export function RemoveAdsPromo() {
  const { displayAds, adsResolved } = useContext(DisplayAdsContext);
  const router = useRouter();
  const t = useBreathTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const y = useRef(new Animated.Value(HIDDEN_Y)).current;
  const shown = useRef(false);
  const [visible, setVisible] = useState(false);

  const hide = () => {
    Animated.timing(y, { toValue: HIDDEN_Y, duration: SLIDE_MS, useNativeDriver: true }).start(() =>
      setVisible(false),
    );
  };

  useEffect(() => {
    if (
      !shouldShowPromo({
        adsResolved,
        displayAds,
        screenshotMode: SCREENSHOT_MODE,
        alreadyShown: shown.current,
      })
    )
      return;
    shown.current = true;
    setVisible(true);
    Animated.timing(y, { toValue: 0, duration: SLIDE_MS, useNativeDriver: true }).start();
    const id = setTimeout(hide, SLIDE_MS + PROMO_SHOW_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the checks resolve
  }, [adsResolved, displayAds]);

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

const makeStyles = (t: BreathTheme) =>
  StyleSheet.create({
    wrap: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: t.space.sm, paddingTop: t.space.xs },
    card: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: t.radius,
      shadowColor: "#000",
      shadowOpacity: 0.5,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    body: { flex: 1, paddingVertical: t.space.sm, paddingLeft: t.space.md },
    title: { color: fixedColors.ink, fontSize: 16, fontWeight: "600" },
    line: { color: t.muted, fontSize: 13, marginTop: 2 },
    close: { paddingHorizontal: t.space.md, paddingVertical: t.space.sm },
    closeText: { color: t.muted, fontSize: 22, lineHeight: 24 },
  });
