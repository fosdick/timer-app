import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import {
  AccessibilityInfo,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import {
  formatMinutesSeconds,
  getTimePartsMinSec,
} from "../assets/utils/format-time";
import { getData, storeData } from "../assets/utils/persistent-storage";
import { playStoppableCue } from "../assets/utils/sounds";
import { useReportActiveTimer } from "./active-timer-context";
import { useLayoutTier } from "./breath/use-layout-tier";

import YogaFlowSelect from "./yoga-flow-select";
import YogaAssetRenderer from "./yoga-asset-renderer";
import { HamburgerSvg } from "@/assets/images/svgx/hamburger";
import {
  TimerSettingsPanel,
  type TransitionSoundId,
  type HalfMarkSoundId,
} from "./timer-settings-panel";
import { Audio } from "expo-av";
import { LinearGradient } from "expo-linear-gradient";
import { TimerPickerModal } from "react-native-timer-picker";
import {
  YogaFlow,
  YogaPose,
  YogaSuperset,
  isSuperset,
  getFlowById,
  getSupersetName,
} from "@/assets/data/yoga-flows";
import { useAppStyles, useYogaTheme } from "@/components/user-preferences-context";
import type { AppColorTheme } from "@/assets/styles/timer-app";
import type { YogaColors } from "@/assets/theme/colors";
import { useFocusEffect } from "expo-router";
import { useSadhanaRequest } from "./sadhana/sadhana-launch";
import { cardFlow, stackFlows } from "@/assets/data/sadhana";
import { SaveToSadhanaButton } from "./sadhana/SaveToSadhanaButton";
import { useAmbience } from "@/assets/utils/use-ambience";
import {
  DEFAULT_YOGA_BREATH_SOUND,
  getYogaBreathSound,
  parseYogaBreathSound,
  type YogaBreathSoundId,
} from "@/assets/data/yoga-breath-sounds";
import { loadPracticeLog, useSessionLog } from "@/assets/utils/use-session-log";
import { YOGA_FLOW_ENABLED } from "@/constants/constants";
import { FLOW_COUNT, getMiniFlow, MINI_FLOWS, type MiniFlow } from "@/assets/data/mini-flows";
import { flowsToDo, nextNudge } from "@/assets/data/flow-nudge";
import { VAGUS_PULSE_SEC } from "@/assets/data/meditation-types";
import { MY_SADHANA_KEY, mySadhanaDone, parseMySadhana } from "@/assets/data/my-sadhana";
import { localDateOf } from "@/assets/data/practice-log";
import { LOTUS, MiniFlowRing } from "./yoga/MiniFlowRing";
import { PracticeStage } from "./yoga/PracticeStage";
import { useFlowNudge } from "./yoga/use-flow-nudge";
import { useLotusBreath } from "./yoga/use-lotus-breath";
import { useSadhanaCards } from "./sadhana/sadhana-cards";
import { MiniFlowStage } from "./yoga/MiniFlowStage";
import { useMiniFlow } from "./yoga/use-mini-flow";
import { useMiniFlowsDone } from "./yoga/use-mini-flows-done";
import { PaceListModal } from "./pace-list-modal";
import { PaceFormModal } from "./pace-form-modal";
import {
  type TimerPace,
  type TimerPaceInput,
  DEFAULT_PACE_SETTINGS,
  addPace,
  deletePace,
  loadActivePaceId,
  getPaceById,
  loadPaces,
  saveActivePaceId,
  updatePace,
} from "@/assets/data/yoga-paces";

const YOGA_TIMER_APP_DATA = "yoga_timer_app_data";
const YOGA_TIMER_SETTINGS_DATA = "yoga_timer_settings_data";
const DEFAULT_INITIAL_TOTAL_TIME = 30;
const DEFAULT_TRANSITION_PAUSE_MS = 5000; // 5 s default for Main Transition
const DEFAULT_HALF_MARK_PAUSE_MS  = 1000; // 1 s default for Half Mark
/** How long the ring stays, untouched, over a running pace. */
const RING_PEEK_MS = 8000;

/* eslint-disable @typescript-eslint/no-var-requires */
// One map for BOTH the Main Transition and Half Mark events — either can now be
// set to any of these sounds. "none" is intentionally absent: playTimerSound
// treats a missing entry as silence (the pause/advance still happens).
const YOGA_SOUND_REQUIRE: Record<string, unknown> = {
  swoosh:     require("../assets/sounds/733936__creator_gt__swoosh-04.wav"),
  "end-bell": require("../assets/sounds/end-bell.wav"),
  ocean:      require("../assets/sounds/442944__qubodup__ocean-wave.wav"),
  sticks:     require("../assets/sounds/sticks-low-1.wav"),
  snap:       require("../assets/sounds/snap.wav"),
  bell:       require("../assets/sounds/350548__fairhavencollection__bell-hit.wav"),
};
/* eslint-enable @typescript-eslint/no-var-requires */

/** A card's stored cue sound, if it is one this build knows ("none" included). */
const knownCue = (id: unknown): TransitionSoundId | undefined =>
  typeof id === "string" && (id === "none" || id in YOGA_SOUND_REQUIRE) ? (id as TransitionSoundId) : undefined;

export default function YogaView() {
  const tier = useLayoutTier();
  const {
    colors: colorTheme,
    timer: TimerStyles,
    screen: screenStyles,
    picker: timerPickerModalStyles,
  } = useAppStyles();
  const { colors: yogaColors, typography: yogaTypography } = useYogaTheme();
  const styles = useMemo(
    () => makeStyles(colorTheme, yogaColors, yogaTypography),
    [colorTheme, yogaColors, yogaTypography],
  );
  // Flow state
  const [selectedFlow, setSelectedFlow] = useState<YogaFlow | null>(null);
  const [currentItemIndex, setCurrentItemIndex] = useState<number>(0);
  const [currentPoseInSuperset, setCurrentPoseInSuperset] = useState<number>(0);
  const [isManualMode, setIsManualMode] = useState<boolean>(true); // Start in manual mode
  const [durationMultiplier, setDurationMultiplier] = useState<number>(1);

  // Timer state
  const [isRunning, setIsRunning] = useState<boolean>(false);
  // Report to the tab bar so an accidental tab tap mid-session is confirmed.
  const [timeRemaining, setTimeRemaining] = useState<number>(
    DEFAULT_INITIAL_TOTAL_TIME,
  );
  const [initialTotalTime, setInitialTotalTime] = useState<number>(
    DEFAULT_INITIAL_TOTAL_TIME,
  );

  // Superset timer state
  const [supersetTimeRemaining, setSupersetTimeRemaining] = useState<number>(0);
  const [, setSupersetTotalDuration] = useState<number>(0);

  // Transition delay state (timing driven by transitionTimeoutRef, not a ticker)
  const [isInTransition, setIsInTransition] = useState<boolean>(false);

  // Halfway chime state
  const [halfwayChimePlayed, setHalfwayChimePlayed] = useState<boolean>(false);
  // True while the timer is in an automatic halfway-chime pause.
  // Keeps the Start/Stop button showing "Stop" so the user isn't confused.
  const [isAutoTimerPaused, setIsAutoTimerPaused] = useState<boolean>(false);
  // Ref for the post-halfway-chime pause timeout (cancelable on manual stop)
  const halfwayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stop any currently-playing timer sound (fire-and-forget; errors swallowed).
  const stopTimerSound = () => {
    if (currentTimerSoundRef.current) {
      const s = currentTimerSoundRef.current;
      currentTimerSoundRef.current = null;
      s.stopAsync().catch(() => {}).finally(() => s.unloadAsync().catch(() => {}));
    }
  };

  // Stop the previous timer sound, then create and play the new one through the
  // shared cue path (same audio-session arming + volume as every other player),
  // storing a ref so the sound can be stopped before it finishes naturally.
  // A null/missing source (the "none" sound) plays nothing — the event's pause
  // and advance still happen, the cue is simply silent.
  const playTimerSound = (requireResult: unknown) => {
    stopTimerSound();
    if (requireResult == null) return;
    void playStoppableCue(
      requireResult as Parameters<typeof Audio.Sound.createAsync>[0],
      (sound) => {
        currentTimerSoundRef.current = sound;
      },
    );
  };

  // Cancel any in-flight halfway-pause timeout and stop the timer.
  // Call this wherever the user explicitly stops or resets the timer so the
  // scheduled setIsRunning(true) can't fire unexpectedly.
  const cancelHalfwayPauseAndStop = () => {
    if (halfwayTimeoutRef.current !== null) {
      clearTimeout(halfwayTimeoutRef.current);
      halfwayTimeoutRef.current = null;
    }
    if (transitionTimeoutRef.current !== null) {
      clearTimeout(transitionTimeoutRef.current);
      transitionTimeoutRef.current = null;
    }
    stopTimerSound();
    setIsAutoTimerPaused(false);
    setIsInTransition(false);
    setIsRunning(false);
  };

  // UI state
  const [showFlowSelect, setShowFlowSelect] = useState<boolean>(false);
  const [showPauseOverlay, setShowPauseOverlay] = useState<boolean>(false);
  const [showPicker, setShowPicker] = useState<boolean>(false);
  const [showTimerSettings, setShowTimerSettings] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Pace state
  const [paces, setPaces] = useState<TimerPace[]>([]);
  const [activePaceId, setActivePaceId] = useState<string | null>(null);
  const [showPaceList, setShowPaceList] = useState<boolean>(false);
  const [paceFormVisible, setPaceFormVisible] = useState<boolean>(false);
  const [paceFormMode, setPaceFormMode] = useState<"create" | "edit">("create");
  const [paceFormInitial, setPaceFormInitial] = useState<TimerPaceInput | null>(
    null,
  );
  const [editingPaceId, setEditingPaceId] = useState<string | null>(null);

  // Timer settings panel state
  const [transitionPauseMs, setTransitionPauseMs] = useState<number>(DEFAULT_TRANSITION_PAUSE_MS);
  const [transitionSound, setTransitionSound] = useState<TransitionSoundId>("swoosh");
  const [halfMarkPauseMs, setHalfMarkPauseMs] = useState<number>(DEFAULT_HALF_MARK_PAUSE_MS);
  const [halfMarkSound, setHalfMarkSound] = useState<HalfMarkSoundId>("sticks");
  const [halfMarkEnabled, setHalfMarkEnabled] = useState<boolean>(true);
  // The breath sound loops for the whole session (running, auto-paused or in
  // a transition) and stops when the timer is stopped.
  const [breathSound, setBreathSound] = useState<YogaBreathSoundId>(DEFAULT_YOGA_BREATH_SOUND);

  // Refs so the timer effect can read the latest values without being in its dep array
  const transitionSoundRef    = useRef<TransitionSoundId>(transitionSound);
  const transitionPauseMsRef  = useRef<number>(transitionPauseMs);
  const halfMarkSoundRef      = useRef<HalfMarkSoundId>(halfMarkSound);
  const halfMarkPauseMsRef    = useRef<number>(halfMarkPauseMs);
  const halfMarkEnabledRef    = useRef<boolean>(halfMarkEnabled);

  // Cancelable timeout refs (transition pause + halfway-chime pause)
  const transitionTimeoutRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tracks the currently-playing timer sound so it can be stopped on demand
  const currentTimerSoundRef  = useRef<Audio.Sound | null>(null);

  // When true the save effect is allowed to run — flips after the initial load
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  // The paces and the saved flow restore asynchronously too; a Sadhana card
  // waits for all three so a late restore cannot overwrite it.
  const [pacesLoaded, setPacesLoaded] = useState(false);
  const [flowLoaded, setFlowLoaded] = useState(false);
  const [sadhanaStart, setSadhanaStart] = useState<"pace" | MiniFlow | null>(null);
  // The Sadhana card behind the next session, handed to the log when it opens.
  const sadhanaCardRef = useRef<{ id: string; name: string } | null>(null);

  // Helper to scale duration by multiplier (minimum 1 second)
  const getScaledDuration = (duration: number, multiplier: number = durationMultiplier) =>
    Math.max(1, Math.round(duration * multiplier));

  const getScaledSupersetDuration = (superset: YogaSuperset, multiplier: number = durationMultiplier) =>
    superset.poses.reduce((sum, pose) => sum + Math.max(1, Math.round(pose.duration * multiplier)), 0);

  // Keep refs in sync so the timer effect always uses the latest settings
  useEffect(() => { transitionSoundRef.current   = transitionSound;   }, [transitionSound]);
  useEffect(() => { transitionPauseMsRef.current = transitionPauseMs; }, [transitionPauseMs]);
  useEffect(() => { halfMarkSoundRef.current     = halfMarkSound;     }, [halfMarkSound]);
  useEffect(() => { halfMarkPauseMsRef.current   = halfMarkPauseMs;   }, [halfMarkPauseMs]);
  useEffect(() => { halfMarkEnabledRef.current   = halfMarkEnabled;   }, [halfMarkEnabled]);

  // Load persisted timer settings on mount (durations + toggle; sounds intentionally not persisted)
  useEffect(() => {
    const loadSavedSettings = async () => {
      const saved = await getData(YOGA_TIMER_SETTINGS_DATA);
      if (saved?.transitionPauseMs !== undefined) setTransitionPauseMs(saved.transitionPauseMs);
      if (saved?.halfMarkPauseMs   !== undefined) setHalfMarkPauseMs(saved.halfMarkPauseMs);
      if (saved?.halfMarkEnabled   !== undefined) setHalfMarkEnabled(saved.halfMarkEnabled);
      if (saved?.transitionSound   !== undefined) setTransitionSound(saved.transitionSound as TransitionSoundId);
      if (saved?.halfMarkSound     !== undefined) setHalfMarkSound(saved.halfMarkSound as HalfMarkSoundId);
      if (saved?.breathSound       !== undefined) setBreathSound(parseYogaBreathSound(saved.breathSound));
      setSettingsLoaded(true); // triggers re-render so the save effect can fire
    };
    loadSavedSettings();
  }, []);

  // Persist timer settings whenever they change.
  // settingsLoaded in the dep array means this also fires the moment load finishes,
  // capturing any change the user made before the async load returned.
  useEffect(() => {
    if (!settingsLoaded) return;
    storeData(YOGA_TIMER_SETTINGS_DATA, { transitionPauseMs, halfMarkPauseMs, halfMarkEnabled, transitionSound, halfMarkSound, breathSound });
  }, [settingsLoaded, transitionPauseMs, halfMarkPauseMs, halfMarkEnabled, transitionSound, halfMarkSound, breathSound]);

  // Load paces + restore last-active pace on mount.
  // Runs after settings load so the active pace's values cleanly override
  // any persisted hamburger settings (pace wins).
  useEffect(() => {
    if (!settingsLoaded) return;
    const loadPacesAndActive = async () => {
      const [pacesList, activeId] = await Promise.all([
        loadPaces(),
        loadActivePaceId(),
      ]);
      setPaces(pacesList);
      if (activeId) {
        const active = pacesList.find((p) => p.id === activeId);
        if (active) {
          // Inline-apply so we don't depend on a const declared further down
          setInitialTotalTime(active.initialTotalTime);
          setTimeRemaining(active.initialTotalTime);
          setTransitionPauseMs(active.transitionPauseMs);
          setTransitionSound(active.transitionSound);
          setHalfMarkPauseMs(active.halfMarkPauseMs);
          setHalfMarkSound(active.halfMarkSound);
          setHalfMarkEnabled(active.halfMarkEnabled);
          setBreathSound(parseYogaBreathSound(active.breathSound));
          setActivePaceId(active.id);
        } else {
          // Stale id (pace was deleted in another session) — clear it
          saveActivePaceId(null);
        }
      }
      setPacesLoaded(true);
    };
    loadPacesAndActive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLoaded]);

  // Load saved flow on mount
  useEffect(() => {
    const loadSavedFlow = async () => {
      const savedData = await getData(YOGA_TIMER_APP_DATA);
      if (savedData?.selectedFlowId) {
        // When the yoga-flow feature is flagged OFF, never restore into flow
        // mode — a flow persisted from earlier testing must NOT resurrect the
        // flagged design. Fall through to manual mode (the shipped behavior).
        if (savedData.selectedFlowId === "manual" || !YOGA_FLOW_ENABLED) {
          setIsManualMode(true);
          setSelectedFlow(null);
          const savedTime =
            savedData.yogaTotalInterval || DEFAULT_INITIAL_TOTAL_TIME;
          setInitialTotalTime(savedTime);
          setTimeRemaining(savedTime);
        } else {
          const flow = getFlowById(savedData.selectedFlowId);
          if (flow) {
            const savedMultiplier = savedData.durationMultiplier || 1;
            setDurationMultiplier(savedMultiplier);
            setIsManualMode(false);
            setSelectedFlow(flow);
            initializeFirstPose(flow, savedMultiplier);
          }
        }
      }
    };
    loadSavedFlow().finally(() => setFlowLoaded(true));
  }, []);

  // Initialize first pose when flow is selected
  const initializeFirstPose = (flow: YogaFlow, multiplier?: number) => {
    const mult = multiplier !== undefined ? multiplier : durationMultiplier;
    const firstItem = flow.items[0];
    if (isSuperset(firstItem)) {
      const scaledPoseDuration = getScaledDuration(firstItem.poses[0].duration, mult);
      const scaledTotal = getScaledSupersetDuration(firstItem, mult);
      setTimeRemaining(scaledPoseDuration);
      setSupersetTimeRemaining(scaledTotal);
      setSupersetTotalDuration(scaledTotal);
    } else {
      setTimeRemaining(getScaledDuration(firstItem.duration, mult));
      setSupersetTimeRemaining(0);
      setSupersetTotalDuration(0);
    }
    setCurrentItemIndex(0);
    setCurrentPoseInSuperset(0);
    setHalfwayChimePlayed(false);
  };

  // ─── Mini flows ─────────────────────────────────────────────────────────────
  // A short set dropped into the practice: hatha steps aside while it plays and
  // carries on afterwards. It is part of the same logged session, so its time
  // counts once. (docs/ideas/yoga-flows.md)
  const miniFlowsDone = useMiniFlowsDone();
  /** How the pace timer stood when the flow began: put back when it ends. */
  const beforeFlowRef = useRef<{ running: boolean; sessionOpen: boolean }>({ running: false, sessionOpen: false });

  // Back to the pace: a fresh hold, after the usual pause to get into the pose.
  const returnFromMiniFlow = (completed: boolean) => {
    const before = beforeFlowRef.current;
    setTimeRemaining(initialTotalTime);
    setHalfwayChimePlayed(false);
    if (before.running) {
      // The ring first, on the flow just finished and its tick; then the lotus.
      if (completed) peekAtRing();
      setIsRunning(true);
      setIsInTransition(true);
      transitionTimeoutRef.current = setTimeout(() => {
        transitionTimeoutRef.current = null;
        setIsInTransition(false);
      }, Math.max(transitionPauseMs, DEFAULT_TRANSITION_PAUSE_MS));
    } else if (!before.sessionOpen) {
      sessionLog.end(completed);
    }
  };

  // The pace's own change sound; a pace without one still needs a call here,
  // since the screen can't be seen from a headstand. The end is one more change,
  // back to the pace: yoga has no end chime (canon 1).
  const playFlowChange = () => playTimerSound(YOGA_SOUND_REQUIRE[transitionSound] ?? YOGA_SOUND_REQUIRE["bell"]);
  const miniFlow = useMiniFlow({
    change: playFlowChange,
    done: (flow) => {
      playFlowChange();
      sessionLog.count(FLOW_COUNT + flow.id);
      miniFlowsDone.markDone(flow.id);
      returnFromMiniFlow(true);
    },
  });
  const pauseMiniFlow = miniFlow.pause;
  /** The ring's centred icon, kept while a flow plays so it comes back to that flow and its tick. */
  const ringFocusRef = useRef<string>(LOTUS);
  /**
   * The stack being practised: while its session lasts, only its flows are in the
   * ring; afterwards, all of them. `opened` once that session is underway.
   */
  const [stack, setStack] = useState<{ id: string; name: string; flows: MiniFlow[] } | null>(null);
  const stackOpenedRef = useRef(false);

  // ─── The lotus breathing alone, and the nudge ───────────────────────────────
  // While only a pace runs, the ring gives way to the lotus; a touch brings the
  // ring back for a while. (Jarvis, 2026-12-23; docs/ideas/yoga-flows.md)
  const paceRunning = isManualMode && !miniFlow.flow && (isRunning || isAutoTimerPaused || isInTransition);
  const [ringPeek, setRingPeek] = useState(false);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endPeek = useCallback(() => {
    if (peekTimerRef.current !== null) clearTimeout(peekTimerRef.current);
    peekTimerRef.current = null;
    setRingPeek(false);
  }, []);
  /** Show the ring over a running pace, or keep it there: it goes when left alone. */
  function peekAtRing() {
    setRingPeek(true);
    if (peekTimerRef.current !== null) clearTimeout(peekTimerRef.current);
    peekTimerRef.current = setTimeout(async () => {
      // VoiceOver takes longer to look round: the ring stays until the lotus is chosen.
      if (!(await AccessibilityInfo.isScreenReaderEnabled().catch(() => false))) endPeek();
    }, RING_PEEK_MS);
  }
  useEffect(() => {
    if (!paceRunning) endPeek();
  }, [paceRunning, endPeek]);
  useEffect(() => () => {
    if (peekTimerRef.current !== null) clearTimeout(peekTimerRef.current);
  }, []);

  const { cards: sadhanaCards } = useSadhanaCards();
  const flowNudge = useFlowNudge({
    alone: paceRunning && !ringPeek,
    pick: async (last) => {
      const [raw, log] = await Promise.all([getData(MY_SADHANA_KEY), loadPracticeLog()]);
      const { items } = parseMySadhana(raw);
      const flowOf = (id: string) => {
        const card = sadhanaCards.find((c) => c.id === id);
        return card && cardFlow(card)?.id;
      };
      const ticked = mySadhanaDone(items, log, localDateOf(new Date()), flowOf);
      const offered = stack?.flows ?? MINI_FLOWS;
      const toDo = flowsToDo(items, ticked, flowOf, miniFlowsDone.counts).filter((id) => offered.some((f) => f.id === id));
      return getMiniFlow(nextNudge(toDo, last) ?? undefined) ?? null;
    },
  });
  const breathing = getYogaBreathSound(breathSound);
  const lotusBreath = useLotusBreath(
    // With the sound, right through a flow, so they are still together after it.
    isRunning || isAutoTimerPaused || isInTransition || miniFlow.running,
    breathing.halfSec ?? VAGUS_PULSE_SEC,
    flowNudge.breath,
  );

  const handleStartMiniFlow = (flow: MiniFlow) => {
    flowNudge.reset();
    beforeFlowRef.current = {
      running: isRunning || isAutoTimerPaused || isInTransition,
      sessionOpen: sessionLog.isOpen,
    };
    cancelHalfwayPauseAndStop();
    playTimerSound(YOGA_SOUND_REQUIRE["bell"]);
    miniFlow.start(flow);
  };
  const handleLeaveMiniFlow = () => {
    stopTimerSound();
    miniFlow.clear();
    returnFromMiniFlow(false);
  };

  // Report to the tab bar so an accidental tab tap mid-session is confirmed.
  useReportActiveTimer("yoga", isRunning || miniFlow.running);

  // Current time clock - always updates regardless of timer state.
  // Self-reschedules to the next whole wall-clock second (via Date.now) instead
  // of a flat setInterval, so its tick lands on the SAME instant as the pose
  // countdown's tick below. Both share the real clock as their one source of
  // truth, so every on-screen second (Current Time, pose, superset) flips
  // together — and neither drifts, since each tick re-syncs to Date.now().
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const tick = () => {
      setCurrentTime(new Date());
      timeoutId = setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    timeoutId = setTimeout(tick, 1000 - (Date.now() % 1000));

    return () => clearTimeout(timeoutId);
  }, []);

  // Stop timer and all sounds whenever this screen loses focus.
  // Covers: tab switches to Pranayama/HITT, and navigating to Settings.
  useFocusEffect(
    useCallback(() => {
      return () => {
        // Clear both cancelable timeouts
        if (halfwayTimeoutRef.current !== null) {
          clearTimeout(halfwayTimeoutRef.current);
          halfwayTimeoutRef.current = null;
        }
        if (transitionTimeoutRef.current !== null) {
          clearTimeout(transitionTimeoutRef.current);
          transitionTimeoutRef.current = null;
        }
        // Stop any playing sound
        if (currentTimerSoundRef.current) {
          const s = currentTimerSoundRef.current;
          currentTimerSoundRef.current = null;
          s.stopAsync().catch(() => {}).finally(() => s.unloadAsync().catch(() => {}));
        }
        // Reset all running/paused flags
        setIsAutoTimerPaused(false);
        setIsInTransition(false);
        setIsRunning(false);
        pauseMiniFlow();
      };
    }, [pauseMiniFlow]),
  );

  // Timer tick
  useEffect(() => {
    const intervalId = setTimeout(() => {
      if (!isRunning) return;

      // Transition is timed by transitionTimeoutRef — just hold here until it fires
      if (isInTransition) return;

      // Normal timer logic (only runs when NOT in transition)
      if (timeRemaining > 0) {
        // Manual mode halfway chime — gated by the Half Mark toggle
        if (isManualMode && halfMarkEnabledRef.current) {
          const halfwayPoint = Math.ceil(initialTotalTime / 2);
          if (!halfwayChimePlayed && timeRemaining === halfwayPoint) {
            playTimerSound(YOGA_SOUND_REQUIRE[halfMarkSoundRef.current]);
            setHalfwayChimePlayed(true);
            // Pause briefly so the chime isn't buried by an immediate decrement.
            // isAutoTimerPaused keeps the button showing "Stop" during the pause.
            setIsRunning(false);
            setIsAutoTimerPaused(true);
            halfwayTimeoutRef.current = setTimeout(() => {
              stopTimerSound();        // cut the sound when the pause ends
              setIsAutoTimerPaused(false);
              setIsRunning(true);
            }, halfMarkPauseMsRef.current);
            return; // skip decrement this tick
          }
        }

        // Flow mode halfway chime
        if (!isManualMode && selectedFlow) {
          const currentItem = selectedFlow.items[currentItemIndex];
          let currentPose: YogaPose | null = null;
          let poseDuration = 0;

          if (isSuperset(currentItem)) {
            currentPose = currentItem.poses[currentPoseInSuperset];
            poseDuration = currentPose.duration;
          } else {
            currentPose = currentItem;
            poseDuration = currentItem.duration;
          }

          // Check if halfway chime is enabled (pose setting takes precedence)
          let chimeEnabled = false;
          if (currentPose.halfwayChime !== undefined) {
            chimeEnabled = currentPose.halfwayChime;
          } else if (isSuperset(currentItem) && currentItem.halfwayChime !== undefined) {
            chimeEnabled = currentItem.halfwayChime;
          }

          // Play chime at halfway point (using scaled duration)
          const scaledDuration = getScaledDuration(poseDuration);
          const halfwayPoint = Math.ceil(scaledDuration / 2);
          if (chimeEnabled && halfMarkEnabledRef.current && !halfwayChimePlayed && timeRemaining === halfwayPoint) {
            playTimerSound(YOGA_SOUND_REQUIRE[halfMarkSoundRef.current]);
            setHalfwayChimePlayed(true);
            // Pause briefly so the chime lands cleanly on the halfway second.
            setIsRunning(false);
            setIsAutoTimerPaused(true);
            halfwayTimeoutRef.current = setTimeout(() => {
              stopTimerSound();        // cut the sound when the pause ends
              setIsAutoTimerPaused(false);
              setIsRunning(true);
            }, halfMarkPauseMsRef.current);
            return; // skip decrement this tick
          }
        }

        // Decrement the timer
        const newTime = timeRemaining - 1;
        setTimeRemaining(newTime);

        // Also decrement superset timer if we're in a superset
        if (supersetTimeRemaining > 0) {
          setSupersetTimeRemaining(supersetTimeRemaining - 1);
        }

        // If we just hit 0, advance to next pose immediately (no extra tick)
        if (newTime === 0) {
          sessionLog.count("holds");
          flowNudge.poseChange();
          if (isManualMode) {
            // Manual mode: play sound, pause for transitionPauseMs, then repeat
            playTimerSound(YOGA_SOUND_REQUIRE[transitionSoundRef.current]);
            setIsInTransition(true);
            transitionTimeoutRef.current = setTimeout(() => {
              transitionTimeoutRef.current = null;
              setIsInTransition(false);
              setTimeRemaining(initialTotalTime);
              setHalfwayChimePlayed(false);
            }, transitionPauseMsRef.current);
          } else if (selectedFlow) {
            // Flow mode: auto-advance to next pose
            advanceToNextPose();
          }
        }
      }
      // Align the tick to the next whole wall-clock second (Date.now as the one
      // source of truth) so each decrement lands on the same instant the Current
      // Time clock flips — and so the countdown can't drift the way a flat
      // setTimeout(…,1000) chain does. Trade-off: the first second after Start
      // (or after a pause) is partial; well inside the app's timing tolerance.
    }, 1000 - (Date.now() % 1000));

    return () => clearTimeout(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isRunning,
    timeRemaining,
    supersetTimeRemaining,
    selectedFlow,
    currentItemIndex,
    currentPoseInSuperset,
    isManualMode,
    halfwayChimePlayed,
    isInTransition,
    durationMultiplier,
  ]);

  // Stopped in the pause between poses (by Stop, or by leaving the tab): that hold
  // is done, so the timer stands ready for the next one instead of stuck at 0.
  useEffect(() => {
    if (!isManualMode || timeRemaining !== 0 || isRunning || isAutoTimerPaused || isInTransition) return;
    setTimeRemaining(initialTotalTime);
    setHalfwayChimePlayed(false);
  }, [isManualMode, timeRemaining, isRunning, isAutoTimerPaused, isInTransition, initialTotalTime]);

  const advanceToNextPose = (useTransition: boolean = true) => {
    if (!selectedFlow) return;

    // Only play transition sound and delay for automatic advancement
    if (useTransition) {
      playTimerSound(YOGA_SOUND_REQUIRE[transitionSoundRef.current]);
      setIsInTransition(true);
      transitionTimeoutRef.current = setTimeout(() => {
        transitionTimeoutRef.current = null;
        setIsInTransition(false);
      }, transitionPauseMsRef.current);
    }

    const currentItem = selectedFlow.items[currentItemIndex];

    // Check if we're in a superset and need to advance within it
    if (isSuperset(currentItem)) {
      const nextPoseIndex = currentPoseInSuperset + 1;
      if (nextPoseIndex < currentItem.poses.length) {
        // Move to next pose in superset
        setCurrentPoseInSuperset(nextPoseIndex);
        setTimeRemaining(getScaledDuration(currentItem.poses[nextPoseIndex].duration));
        setHalfwayChimePlayed(false); // Reset for new pose
        // Superset timer continues counting
        return;
      }
    }

    // Move to next item in flow
    const nextItemIndex = currentItemIndex + 1;
    if (nextItemIndex < selectedFlow.items.length) {
      const nextItem = selectedFlow.items[nextItemIndex];
      setCurrentItemIndex(nextItemIndex);
      setCurrentPoseInSuperset(0);
      setHalfwayChimePlayed(false); // Reset for new pose

      if (isSuperset(nextItem)) {
        const scaledTotal = getScaledSupersetDuration(nextItem);
        setTimeRemaining(getScaledDuration(nextItem.poses[0].duration));
        setSupersetTimeRemaining(scaledTotal);
        setSupersetTotalDuration(scaledTotal);
      } else {
        setTimeRemaining(getScaledDuration(nextItem.duration));
        setSupersetTimeRemaining(0);
        setSupersetTotalDuration(0);
      }
    } else {
      // Flow complete
      cancelHalfwayPauseAndStop();
      sessionLog.end(true);
      setHalfwayChimePlayed(false);
      initializeFirstPose(selectedFlow);
    }
  };

  const goToPreviousPose = () => {
    if (isManualMode || !selectedFlow) return;

    // Manual navigation - pause timer, no transition sound or delay
    cancelHalfwayPauseAndStop();

    const currentItem = selectedFlow.items[currentItemIndex];

    // If in superset and not first pose, go to previous in superset
    if (isSuperset(currentItem) && currentPoseInSuperset > 0) {
      const prevPoseIndex = currentPoseInSuperset - 1;
      setCurrentPoseInSuperset(prevPoseIndex);
      setTimeRemaining(getScaledDuration(currentItem.poses[prevPoseIndex].duration));
      setHalfwayChimePlayed(false); // Reset for new pose
      // Recalculate superset remaining time
      const remainingDuration = currentItem.poses
        .slice(prevPoseIndex)
        .reduce((sum, pose) => sum + getScaledDuration(pose.duration), 0);
      setSupersetTimeRemaining(remainingDuration);
      return;
    }

    // Otherwise go to previous item
    if (currentItemIndex > 0) {
      const prevItemIndex = currentItemIndex - 1;
      const prevItem = selectedFlow.items[prevItemIndex];
      setCurrentItemIndex(prevItemIndex);
      setHalfwayChimePlayed(false); // Reset for new pose

      if (isSuperset(prevItem)) {
        // Go to last pose in previous superset
        const calculatedDuration = getScaledSupersetDuration(prevItem);
        setCurrentPoseInSuperset(prevItem.poses.length - 1);
        setTimeRemaining(getScaledDuration(prevItem.poses[prevItem.poses.length - 1].duration));
        setSupersetTimeRemaining(getScaledDuration(prevItem.poses[prevItem.poses.length - 1].duration));
        setSupersetTotalDuration(calculatedDuration);
      } else {
        setCurrentPoseInSuperset(0);
        setTimeRemaining(getScaledDuration(prevItem.duration));
        setSupersetTimeRemaining(0);
        setSupersetTotalDuration(0);
      }
    }
  };

  const goToNextPose = () => {
    if (isManualMode || !selectedFlow) return;
    // Manual navigation - pause timer, skip transition
    cancelHalfwayPauseAndStop();
    advanceToNextPose(false);
  };

  const handleSelectFlow = (flow: YogaFlow, multiplier: number = 1) => {
    if (!YOGA_FLOW_ENABLED) return; // flagged off — never enter flow mode
    setDurationMultiplier(multiplier);
    setSelectedFlow(flow);
    setIsManualMode(false);
    setShowFlowSelect(false);
    cancelHalfwayPauseAndStop();
    initializeFirstPose(flow, multiplier);

    // Save to storage
    storeData(YOGA_TIMER_APP_DATA, {
      selectedFlowId: flow.id,
      durationMultiplier: multiplier,
    });
  };

  const handleSelectManual = () => {
    setIsManualMode(true);
    setSelectedFlow(null);
    setShowFlowSelect(false);
    cancelHalfwayPauseAndStop();
    setTimeRemaining(initialTotalTime);

    // Save to storage
    storeData(YOGA_TIMER_APP_DATA, {
      selectedFlowId: "manual",
      yogaTotalInterval: initialTotalTime,
    });
  };

  const handleCenterIconPress = () => {
    // Flagged-off long flows only: in manual mode the pace list opens from the
    // menu. Always open the Pace list (save / create-new-Pace), whether the timer is
    // running or stopped. (Previously this paused a running timer and popped a
    // resume/reset overlay; the icon's job is Pace selection, not pausing.)
    setShowPaceList(true);
  };

  const handleTimerPress = () => {
    // Only allow timer click in manual mode or when no flow selected
    if (isManualMode) {
      setShowPicker(true);
    }
  };

  const handleStartStop = () => {
    if (miniFlow.flow) {
      // Stop pauses the flow, silently, as it does the pace timer.
      if (miniFlow.running) {
        stopTimerSound();
        miniFlow.pause();
      } else {
        miniFlow.resume();
      }
      return;
    }
    if (isRunning || isAutoTimerPaused || isInTransition) {
      // Pause (preserve all state)
      cancelHalfwayPauseAndStop();
      // Stop is silent. A bell here was tried with the breath sound and dropped:
      // "we don't need the end chime for yoga ... that doesn't work well for
      // the user" (user, 2026-12-17).
    } else {
      // Start or Resume
      setIsRunning(true);
      // Only play start sound if starting from beginning
      if (isManualMode && timeRemaining === initialTotalTime) {
        // Re-arm the half-mark for this fresh countdown. Switching paces mid-
        // cycle can leave the flag `true`, which made the first countdown after
        // a switch skip its half-mark chime (it self-corrected on the next loop).
        setHalfwayChimePlayed(false);
        playTimerSound(YOGA_SOUND_REQUIRE["bell"]);
      } else if (!isManualMode && selectedFlow) {
        const firstItem = selectedFlow.items[0];
        const firstPoseDuration = isSuperset(firstItem)
          ? getScaledDuration(firstItem.poses[0].duration)
          : getScaledDuration(firstItem.duration);
        if (currentItemIndex === 0 && currentPoseInSuperset === 0 && timeRemaining === firstPoseDuration) {
          playTimerSound(YOGA_SOUND_REQUIRE["bell"]);
        }
      }
    }
  };

  const handleResume = () => {
    setShowPauseOverlay(false);
    setIsRunning(true);
  };

  const handleStopFromPause = () => {
    setShowPauseOverlay(false);
    cancelHalfwayPauseAndStop();
    sessionLog.end(false);
    if (isManualMode) {
      setTimeRemaining(initialTotalTime);
    } else if (selectedFlow) {
      initializeFirstPose(selectedFlow);
    }
  };

  // Finish: a stopped practice is over. It is logged as completed and the timer
  // goes back to the start. User, 2026-12-22: "if yoga needs a start / pause /
  // finished button feature I think I can live with that."
  const handleFinish = () => {
    cancelHalfwayPauseAndStop();
    sessionLog.end(true);
    if (isManualMode) {
      setTimeRemaining(initialTotalTime);
    } else if (selectedFlow) {
      initializeFirstPose(selectedFlow);
    }
  };

  const handleSelectDifferentFlow = () => {
    setShowPauseOverlay(false);
    cancelHalfwayPauseAndStop();
    if (YOGA_FLOW_ENABLED) {
      setShowFlowSelect(true);
    }
  };

  // ─── Pace handlers ──────────────────────────────────────────────────────────

  // Apply pace values to current timer-settings state. Caller decides
  // whether to also mark this as the active pace.
  const applyPaceValuesToState = (
    p: TimerPace | TimerPaceInput,
  ) => {
    setInitialTotalTime(p.initialTotalTime);
    setTimeRemaining(p.initialTotalTime);
    setTransitionPauseMs(p.transitionPauseMs);
    setTransitionSound(p.transitionSound);
    setHalfMarkPauseMs(p.halfMarkPauseMs);
    setHalfMarkSound(p.halfMarkSound);
    setHalfMarkEnabled(p.halfMarkEnabled);
    setBreathSound(parseYogaBreathSound(p.breathSound));
  };

  // Snapshot of the current hamburger state — used to pre-fill the pace
  // form regardless of whether it's opened from the list or the hamburger.
  const currentSettingsAsPaceInput = (): TimerPaceInput => ({
    name: "",
    initialTotalTime,
    transitionPauseMs,
    transitionSound,
    halfMarkPauseMs,
    halfMarkSound,
    halfMarkEnabled,
    breathSound,
  });

  // Tap a pace in the list → load its values and remember it as active.
  const handleApplyPace = (pace: TimerPace) => {
    cancelHalfwayPauseAndStop();
    applyPaceValuesToState(pace);
    setActivePaceId(pace.id);
    saveActivePaceId(pace.id);
    setShowPaceList(false);
  };

  // Sadhana: load the card's timing like choosing a pace, then start (with
  // the start bell, as a fresh Start does). Like any pace choice it becomes the
  // tab's current settings; no saved pace is marked active.
  // Practice log: Start → Stop is a pause (state is kept), so a yoga session runs
  // across pauses and transitions until the user presses Finish, it sits idle for
  // ten minutes, or the flow completes. Each finished hold counts.
  // The breath sound: one breath per loop, for as long as the session is on.
  useAmbience(
    breathing.asset,
    isRunning || isAutoTimerPaused || isInTransition || miniFlow.running,
    lotusBreath.sync,
  );

  const sessionLog = useSessionLog("yoga", {
    active: isRunning || isAutoTimerPaused || isInTransition || miniFlow.running,
    finished: false,
    atRest: false,
    meta: () => {
      const card = sadhanaCardRef.current;
      sadhanaCardRef.current = null;
      const pace = paces.find((p) => p.id === activePaceId);
      const flowMode = !isManualMode && !!selectedFlow;
      // A mini flow started on its own (no pace underway) names the session.
      const mini = miniFlow.flow;
      return {
        name: mini ? `${mini.name} flow` : flowMode ? selectedFlow!.name : pace?.name ?? `${initialTotalTime} s holds`,
        plannedSec: null,
        settings: {
          mode: mini ? "mini-flow" : flowMode ? "flow" : "manual",
          flowId: mini ? mini.id : flowMode ? selectedFlow!.id : null,
          durationMultiplier: flowMode ? durationMultiplier : null,
          holdSec: flowMode || mini ? null : initialTotalTime,
          transitionPauseMs,
          halfMarkEnabled,
          halfMarkPauseMs: halfMarkEnabled ? halfMarkPauseMs : null,
          transitionSound,
          halfMarkSound,
          breathSound,
          paceId: activePaceId,
        },
        sadhana: card,
      };
    },
  });

  useSadhanaRequest("yoga", settingsLoaded && pacesLoaded && flowLoaded, (card) => {
    cancelHalfwayPauseAndStop();
    miniFlow.clear();
    sessionLog.end(false); // a card always starts a fresh session
    sadhanaCardRef.current = { id: card.id, name: card.name };
    const held = stackFlows(card);
    stackOpenedRef.current = false;
    setStack(held && { id: card.id, name: card.name, flows: held });
    if (held) ringFocusRef.current = LOTUS;
    // A flow's card plays the flow and leaves the pace as it was, stopped.
    const flow = getMiniFlow(card.yoga.flowId);
    if (flow) {
      ringFocusRef.current = flow.id;
      setSadhanaStart(flow);
      return;
    }
    // A card linked to a saved pace plays that pace and makes it active, so
    // the title is the pace's name (Hatha, Vinyasa). If the pace has been
    // deleted, the card's own settings are used, with no active pace.
    const linked = getPaceById(paces, card.yoga.paceId);
    if (linked) {
      applyPaceValuesToState(linked);
      setActivePaceId(linked.id);
      saveActivePaceId(linked.id);
      setSadhanaStart("pace");
      return;
    }
    applyPaceValuesToState({
      name: card.name,
      initialTotalTime: card.yoga.holdSec,
      transitionPauseMs: card.yoga.transitionPauseMs,
      // A card's own sounds when it has them, else the tab's current ones.
      transitionSound: knownCue(card.yoga.transitionSound) ?? transitionSound,
      halfMarkPauseMs: card.yoga.halfMarkPauseMs,
      halfMarkSound: knownCue(card.yoga.halfMarkSound) ?? halfMarkSound,
      halfMarkEnabled: card.yoga.halfMarkEnabled,
      breathSound: card.yoga.breathSound !== undefined ? parseYogaBreathSound(card.yoga.breathSound) : breathSound,
    });
    setActivePaceId(null);
    saveActivePaceId(null);
    setSadhanaStart("pace");
  });
  const resetNudge = flowNudge.reset;
  useEffect(() => {
    if (!sessionLog.isOpen) resetNudge(); // each practice counts its own breaths
  }, [sessionLog.isOpen, resetNudge]);
  useEffect(() => {
    if (!stack) return;
    if (sessionLog.isOpen) stackOpenedRef.current = true;
    else if (stackOpenedRef.current) setStack(null);
  }, [stack, sessionLog.isOpen]);
  useEffect(() => {
    if (!sadhanaStart) return;
    setSadhanaStart(null);
    if (sadhanaStart === "pace") handleStartStop();
    else handleStartMiniFlow(sadhanaStart);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once, with this render's settings
  }, [sadhanaStart]);

  // "+ Create new Pace" in the list — opens form pre-filled with current
  // hamburger state (matches "Save as Pace" from hamburger for consistency).
  const handleOpenCreateFromList = () => {
    setPaceFormMode("create");
    setPaceFormInitial(currentSettingsAsPaceInput());
    setEditingPaceId(null);
    setShowPaceList(false);
    setPaceFormVisible(true);
  };

  // Hamburger "Save as Pace" button — opens form pre-filled with current values.
  const handleOpenCreateFromHamburger = () => {
    setPaceFormMode("create");
    setPaceFormInitial(currentSettingsAsPaceInput());
    setEditingPaceId(null);
    setPaceFormVisible(true);
  };

  // Swipe Edit on a pace row.
  const handleOpenEditPace = (pace: TimerPace) => {
    setPaceFormMode("edit");
    setPaceFormInitial({
      name: pace.name,
      initialTotalTime: pace.initialTotalTime,
      transitionPauseMs: pace.transitionPauseMs,
      transitionSound: pace.transitionSound,
      halfMarkPauseMs: pace.halfMarkPauseMs,
      halfMarkSound: pace.halfMarkSound,
      halfMarkEnabled: pace.halfMarkEnabled,
      breathSound: parseYogaBreathSound(pace.breathSound),
    });
    setEditingPaceId(pace.id);
    setShowPaceList(false);
    setPaceFormVisible(true);
  };

  // Swipe Delete on a pace row (after confirmation prompt in the list modal).
  const handleDeletePace = async (pace: TimerPace) => {
    await deletePace(pace.id);
    setPaces((prev) => prev.filter((p) => p.id !== pace.id));
    if (activePaceId === pace.id) {
      setActivePaceId(null);
      saveActivePaceId(null);
      // Leave hamburger settings as-is — user can pick another pace or keep tweaking
    }
  };

  // Form Save — routes to addPace or updatePace based on mode.
  const handlePaceFormSave = async (values: TimerPaceInput) => {
    if (paceFormMode === "create") {
      const newPace = await addPace(values);
      setPaces((prev) => [newPace, ...prev]);
      // A freshly created pace becomes the active one — the user just
      // chose & named these settings, presumably they want to use them now.
      // Stop first (like handleApplyPace) so the pace LOADS but does not start:
      // creating from the center icon while a flow is running must not leave the
      // timer running into the new pace.
      cancelHalfwayPauseAndStop();
      applyPaceValuesToState(newPace);
      setActivePaceId(newPace.id);
      saveActivePaceId(newPace.id);
    } else if (paceFormMode === "edit" && editingPaceId) {
      const updated = await updatePace(editingPaceId, values);
      if (updated) {
        setPaces((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p)),
        );
        // If we just edited the active pace, re-apply its (possibly changed) values.
        if (editingPaceId === activePaceId) {
          applyPaceValuesToState(updated);
        }
      }
    }
    setPaceFormVisible(false);
    setEditingPaceId(null);
  };

  const handlePaceFormCancel = () => {
    setPaceFormVisible(false);
    setEditingPaceId(null);
  };

  // "Restore defaults" — resets the hamburger state to the values a user
  // sees on first install and exits any active pace.
  const handleRestoreDefaults = () => {
    cancelHalfwayPauseAndStop();
    setInitialTotalTime(DEFAULT_PACE_SETTINGS.initialTotalTime);
    setTimeRemaining(DEFAULT_PACE_SETTINGS.initialTotalTime);
    setTransitionPauseMs(DEFAULT_PACE_SETTINGS.transitionPauseMs);
    setTransitionSound(DEFAULT_PACE_SETTINGS.transitionSound);
    setHalfMarkPauseMs(DEFAULT_PACE_SETTINGS.halfMarkPauseMs);
    setHalfMarkSound(DEFAULT_PACE_SETTINGS.halfMarkSound);
    setHalfMarkEnabled(DEFAULT_PACE_SETTINGS.halfMarkEnabled);
    setBreathSound(DEFAULT_YOGA_BREATH_SOUND);
    setActivePaceId(null);
    saveActivePaceId(null);
    setShowPaceList(false);
  };

  // A manual edit to any pace-defining setting (timer length or a transition
  // option) means the current settings no longer match the active saved pace,
  // so drop the pace association — the title reverts to "Pace". The edited
  // values are kept; only the link is cleared.
  const clearActivePaceOnEdit = () => {
    if (activePaceId !== null) {
      setActivePaceId(null);
      saveActivePaceId(null);
    }
  };

  // Get current, previous, and next poses for display with asset fallback logic
  const getCurrentPose = (): YogaPose | null => {
    if (isManualMode || !selectedFlow) return null;
    const currentItem = selectedFlow.items[currentItemIndex];
    if (isSuperset(currentItem)) {
      return currentItem.poses[currentPoseInSuperset];
    }
    return currentItem;
  };

  const getCurrentAssetId = (): string | undefined => {
    if (isManualMode || !selectedFlow) return undefined;
    const currentItem = selectedFlow.items[currentItemIndex];
    if (isSuperset(currentItem)) {
      const pose = currentItem.poses[currentPoseInSuperset];
      // Use pose's assetId if available, otherwise fall back to superset's assetId
      return pose.assetId || currentItem.assetId;
    }
    return currentItem.assetId;
  };

  const getPreviousPose = (): YogaPose | null => {
    if (isManualMode || !selectedFlow) return null;

    const currentItem = selectedFlow.items[currentItemIndex];

    // If in superset and not first pose, show previous in superset
    if (isSuperset(currentItem) && currentPoseInSuperset > 0) {
      return currentItem.poses[currentPoseInSuperset - 1];
    }

    // Otherwise show previous item
    if (currentItemIndex > 0) {
      const prevItem = selectedFlow.items[currentItemIndex - 1];
      if (isSuperset(prevItem)) {
        return prevItem.poses[prevItem.poses.length - 1]; // Last pose of previous superset
      }
      return prevItem;
    }

    return null;
  };

  const getPreviousAssetId = (): string | undefined => {
    if (isManualMode || !selectedFlow) return undefined;

    const currentItem = selectedFlow.items[currentItemIndex];

    // If in superset and not first pose, get asset from previous pose in superset
    if (isSuperset(currentItem) && currentPoseInSuperset > 0) {
      const pose = currentItem.poses[currentPoseInSuperset - 1];
      return pose.assetId || currentItem.assetId;
    }

    // Otherwise get asset from previous item
    if (currentItemIndex > 0) {
      const prevItem = selectedFlow.items[currentItemIndex - 1];
      if (isSuperset(prevItem)) {
        const pose = prevItem.poses[prevItem.poses.length - 1];
        return pose.assetId || prevItem.assetId;
      }
      return prevItem.assetId;
    }

    return undefined;
  };

  const getNextPose = (): YogaPose | null => {
    if (isManualMode || !selectedFlow) return null;

    const currentItem = selectedFlow.items[currentItemIndex];

    // If in superset and not last pose, show next in superset
    if (
      isSuperset(currentItem) &&
      currentPoseInSuperset < currentItem.poses.length - 1
    ) {
      return currentItem.poses[currentPoseInSuperset + 1];
    }

    // Otherwise show next item
    if (currentItemIndex < selectedFlow.items.length - 1) {
      const nextItem = selectedFlow.items[currentItemIndex + 1];
      if (isSuperset(nextItem)) {
        return nextItem.poses[0]; // First pose of next superset
      }
      return nextItem;
    }

    return null;
  };

  const getNextAssetId = (): string | undefined => {
    if (isManualMode || !selectedFlow) return undefined;

    const currentItem = selectedFlow.items[currentItemIndex];

    // If in superset and not last pose, get asset from next pose in superset
    if (
      isSuperset(currentItem) &&
      currentPoseInSuperset < currentItem.poses.length - 1
    ) {
      const pose = currentItem.poses[currentPoseInSuperset + 1];
      return pose.assetId || currentItem.assetId;
    }

    // Otherwise get asset from next item
    if (currentItemIndex < selectedFlow.items.length - 1) {
      const nextItem = selectedFlow.items[currentItemIndex + 1];
      if (isSuperset(nextItem)) {
        const pose = nextItem.poses[0];
        return pose.assetId || nextItem.assetId;
      }
      return nextItem.assetId;
    }

    return undefined;
  };

  const getProgressText = (): string | null => {
    if (isManualMode || !selectedFlow) return null;

    const currentItem = selectedFlow.items[currentItemIndex];

    // Use custom progress text if available
    if (isSuperset(currentItem) && currentItem.progressText) {
      return currentItem.progressText;
    }

    const currentPose = getCurrentPose();
    if (currentPose?.progressText) {
      return currentPose.progressText;
    }

    return null;
  };

  const currentPose = getCurrentPose();
  const previousPose = getPreviousPose();
  const nextPose = getNextPose();
  const currentAssetId = getCurrentAssetId();
  const previousAssetId = getPreviousAssetId();
  const nextAssetId = getNextAssetId();
  const progressText = getProgressText();

  // Format current time
  const formatedTime: string = currentTime.toLocaleString("en-US", {
    timeStyle: "medium",
  });
  const [h, m, s, pam] = formatedTime.split(/:|\s/);

  const startStopLabel = miniFlow.flow
    ? miniFlow.running
      ? "Stop"
      : "Resume"
    : isRunning || isAutoTimerPaused || isInTransition
      ? "Stop"
      : timeRemaining > 0 && (isManualMode ? timeRemaining < initialTotalTime : true)
        ? "Resume"
        : "Start";

  // Stopped with the session still open: offer Finish beside Resume.
  const canFinish = !miniFlow.flow && startStopLabel !== "Stop" && sessionLog.isOpen;

  return (
    <View style={screenStyles.contentContainer}>
      {/* Hamburger button — manual mode only, absolute top-left */}
      {isManualMode && !miniFlow.flow && (
        <View style={styles.hamburgerContainer}>
          <HamburgerSvg
            testID="yoga-menu"
            onPress={() => {
              if (!showTimerSettings) cancelHalfwayPauseAndStop();
              setShowTimerSettings((prev) => !prev);
            }}
            color={yogaColors.instructionalText}
          />
        </View>
      )}

      {/* Content area - flex to prevent pushing button off screen */}
      <View style={[styles.contentArea, tier === "expanded" && styles.contentAreaExpanded]}>
      {/* Timer display - moved to top */}
      <View style={TimerStyles.vertBox}>
        <View style={TimerStyles.marginTop}>
          <Text style={styles.timerLabel}>{miniFlow.state?.phase === "move" ? "Move into" : "Remaining"}</Text>
        </View>
        <TouchableOpacity
          activeOpacity={isManualMode && !miniFlow.flow ? 0.7 : 1}
          onPress={handleTimerPress}
          disabled={!isManualMode || !!miniFlow.flow}
        >
          <Text style={styles.timerCountdown}>
            {formatMinutesSeconds(getTimePartsMinSec(miniFlow.state?.left ?? timeRemaining))}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Flow / Pace label — in manual mode shows the active pace name
          (or "Pace" placeholder if none loaded). When yoga-flow is enabled
          and a flow is selected, shows the flow name as before. */}
      <View style={styles.flowNameContainer}>
        <Text style={styles.flowName}>
          {miniFlow.flow
            ? miniFlow.flow.name
            : isManualMode
            ? stack
              ? stack.name
              : (activePaceId
                ? paces.find((p) => p.id === activePaceId)?.name ?? "Pace"
                : "Pace")
            : selectedFlow
              ? selectedFlow.name
              : "Select Flow"}
        </Text>
      </View>

      {/* Superset info - always reserve space, show content only when in superset */}
      {!isManualMode && selectedFlow && (
        <View style={styles.supersetInfoContainer}>
          {isSuperset(selectedFlow.items[currentItemIndex]) ? (
            <>
              <Text style={styles.supersetLabel}>
                {getSupersetName(selectedFlow.items[currentItemIndex] as YogaSuperset)} (pose {currentPoseInSuperset + 1} of {(selectedFlow.items[currentItemIndex] as YogaSuperset).poses.length} in superset)
              </Text>
              <Text style={styles.supersetTimer}>
                {formatMinutesSeconds(getTimePartsMinSec(supersetTimeRemaining))} remaining
              </Text>
            </>
          ) : (
            <View style={styles.supersetPlaceholder} />
          )}
        </View>
      )}

      {/* Horizontal pose layout - only show if not in manual mode */}
      {!isManualMode && (
        <View style={styles.poseContainer}>
          {/* Previous pose icon (clickable if exists) */}
          <TouchableOpacity
            style={styles.sideIconContainer}
            activeOpacity={previousPose ? 0.7 : 1}
            onPress={previousPose ? goToPreviousPose : undefined}
            disabled={!previousPose}
          >
            {previousPose && (
              <YogaAssetRenderer
                assetId={previousAssetId}
                width={50}
                height={50}
                color={yogaColors.poseNavIcon}
                style={styles.sideIcon}
              />
            )}
          </TouchableOpacity>

          {/* Current pose icon (clickable) */}
          <TouchableOpacity
            testID="yoga-center-icon"
            style={styles.centerIconContainer}
            activeOpacity={0.7}
            onPress={handleCenterIconPress}
          >
            {currentPose ? (
              <YogaAssetRenderer
                assetId={currentAssetId}
                width={120}
                height={120}
                color={yogaColors.poseCurrentIcon}
                isPlaying={isRunning}
              />
            ) : (
              <YogaAssetRenderer
                assetId={undefined}
                width={120}
                height={120}
                color={yogaColors.poseNavIcon}
                style={{ opacity: 0.55 }}
              />
            )}
          </TouchableOpacity>

          {/* Next pose icon (clickable if exists) */}
          <TouchableOpacity
            style={styles.sideIconContainer}
            activeOpacity={nextPose ? 0.7 : 1}
            onPress={nextPose ? goToNextPose : undefined}
            disabled={!nextPose}
          >
            {nextPose && (
              <YogaAssetRenderer
                assetId={nextAssetId}
                width={50}
                height={50}
                color={yogaColors.poseNavIcon}
                style={styles.sideIcon}
              />
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Manual mode: the mini flows, or the one underway. (Paces are in the menu.) */}
      {isManualMode &&
        (miniFlow.flow && miniFlow.state ? (
          <MiniFlowStage flow={miniFlow.flow} state={miniFlow.state} onPrevious={miniFlow.back} onNext={miniFlow.skip} />
        ) : (
          <PracticeStage
            ringShown={!paceRunning || ringPeek}
            scale={lotusBreath.scale}
            onReveal={() => {
              ringFocusRef.current = LOTUS; // a second tap by accident only puts it away
              peekAtRing();
            }}
            onRingTouch={() => {
              if (paceRunning) peekAtRing();
            }}
            nudge={flowNudge.nudge}
            onNudge={(flow) => {
              ringFocusRef.current = flow.id;
              handleStartMiniFlow(flow);
            }}
            ring={
              <MiniFlowRing
                key={stack?.id ?? "all"}
                flows={stack?.flows ?? MINI_FLOWS}
                done={miniFlowsDone.counts}
                initialFocus={ringFocusRef.current}
                onFocus={(id) => {
                  ringFocusRef.current = id;
                  if (paceRunning) peekAtRing();
                }}
                onStart={handleStartMiniFlow}
                // Starts or resumes, or goes back to the pace underway; stopping
                // stays with the Stop button.
                onLotus={() => (paceRunning ? endPeek() : handleStartStop())}
              />
            }
          />
        ))}

      {/* Pose name and description - fixed height container */}
      <View style={styles.poseInfoContainer}>
        {/* Progress text - always reserve space */}
        <View style={styles.progressTextContainer}>
          {progressText ? (
            <Text style={styles.progressText}>
              {progressText}{" "}
              <Text style={styles.progressTextLabel}>(Super Set)</Text>
            </Text>
          ) : (
            <View style={styles.progressTextPlaceholder} />
          )}
        </View>

        {currentPose ? (
          <>
            <Text style={styles.poseName}>{currentPose.name}</Text>
            {currentPose.description && (
              <Text style={styles.poseDescription}>
                {currentPose.description}
              </Text>
            )}
          </>
        ) : (
          <View style={styles.poseInfoPlaceholder} />
        )}
      </View>

      </View>

      {/* Current time - anchored above button */}
      <View style={TimerStyles.vertBox}>
        <Text style={styles.currentTimeLabel}>Current Time</Text>
        <Text style={styles.currentTime}>
          {h}:{m}:{s} <Text style={styles.currentTimePeriod}>{pam}</Text>
        </Text>
      </View>

      {/* Start/Stop/Resume button, with Finish once stopped */}
      <View style={[screenStyles.buttonContainer, styles.buttonRow]}>
        <TouchableOpacity testID="yoga-start-stop" activeOpacity={0.7} onPress={handleStartStop}>
          <View>
            <Text style={[TimerStyles.startButton, startStopLabel !== "Start" && TimerStyles.startButtonEngaged]}>
              {startStopLabel}
            </Text>
          </View>
        </TouchableOpacity>
        {miniFlow.flow && !miniFlow.running ? (
          <TouchableOpacity
            testID="mini-flow-leave"
            activeOpacity={0.7}
            onPress={handleLeaveMiniFlow}
            accessibilityRole="button"
            accessibilityLabel="Leave flow"
            accessibilityHint="Goes back to your practice without marking the flow complete"
          >
            <View>
              <Text style={TimerStyles.startButton}>Leave flow</Text>
            </View>
          </TouchableOpacity>
        ) : null}
        {canFinish ? (
          <TouchableOpacity
            testID="yoga-finish"
            activeOpacity={0.7}
            onPress={handleFinish}
            accessibilityRole="button"
            accessibilityLabel="Finish"
            accessibilityHint="Ends this practice and adds it to your history"
          >
            <View>
              <Text style={TimerStyles.startButton}>Finish</Text>
            </View>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Flow Select Modal */}
      <Modal
        visible={showFlowSelect}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowFlowSelect(false)}
      >
        <View style={styles.modalContainer}>
          <YogaFlowSelect
            onSelectFlow={handleSelectFlow}
            onSelectManual={handleSelectManual}
            onCancel={() => setShowFlowSelect(false)}
          />
        </View>
      </Modal>

      {/* Pause Overlay Modal */}
      <Modal
        visible={showPauseOverlay}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowPauseOverlay(false)}
      >
        <View style={styles.pauseOverlay}>
          <View style={styles.pauseMenu}>
            <TouchableOpacity
              style={styles.pauseButton}
              activeOpacity={0.7}
              onPress={handleResume}
            >
              <Text style={styles.pauseButtonText}>Resume</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.pauseButton}
              activeOpacity={0.7}
              onPress={handleStopFromPause}
            >
              <Text style={styles.pauseButtonText}>Reset</Text>
            </TouchableOpacity>

            {YOGA_FLOW_ENABLED && (
              <TouchableOpacity
                style={styles.pauseButton}
                activeOpacity={0.7}
                onPress={handleSelectDifferentFlow}
              >
                <Text style={styles.pauseButtonText}>Select Different Flow</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      {/* Timer Picker Modal - for manual mode */}
      <TimerPickerModal
        visible={showPicker}
        setIsVisible={setShowPicker}
        initialValue={getTimePartsMinSec(initialTotalTime)}
        onConfirm={(pickedDuration) => {
          const newTime = pickedDuration.minutes * 60 + pickedDuration.seconds;
          clearActivePaceOnEdit();
          setInitialTotalTime(newTime);
          setTimeRemaining(newTime);
          setShowPicker(false);
          cancelHalfwayPauseAndStop();

          // Save to storage
          storeData(YOGA_TIMER_APP_DATA, {
            selectedFlowId: "manual",
            yogaTotalInterval: newTime,
          });
        }}
        hideHours={true}
        modalTitle="Set Timer"
        onCancel={() => setShowPicker(false)}
        closeOnOverlayPress
        LinearGradient={LinearGradient}
        styles={timerPickerModalStyles}
        modalProps={{
          overlayOpacity: 0.2,
        }}
      />

      {/* Timer Settings Panel — slides down from top, manual mode only */}
      {isManualMode && (
        <TimerSettingsPanel
          visible={showTimerSettings}
          onClose={() => setShowTimerSettings(false)}
          transitionPauseMs={transitionPauseMs}
          onTransitionPauseMsChange={(v) => { clearActivePaceOnEdit(); setTransitionPauseMs(v); }}
          transitionSound={transitionSound}
          onTransitionSoundChange={(v) => { clearActivePaceOnEdit(); setTransitionSound(v); }}
          halfMarkPauseMs={halfMarkPauseMs}
          onHalfMarkPauseMsChange={(v) => { clearActivePaceOnEdit(); setHalfMarkPauseMs(v); }}
          halfMarkSound={halfMarkSound}
          onHalfMarkSoundChange={(v) => { clearActivePaceOnEdit(); setHalfMarkSound(v); }}
          halfMarkEnabled={halfMarkEnabled}
          onHalfMarkEnabledChange={(v) => { clearActivePaceOnEdit(); setHalfMarkEnabled(v); }}
          breathSound={breathSound}
          onBreathSoundChange={(v) => { clearActivePaceOnEdit(); setBreathSound(v); }}
          onSavePace={handleOpenCreateFromHamburger}
          paceName={paces.find((p) => p.id === activePaceId)?.name ?? null}
          onOpenPaces={() => {
            setShowTimerSettings(false);
            setShowPaceList(true);
          }}
        />
      )}

      {/* Pace list modal — opens from the menu's Pace row */}
      <PaceListModal
        visible={showPaceList}
        paces={paces}
        onClose={() => setShowPaceList(false)}
        onApply={handleApplyPace}
        onCreate={handleOpenCreateFromList}
        onEdit={handleOpenEditPace}
        onDelete={handleDeletePace}
        onRestoreDefaults={handleRestoreDefaults}
      />

      {/* Pace form modal — Create or Edit, used by list + hamburger entry points */}
      {paceFormInitial && (
        <PaceFormModal
          visible={paceFormVisible}
          mode={paceFormMode}
          initialValues={paceFormInitial}
          onSave={handlePaceFormSave}
          onCancel={handlePaceFormCancel}
        />
      )}
      {/* Save to Sadhana: top-right, opposite the hamburger. It saves what is in the
          centre of the ring: a flow, or with the lotus there, the current pace
          (Jarvis, 2026-12-22). Manual mode only, like the hamburger. */}
      <SaveToSadhanaButton
        hidden={!isManualMode || !!miniFlow.flow || isRunning || isAutoTimerPaused || isInTransition || showTimerSettings}
        card={() => {
          const flow = getMiniFlow(ringFocusRef.current);
          return {
            name: flow?.name ?? paces.find((p) => p.id === activePaceId)?.name ?? `${initialTotalTime} s holds`,
            tab: "yoga",
            yoga: {
              holdSec: initialTotalTime,
              transitionPauseMs,
              halfMarkPauseMs,
              halfMarkEnabled,
              transitionSound,
              halfMarkSound,
              breathSound,
              // Saved while a pace is active (any edit clears it): keep the link.
              ...(activePaceId ? { paceId: activePaceId } : {}),
              ...(flow ? { flowId: flow.id } : {}),
            },
          };
        }}
      />
    </View>
  );
}

// Explicit typing so each key resolves to a single, narrow style type.
// Without this, StyleSheet.create infers the broad ViewStyle | TextStyle | ImageStyle
// union for every key, which then fails to assign to <View style={...}> etc.
interface YogaViewStyles {
  // Layout
  contentArea: ViewStyle;
  contentAreaExpanded: ViewStyle;
  hamburgerContainer: ViewStyle;
  flowContentArea: ViewStyle;
  bottomSection: ViewStyle;
  buttonRow: ViewStyle;

  // Timer
  timerLabel: TextStyle;
  timerCountdown: TextStyle;
  currentTimeLabel: TextStyle;
  currentTime: TextStyle;
  currentTimePeriod: TextStyle;

  // Flow / Pace label
  flowNameContainer: ViewStyle;
  flowName: TextStyle;

  // Superset info
  supersetInfoContainer: ViewStyle;
  supersetLabel: TextStyle;
  supersetTimer: TextStyle;
  supersetPlaceholder: ViewStyle;

  // Progress text
  progressTextContainer: ViewStyle;
  progressText: TextStyle;
  progressTextLabel: TextStyle;
  progressTextPlaceholder: ViewStyle;

  // Pose container + icons
  poseContainer: ViewStyle;
  sideIconContainer: ViewStyle;
  sideIcon: ViewStyle;
  centerIconContainer: ViewStyle;

  // Pose info
  poseInfoContainer: ViewStyle;
  poseInfoPlaceholder: ViewStyle;
  poseName: TextStyle;
  poseDescription: TextStyle;

  // Modals / pause overlay
  modalContainer: ViewStyle;
  pauseOverlay: ViewStyle;
  pauseMenu: ViewStyle;
  pauseButton: ViewStyle;
  pauseButtonText: TextStyle;
}

/**
 * Factory over the three token sets this screen draws on. The typed
 * YogaViewStyles interface is preserved — CLAUDE.md requires it to avoid
 * union-inference errors, and it is just as useful on the factory's return type.
 */
const makeStyles = (
  colorTheme: AppColorTheme,
  yogaColors: YogaColors,
  yogaTypography: Record<string, TextStyle>,
) =>
  StyleSheet.create<YogaViewStyles>({
  // Layout
  contentArea: {
    flex: 1,
    alignItems: "center",
    width: "100%",
  },
  // Large screens only (iPad, and the tallest iPhones). contentArea is flex:1
  // with top-aligned content, so on a 13" iPad ~1000pt of slack opened up
  // between the pose icon and "Current Time". Centring collapses that into
  // symmetric margins. Deliberately NOT applied to compact/regular: there the
  // content can already fill the band, and centring an overflowing column
  // would clip it at BOTH ends.
  contentAreaExpanded: { justifyContent: "center", maxWidth: 640, alignSelf: "center" },
  // Hamburger button — absolute top-left, above all content
  hamburgerContainer: {
    position: "absolute",
    top: 12,
    left: 16,
    zIndex: 10,
  },
  flowContentArea: {
    flex: 1,
  },
  bottomSection: {
    marginTop: "auto",
  },
  buttonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },

  // Timer Styles
  timerLabel: {
    ...yogaTypography.timerLabel,
  },
  timerCountdown: {
    ...yogaTypography.timerCountdown,
  },
  currentTimeLabel: {
    ...yogaTypography.currentTimeLabel,
  },
  currentTime: {
    ...yogaTypography.currentTime,
  },
  currentTimePeriod: {
    ...yogaTypography.currentTimePeriod,
  },

  // Flow Name
  flowNameContainer: {
    marginTop: 4,
    paddingHorizontal: 20,
  },
  flowName: {
    ...yogaTypography.flowName,
  },

  // Superset Info
  supersetInfoContainer: {
    marginTop: 8,
    paddingHorizontal: 20,
    alignItems: "center",
    minHeight: 40, // Reserve space to prevent layout shift
  },
  supersetLabel: {
    fontSize: 14,
    fontWeight: "400",
    color: yogaColors.timerLabel,
    textAlign: "center",
    marginBottom: 4,
  },
  supersetTimer: {
    fontSize: 18,
    fontWeight: "300",
    color: yogaColors.timerCountdown,
    textAlign: "center",
  },
  supersetPlaceholder: {
    height: 40, // Match minHeight to maintain consistent spacing
  },

  // Progress Text
  progressTextContainer: {
    marginBottom: 2,
    paddingHorizontal: 30,
    minHeight: 10,
    justifyContent: "center",
  },
  progressText: {
    ...yogaTypography.progressText,
  },
  progressTextLabel: {
    ...yogaTypography.progressTextLabel,
  },
  progressTextPlaceholder: {
    height: 1,
  },

  // Pose Container
  poseContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingHorizontal: 20,
  },
  sideIconContainer: {
    width: 70,
    alignItems: "center",
    justifyContent: "center",
  },
  sideIcon: {
    opacity: yogaColors.poseNavIconOpacity,
  },
  centerIconContainer: {
    marginHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  // Pose Info
  poseInfoContainer: {
    marginTop: 0,
    paddingHorizontal: 30,
    maxHeight: 180,
    overflow: "hidden",
  },
  poseInfoPlaceholder: {
    height: 1,
  },
  poseName: {
    ...yogaTypography.poseName,
    marginBottom: 8,
  },
  poseDescription: {
    ...yogaTypography.instructionalCues,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colorTheme.backgroundColor,
  },
  pauseOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  pauseMenu: {
    backgroundColor: colorTheme.backgroundColor,
    borderRadius: 12,
    padding: 20,
    width: "80%",
    maxWidth: 300,
    borderWidth: 1,
    borderColor: colorTheme.outline,
  },
  pauseButton: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: 10,
    borderColor: colorTheme.outline,
    marginBottom: 12,
  },
  pauseButtonText: {
    fontSize: 18,
    color: colorTheme.fontColor,
    textAlign: "center",
  },
});
