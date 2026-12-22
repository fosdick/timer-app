/**
 * The post session transition: a finished sit or breath practice is logged at
 * once, then rests on black with its sound still playing until a touch.
 */
import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@/assets/utils/sounds", () => ({ playStart: jest.fn(), playEndChime: jest.fn() }));
jest.mock("@/assets/utils/use-ambience", () => ({ useAmbience: jest.fn() }));
jest.mock("@/assets/utils/use-japa-player", () => ({
  useJapaPlayer: () => ({ play: jest.fn(), stopAll: jest.fn() }),
}));
jest.mock("expo-router", () => ({ useFocusEffect: () => {}, router: { navigate: jest.fn() } }));
jest.mock("expo-av", () => ({
  Audio: { Sound: { createAsync: jest.fn(async () => ({ sound: {}, status: { isLoaded: false } })) } },
}));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: () => null }));
// The length wheel, so a test can set a sit of a few seconds.
const mockWheel: { confirm?: (p: { hours: number; minutes: number; seconds: number }) => void } = {};
jest.mock("react-native-timer-picker", () => ({
  TimerPickerModal: (p: { onConfirm: typeof mockWheel.confirm }) => {
    mockWheel.confirm = p.onConfirm;
    return null;
  },
}));
jest.mock("@/components/breath/breath-sounds", () => ({
  ...jest.requireActual("@/components/breath/breath-sounds"),
  getClickSound: () => ({ play: jest.fn() }),
}));

import MeditationScreen from "@/components/meditation/MeditationScreen";
import BreathScreen from "@/components/breath/BreathScreen";
import { POST_FADE_IN_MS, POST_FADE_OUT_MS } from "@/components/PostSessionTransition";
import { playEndChime } from "@/assets/utils/sounds";
import { useAmbience } from "@/assets/utils/use-ambience";
import { loadPracticeLog } from "@/assets/utils/use-session-log";

const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
/** Whether Meditation's ambient sound was asked to play in the latest render. */
const playing = () => {
  const [asset, on] = (useAmbience as jest.Mock).mock.calls.at(-1);
  return asset != null && on;
};

/** On to the end bell a tick at a time, so the screen reacts between ticks as it does live. */
const untilBell = async () => {
  for (let i = 0; i < 1000 && !(playEndChime as jest.Mock).mock.calls.length; i++) await wait(100);
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

test("Meditation: logged at the end, rests with its sound, and a touch brings the screen back", async () => {
  const s = render(<MeditationScreen />);
  await wait(0);
  fireEvent.press(s.getByTestId("meditation-type-ocean"));
  act(() => mockWheel.confirm?.({ hours: 0, minutes: 0, seconds: 12 }));
  fireEvent.press(s.getByTestId("meditation-start-stop"));
  await wait(8_000); // the count-in, then the sit starts
  await untilBell();

  expect(playEndChime).toHaveBeenCalledTimes(1);
  expect((await loadPracticeLog()).sessions).toMatchObject([{ kind: "meditation", outcome: "completed" }]);
  expect(s.getByTestId("post-session")).toBeTruthy();
  expect(playing()).toBe(true);

  // It holds for as long as you like, and that time is not practice.
  await wait(POST_FADE_IN_MS + 30_000);
  expect(s.getByTestId("post-session")).toBeTruthy();
  expect(playing()).toBe(true);
  const { sessions } = await loadPracticeLog();
  expect(sessions).toHaveLength(1);
  expect(sessions[0].durationSec).toBeLessThanOrEqual(13);

  fireEvent(s.getByTestId("post-session"), "pressIn");
  expect(playing()).toBe(false);
  await wait(POST_FADE_OUT_MS + 100);
  expect(s.queryByTestId("post-session")).toBeNull();
  s.unmount();
}, 20_000);

test("Meditation: Stop goes straight back, with no transition", async () => {
  const s = render(<MeditationScreen />);
  await wait(0);
  fireEvent.press(s.getByTestId("meditation-start-stop"));
  await wait(20_000);
  fireEvent.press(s.getByTestId("meditation-start-stop"));
  await wait(1000);
  expect(s.queryByTestId("post-session")).toBeNull();
  s.unmount();
}, 20_000);

test("Pranayama: logged at the end, rests until a touch, then the menu is back", async () => {
  await AsyncStorage.setItem(
    "breath_timer_data",
    JSON.stringify({ breathPatternId: "metronome", breathTotalSec: 12 }),
  );
  const s = render(<BreathScreen />);
  await wait(10);
  fireEvent.press(s.getByTestId("breath-start-stop"));
  await wait(8_000);
  await untilBell();

  expect((await loadPracticeLog()).sessions).toMatchObject([{ kind: "breath", outcome: "completed" }]);
  await wait(POST_FADE_IN_MS + 1000);
  fireEvent(s.getByTestId("post-session"), "pressIn");
  await wait(POST_FADE_OUT_MS + 100);
  expect(s.queryByTestId("post-session")).toBeNull();
  expect(playEndChime).toHaveBeenCalledTimes(1);
  s.unmount();
}, 20_000);
