import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { Audio } from "expo-av";
import { LinearGradient } from "expo-linear-gradient";
import { TimerPickerModal } from "react-native-timer-picker";

import {
  CHIME_MODES,
  meditationView,
  type ChimeMode,
  type MeditationConfig,
  type MeditationView,
} from "@/assets/data/meditation-core";
import {
  DEFAULT_MEDITATION_SEC,
  DEFAULT_MEDITATION_TYPE,
  MEDITATION_PRESETS,
  MEDITATION_TYPES,
  VAGUS_PULSE_SEC,
  meditationType,
  presetLabel,
  type MeditationTypeId,
} from "@/assets/data/meditation-types";
import {
  DEFAULT_MANTRA,
  MALA,
  MANTRAS,
  MAX_MALAS,
  chantStartSec,
  formatJapaLength,
  getMantra,
  japaPosition,
  japaResumeSec,
  japaTotalSec,
  malasLabel,
  nextChantIndex,
  normalizeMalas,
  takeIndex,
  turnBellSec,
  type MantraId,
} from "@/assets/data/japa";
import { fixedColors } from "@/assets/theme/accent";
import { useAmbience } from "@/assets/utils/use-ambience";
import { useJapaPlayer } from "@/assets/utils/use-japa-player";
import { getTimeParts } from "@/assets/utils/format-time";
import { playEndChime, playStart } from "@/assets/utils/sounds";
import { useSessionLog } from "@/assets/utils/use-session-log";
import { useReportActiveTimer } from "@/components/active-timer-context";
import { PostSessionTransition } from "@/components/PostSessionTransition";
import { useAppStyles, useUserPreferences, useYogaTheme } from "@/components/user-preferences-context";
import { DEFAULT_CLICK_ID, getAmbience, getClickSound } from "@/components/breath/breath-sounds";
import { useBreathTheme, type BreathTheme, formatClock } from "@/components/breath/breath-theme";
import { LotusVisual } from "@/components/breath/LotusVisual";
import { useLayoutTier } from "@/components/breath/use-layout-tier";
import { CandleVisual } from "@/components/meditation/CandleVisual";
import { useSadhanaRequest } from "@/components/sadhana/sadhana-launch";
import { SaveToSadhanaButton } from "@/components/sadhana/SaveToSadhanaButton";

type Visual = "lotus" | "candle";
const VISUALS: { id: Visual; label: string }[] = [
  { id: "lotus", label: "Lotus" },
  { id: "candle", label: "Candle" },
];

const SCREEN_H = Dimensions.get("window").height;
const TICK_MS = 250;
const LOTUS_CLOSED = 0.55;
const LOTUS_OPEN = 1;
/** The lotus opens over 6 s and closes over 6 s — the Vagus pace. */
const LOTUS_HALF_MS = VAGUS_PULSE_SEC * 1000;

/**
 * The meditation tab, framed like Pranayama:
 * - the countdown sits at the top and opens the session-length wheel on tap;
 * - the setup sheet covers the center and slides away on Start;
 * - Start runs the count-in ("Begin in N", from User Preferences), then the start
 *   bell; the end bell sounds when time is up.
 * - Stop pauses, as on Pranayama: Start then carries on at once, with no count-in
 *   and no bell, and the button still reads Start ("let's match meditate with a
 *   resume like pranayama. keep in mind that it never reads resume" — user,
 *   2026-12-17). Choosing a type, mantra, length or mala count starts fresh.
 * - When time is up the sit is over and logged, and the screen fades to black with
 *   only the visual and the ambient sound left, until a touch (PostSessionTransition).
 * While sitting the center is the chosen visual: the lotus, opening over 6 s and
 * closing over 6 s, or a candle flame to gaze at (trataka).
 *
 * Japa is the one type with its own length: the mantra sets it (108 chants), so
 * the top shows the count ("54 / 108", always on) over the time left, and the
 * length presets give way to the mantra choice. See assets/data/japa.ts.
 */
export default function MeditationScreen() {
  const t = useBreathTheme();
  const styles = useMemo(() => makeStyles(t), [t]);
  const tier = useLayoutTier();
  const { typography } = useYogaTheme();
  const { screen: screenStyles, picker: pickerStyles } = useAppStyles();
  const { prefs } = useUserPreferences();

  const [typeId, setTypeId] = useState<MeditationTypeId>(DEFAULT_MEDITATION_TYPE);
  const [mantraId, setMantraId] = useState<MantraId>(DEFAULT_MANTRA);
  const [malas, setMalas] = useState(1);
  const [totalSec, setTotalSec] = useState<number>(DEFAULT_MEDITATION_SEC);
  const [chime, setChime] = useState<ChimeMode>("off");
  const [visual, setVisual] = useState<Visual>("lotus");
  const [showClock, setShowClock] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [running, setRunning] = useState(false);
  const [countIn, setCountIn] = useState<number | null>(null);
  // Set by a Sadhana card: start once its settings have rendered.
  const [sadhanaStart, setSadhanaStart] = useState(false);

  const type = meditationType(typeId);
  const isJapa = typeId === "japa";
  const mantra = useMemo(() => getMantra(mantraId), [mantraId]);
  // Japa's length is the mala; its count marks the way, so no mid-session chime
  // over the voice.
  const sessionSec = isJapa ? japaTotalSec(mantra, malas) : totalSec;
  const isJapaRef = useRef(isJapa);
  isJapaRef.current = isJapa;
  const mantraRef = useRef(mantra);
  mantraRef.current = mantra;
  const malasRef = useRef(malas);
  malasRef.current = malas;
  const config: MeditationConfig = useMemo(
    () => ({ totalSec: sessionSec, chime: isJapa ? "off" : chime, pulseSec: type.pulseSec }),
    [sessionSec, isJapa, chime, type.pulseSec],
  );
  const [view, setView] = useState<MeditationView>(() => meditationView(0, 0, config));
  const active = running || countIn !== null;
  // The sit has ended and the screen is resting on black until it is touched.
  const [resting, setResting] = useState(false);
  const endRest = useCallback(() => setResting(false), []);
  const sitting = running || resting; // the visual and the ambient sound carry on
  const engaged = active || resting; // the setup stays away until then
  const sadhanaCard = useRef<{ id: string; name: string } | null>(null);
  // Seconds already sat before the current run; a paused sit resumes from here.
  const bankedSec = useRef(0);
  const viewRef = useRef(view);
  viewRef.current = view;
  const runningRef = useRef(running);
  runningRef.current = running;
  const paused = !active && view.elapsed > 0 && !view.finished;

  // Back to the beginning: the display shows the chosen length again.
  const configRef = useRef(config);
  configRef.current = config;
  const fresh = useCallback(() => {
    bankedSec.current = 0;
    setView(meditationView(0, 0, configRef.current));
  }, []);

  // A new type, mantra, length or mala count starts fresh, ending a paused sit.
  // A Sadhana card's settings arrive with its start, so its name is kept then.
  const sadhanaStartRef = useRef(sadhanaStart);
  sadhanaStartRef.current = sadhanaStart;
  useEffect(() => {
    fresh();
    if (!sadhanaStartRef.current) sadhanaCard.current = null;
  }, [config, typeId, mantraId, fresh]);

  useAmbience(type.ambienceId ? getAmbience(type.ambienceId).asset : null, sitting);
  const japa = useJapaPlayer(isJapa ? mantra : null);

  // Practice log: the sit is the session (not the count-in). Stop pauses and
  // keeps it open; starting fresh or finishing ends it. `sadhanaCard` names the
  // card that started it, if any.
  useSessionLog("meditation", {
    active: running,
    finished: view.finished,
    atRest: !running && view.elapsed === 0,
    meta: () => ({
      name: isJapa ? `Japa · ${mantra.label}` : type.label,
      plannedSec: sessionSec,
      settings: { typeId, totalSec: sessionSec, visual, showClock, ...(isJapa ? { mantraId, malas } : { chime }) },
      sadhana: sadhanaCard.current,
    }),
  });
  useReportActiveTimer("meditation", active);

  // ── Count-in ───────────────────────────────────────────────────────────────
  const countInRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopCountIn = useCallback(() => {
    if (countInRef.current) clearInterval(countInRef.current);
    countInRef.current = null;
    setCountIn(null);
  }, []);

  const begin = useCallback(() => {
    playStart();
    setRunning(true);
  }, []);

  const onPressStart = () => {
    // A paused sit carries on at once: no count-in, no start bell.
    if (paused) return setRunning(true);
    fresh();
    if (!prefs.countInEnabled) return begin();
    let remaining = prefs.countInSec;
    setCountIn(remaining);
    countInRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        stopCountIn();
        begin();
      } else {
        setCountIn(remaining);
      }
    }, 1000);
  };

  // Stop pauses. Japa goes back to the start of the chant it cut off, so that
  // chant is heard whole on Start.
  const stop = useCallback(() => {
    stopCountIn();
    const v = viewRef.current;
    if (runningRef.current && !v.finished && v.elapsed > 0) {
      const at = isJapaRef.current ? japaResumeSec(mantraRef.current, v.elapsed, malasRef.current) : v.elapsed;
      bankedSec.current = at;
      setView(meditationView(at, at, configRef.current));
    }
    setRunning(false);
    japa.stopAll();
  }, [stopCountIn, japa]);

  // Leaving the tab (e.g. a confirmed tab switch) pauses the sit, as on Pranayama.
  useFocusEffect(
    useCallback(
      () => () => {
        stop();
        setResting(false);
      },
      [stop],
    ),
  );

  // Sadhana: a card sets the type and length, then starts the sit through
  // the usual count-in and start bell. Nothing here is saved between launches,
  // so a card never changes what the tab shows next time.
  useSadhanaRequest("meditation", true, (card) => {
    stop();
    fresh();
    sadhanaCard.current = { id: card.id, name: card.name };
    setTypeId(card.meditation.typeId);
    if (card.meditation.typeId === "japa") {
      setMantraId(getMantra(card.meditation.mantraId).id);
      setMalas(normalizeMalas(card.meditation.malas));
    } else setTotalSec(card.meditation.totalSec);
    setSadhanaStart(true);
  });
  useEffect(() => {
    if (!sadhanaStart) return;
    setSadhanaStart(false);
    onPressStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once, with this render's settings
  }, [sadhanaStart]);

  // ── The sit ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!running) return;
    const base = bankedSec.current;
    const startedAt = Date.now() - base * 1000;
    let prev = base;
    const id = setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      const v = meditationView(elapsed, prev, config);
      prev = elapsed;
      setView(v);
      if (v.cue === "chime") getClickSound("sticks").play();
      else if (v.cue === "pulse") getClickSound(DEFAULT_CLICK_ID).play();
      if (v.finished) {
        playEndChime();
        bankedSec.current = 0;
        setRunning(false);
        setResting(true);
        sadhanaCard.current = null; // the log read it when the sit began
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running, config]);

  // Japa: each chant on its beat. Timed from the start of the sit, not from the
  // previous chant, so 108 small timer delays never add up to drift. Between
  // malas, the start bell marks the turn, then a short quiet (MALA_TURN_SEC).
  useEffect(() => {
    if (!running || !isJapa) return;
    const base = bankedSec.current;
    const startedAt = Date.now() - base * 1000;
    const total = malas * MALA;
    let k = nextChantIndex(mantra, base, malas);
    if (k >= total) return;
    let id: ReturnType<typeof setTimeout>;
    const next = () => {
      const due = startedAt + chantStartSec(mantra, k) * 1000;
      id = setTimeout(() => {
        japa.play(takeIndex(mantra, k));
        k += 1;
        if (k < total) next();
      }, Math.max(0, due - Date.now()));
    };
    next();
    const bells: ReturnType<typeof setTimeout>[] = [];
    for (let j = 1; j < malas; j++) {
      if (turnBellSec(mantra, j) < base) continue; // rung before the pause
      const due = startedAt + turnBellSec(mantra, j) * 1000;
      bells.push(setTimeout(playStart, Math.max(0, due - Date.now())));
    }
    return () => {
      clearTimeout(id);
      bells.forEach(clearTimeout);
    };
  }, [running, isJapa, mantra, malas, japa]);
  const { mala: malaNow, chant: chantNow } = japaPosition(mantra, view.elapsed, malas);

  // ── Motion ─────────────────────────────────────────────────────────────────
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: engaged ? SCREEN_H : 0,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [engaged, slide]);

  // Starts closed and opens first, so on Vagus the lotus is fully open on the
  // first click at 6 s and closed again on the next.
  const lotus = useRef(new Animated.Value(LOTUS_CLOSED)).current;
  useEffect(() => {
    if (!sitting) return;
    lotus.setValue(LOTUS_CLOSED);
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(lotus, { toValue: LOTUS_OPEN, duration: LOTUS_HALF_MS, easing: ease, useNativeDriver: true }),
        Animated.timing(lotus, { toValue: LOTUS_CLOSED, duration: LOTUS_HALF_MS, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sitting, lotus]);

  // ── Layout ─────────────────────────────────────────────────────────────────
  const lotusSize = tier === "compact" ? 180 : tier === "expanded" ? 300 : 240;
  const candleSize = tier === "compact" ? 220 : tier === "expanded" ? 360 : 290;
  const countSize = tier === "compact" ? 64 : tier === "expanded" ? 112 : 88;
  const timerSize = countIn !== null ? 40 : tier === "compact" ? 48 : tier === "expanded" ? 82 : 72;
  // The countdown is on by default. Turned off, it still shows while idle (it is
  // where the length is set) and only leaves the screen during the sit.
  // Japa's count is always on; there the checkbox is for the time left under it.
  const headerVisible = isJapa || showClock || !engaged;
  const timeLeftVisible = !isJapa || showClock || !engaged;
  const picture =
    visual === "candle" ? (
      <CandleVisual size={candleSize} />
    ) : (
      <View style={{ width: lotusSize, height: lotusSize }}>
        <LotusVisual scale={lotus} tint={t.accentSoft} size={lotusSize} />
      </View>
    );
  // Where the visual sits on the whole screen, so it holds still as the rest fades.
  const midRef = useRef<View>(null);
  const [mid, setMid] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const measureMid = useCallback(() => {
    midRef.current?.measureInWindow((left, top, width, height) => {
      if (width > 0 && height > 0) setMid({ left, top, width, height });
    });
  }, []);
  useEffect(() => {
    if (running) measureMid();
  }, [running, measureMid]);

  return (
    <View style={[styles.screen, tier === "expanded" && styles.expandedColumn]}>
      <View style={[styles.header, !headerVisible && styles.hidden]}>
        {isJapa ? (
          <>
            <Text testID="japa-label" style={typography.timerLabel}>
              {running
                ? malas > 1
                  ? `Mala ${malaNow} of ${malas}`
                  : "Chant"
                : malas > 1
                  ? malasLabel(malas)
                  : "One mala"}
            </Text>
            <Text
              testID="japa-count"
              style={[typography.timerCountdown, { fontSize: timerSize }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={running ? `Chant ${chantNow} of ${MALA}` : `${malas * MALA} chants`}
            >
              {running ? `${chantNow} / ${MALA}` : `${MALA}`}
              {/* Several malas: a small "×3" suffix, not "3 × 108" at full size. Hidden at 1. */}
              {!running && malas > 1 && (
                <Text testID="japa-malas-suffix" style={{ fontSize: Math.round(timerSize * 0.32) }}>
                  {` ×${malas}`}
                </Text>
              )}
            </Text>
            <Text testID="japa-time-left" style={[styles.japaTime, !timeLeftVisible && styles.hidden]}>
              {running ? `${formatClock(view.totalRemaining)} left` : formatJapaLength(sessionSec)}
            </Text>
          </>
        ) : (
          <>
            <Text style={typography.timerLabel}>Remaining</Text>
            <TouchableOpacity
              testID="meditation-clock"
              activeOpacity={0.7}
              disabled={active}
              onPress={() => setShowPicker(true)}
              accessibilityRole="button"
              accessibilityLabel="Session length"
            >
              <Text style={[typography.timerCountdown, { fontSize: timerSize }]}>
                {formatClock(view.totalRemaining)}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <View ref={midRef} onLayout={measureMid} style={styles.midWrap}>
        {/* Center: Begin in N during the count-in, the lotus during the sit. */}
        {countIn !== null ? (
          <View style={styles.center}>
            <Text style={styles.beginIn}>Begin in</Text>
            <Text style={[styles.count, { fontSize: countSize }]}>{countIn}</Text>
          </View>
        ) : sitting ? (
          picture
        ) : null}

        {/* Setup sheet — covers the center, slides away on Start. */}
        <Animated.View
          pointerEvents={engaged ? "none" : "auto"}
          style={[styles.sheet, { transform: [{ translateY: slide }] }]}
        >
          <ScrollView contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.section}>TYPE</Text>
            <View style={styles.row}>
              {MEDITATION_TYPES.map((m) => (
                <Chip
                  key={m.id}
                  testID={`meditation-type-${m.id}`}
                  label={m.label}
                  on={m.id === typeId}
                  disabled={!m.available}
                  onPress={() => {
                    setTypeId(m.id);
                    fresh();
                  }}
                  styles={styles}
                />
              ))}
            </View>
            <Text style={styles.blurb}>{type.blurb}</Text>

            {isJapa ? (
              <>
                <Text style={styles.section}>MANTRA</Text>
                <View style={styles.row}>
                  {MANTRAS.map((m) => (
                    <Chip
                      key={m.id}
                      testID={`japa-mantra-${m.id}`}
                      label={m.label}
                      on={m.id === mantraId}
                      onPress={() => {
                        setMantraId(m.id);
                        fresh();
                      }}
                      wide
                      styles={styles}
                    />
                  ))}
                </View>
                <Text style={styles.section}>LENGTH</Text>
                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    testID="japa-malas-minus"
                    style={[styles.stepBtn, malas <= 1 && styles.chipOff]}
                    disabled={malas <= 1}
                    activeOpacity={0.7}
                    onPress={() => setMalas((n) => normalizeMalas(n - 1))}
                    accessibilityRole="button"
                    accessibilityLabel="One mala fewer"
                  >
                    <Text style={styles.stepText}>−</Text>
                  </TouchableOpacity>
                  <Text testID="japa-malas" style={styles.stepValue} accessibilityLabel={malasLabel(malas)}>
                    {malasLabel(malas)}
                  </Text>
                  <TouchableOpacity
                    testID="japa-malas-plus"
                    style={[styles.stepBtn, malas >= MAX_MALAS && styles.chipOff]}
                    disabled={malas >= MAX_MALAS}
                    activeOpacity={0.7}
                    onPress={() => setMalas((n) => normalizeMalas(n + 1))}
                    accessibilityRole="button"
                    accessibilityLabel="One mala more"
                  >
                    <Text style={styles.stepText}>+</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.section}>LENGTH</Text>
                <View style={styles.row}>
                  {MEDITATION_PRESETS.map((sec) => (
                    <Chip
                      key={sec}
                      testID={`meditation-length-${sec}`}
                      label={presetLabel(sec)}
                      on={sec === totalSec}
                      onPress={() => {
                        setTotalSec(sec);
                        fresh();
                      }}
                      narrow
                      styles={styles}
                    />
                  ))}
                </View>

                <Text style={styles.section}>MID SESSION CUE</Text>
                <View style={styles.row}>
                  {CHIME_MODES.map((c) => (
                    <Chip
                      key={c.id}
                      testID={`meditation-chime-${c.id}`}
                      label={c.label}
                      on={c.id === chime}
                      onPress={() => setChime(c.id)}
                      styles={styles}
                    />
                  ))}
                </View>
              </>
            )}

            <Text style={styles.section}>VISUAL</Text>
            <View style={styles.row}>
              {VISUALS.map((v) => (
                <Chip
                  key={v.id}
                  testID={`meditation-visual-${v.id}`}
                  label={v.label}
                  on={v.id === visual}
                  onPress={() => setVisual(v.id)}
                  styles={styles}
                />
              ))}
            </View>

            <TouchableOpacity
              testID="meditation-show-clock"
              activeOpacity={0.7}
              onPress={() => setShowClock((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: showClock }}
              style={styles.check}
            >
              <View style={[styles.box, showClock && styles.boxOn]}>
                {showClock ? <Text style={styles.tick}>✓</Text> : null}
              </View>
              <Text style={styles.checkLabel}>
                {isJapa ? "Show the time left while sitting" : "Show the countdown while sitting"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>

      {/* Shared bottom-anchored container: same place as the other tabs, and its
          marginBottom is the ad-banner reserve. */}
      <View style={screenStyles.buttonContainer}>
        <TouchableOpacity
          testID="meditation-start-stop"
          activeOpacity={0.7}
          onPress={active ? stop : onPressStart}
          accessibilityRole="button"
          style={[styles.startBtn, active && styles.stopBtn]}
        >
          <Text style={[styles.startText, active && styles.stopText]}>{active ? "Stop" : "Start"}</Text>
        </TouchableOpacity>
      </View>

      <PostSessionTransition active={resting} onDone={endRest}>
        <View pointerEvents="none" style={[styles.restVisual, mid ?? StyleSheet.absoluteFillObject]}>
          {picture}
        </View>
      </PostSessionTransition>

      <TimerPickerModal
        visible={showPicker}
        setIsVisible={setShowPicker}
        initialValue={getTimeParts(totalSec)}
        onConfirm={(p) => {
          const sec = p.hours * 3600 + p.minutes * 60 + p.seconds;
          if (sec > 0) {
            setTotalSec(sec);
            fresh();
          }
          setShowPicker(false);
        }}
        modalTitle="Session length"
        onCancel={() => setShowPicker(false)}
        closeOnOverlayPress
        Audio={Audio}
        LinearGradient={LinearGradient}
        styles={pickerStyles}
        modalProps={{ overlayOpacity: 0.2 }}
      />
      <SaveToSadhanaButton
        hidden={engaged}
        card={() =>
          isJapa
            ? {
                name: malas > 1 ? `${mantra.label} ×${malas}` : mantra.label,
                tab: "meditation",
                meditation: { typeId, totalSec: sessionSec, mantraId, malas },
              }
            : {
                name: `${type.label} ${Number.isInteger(totalSec / 60) ? `${totalSec / 60} min` : `${Math.round(totalSec / 60)} min`}`,
                tab: "meditation",
                meditation: { typeId, totalSec },
              }
        }
      />
    </View>
  );
}

function Chip({
  label,
  on,
  disabled = false,
  narrow = false,
  wide = false,
  onPress,
  testID,
  styles,
}: {
  label: string;
  on: boolean;
  disabled?: boolean;
  /** Five to a row instead of three (the length presets). */
  narrow?: boolean;
  /** Two to a row (the mantras' long names). */
  wide?: boolean;
  onPress: () => void;
  testID: string;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <TouchableOpacity
      testID={testID}
      disabled={disabled}
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on, disabled }}
      style={[styles.chip, narrow && styles.chipNarrow, wide && styles.chipWide, on && styles.chipOn, disabled && styles.chipOff]}
    >
      <Text
        style={[styles.chipText, on && styles.chipTextOn]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const makeStyles = (t: BreathTheme) =>
  StyleSheet.create({
    screen: { flex: 1, paddingHorizontal: t.space.lg },
    expandedColumn: { maxWidth: 600, width: "100%", alignSelf: "center" },
    header: { alignItems: "center", marginTop: 10 }, // mirrors Pranayama / yoga
    // Hidden, not removed: keeps the header's height so the lotus doesn't jump
    // when the countdown is switched off mid-layout.
    hidden: { opacity: 0 },

    midWrap: {
      flex: 1,
      alignSelf: "stretch",
      position: "relative",
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    center: { alignItems: "center", justifyContent: "center" },
    restVisual: { position: "absolute", alignItems: "center", justifyContent: "center" },
    beginIn: { color: t.accentSoft, fontSize: 24, fontWeight: "300", letterSpacing: 2 },
    count: { color: t.accentSoft, fontWeight: "200", fontVariant: ["tabular-nums"] },

    sheet: { ...StyleSheet.absoluteFillObject, backgroundColor: t.bg },
    // Sized to fit above Start on a regular iPhone without scrolling — the VISUAL
    // row made the first version overflow, and a hidden row is one nobody finds.
    // Compact screens still scroll.
    sheetContent: { flexGrow: 1, justifyContent: "center", gap: t.space.xs, paddingVertical: t.space.xs },
    section: { color: t.label, fontSize: 11, letterSpacing: 1.5, marginTop: t.space.xs },
    row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
      flexBasis: "30%",
      flexGrow: 1,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: t.radius,
      paddingVertical: t.space.xs + 1,
      paddingHorizontal: 6,
    },
    chipNarrow: { flexBasis: "18%", paddingHorizontal: 2 },
    chipWide: { flexBasis: "45%" },
    // Japa's "−  3 malas  +" repeat control.
    stepperRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: t.space.md },
    stepBtn: {
      width: 44,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.line,
      borderRadius: t.radius,
    },
    stepText: { color: t.label, fontSize: 22, lineHeight: 24 },
    stepValue: { color: fixedColors.ink, fontSize: 16, minWidth: 80, textAlign: "center", fontVariant: ["tabular-nums"] },
    chipOn: { borderColor: t.label },
    chipOff: { opacity: 0.35 },
    chipText: { color: t.muted, fontSize: 14, textAlign: "center" },
    chipTextOn: { color: fixedColors.ink, fontWeight: "600" },
    blurb: { color: t.label, fontSize: 12, paddingTop: 2 },
    japaTime: { color: t.label, fontSize: 18, fontWeight: "300", fontVariant: ["tabular-nums"], marginTop: 2 },

    check: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: t.space.sm },
    box: {
      width: 20,
      height: 20,
      borderRadius: 5,
      borderWidth: 1,
      borderColor: t.label,
      alignItems: "center",
      justifyContent: "center",
    },
    boxOn: { borderColor: t.accent },
    tick: { color: t.accent, fontSize: 13, lineHeight: 15 },
    checkLabel: { color: t.muted, fontSize: 14 },

    startBtn: {
      borderWidth: 1,
      borderColor: t.label,
      paddingHorizontal: t.space.xl + 12,
      paddingVertical: t.space.md,
      borderRadius: t.radius,
      minWidth: 200,
      alignItems: "center",
    },
    stopBtn: { borderColor: t.accentSoft },
    startText: { color: t.buttonText, fontSize: 20, fontWeight: "600", letterSpacing: 1 },
    stopText: { color: t.accentSoft },
  });
