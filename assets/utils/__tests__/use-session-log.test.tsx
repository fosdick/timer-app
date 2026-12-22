/**
 * The practice log stays current while the app is open. Jarvis, 2026-12-22:
 * "the history list and other areas do not update when the sessions are done
 * unless the app is closed."
 */
import React from "react";
import { Text } from "react-native";
import { act, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  clearPracticeLog,
  deletePracticeSession,
  loadPracticeHistory,
  loadPracticeLog,
  restorePracticeLog,
  subscribePracticeLog,
  useSessionLog,
  type SessionLog,
} from "../use-session-log";
import { IDLE_CLOSE_MS } from "@/assets/data/practice-log";

jest.mock("@react-native-async-storage/async-storage", () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories are hoisted above imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

let api: SessionLog;
function Yoga({ active }: { active: boolean }) {
  api = useSessionLog("yoga", {
    active,
    finished: false,
    atRest: false,
    meta: () => ({ name: "Hatha", plannedSec: null, settings: {} }),
  });
  return <Text>yoga</Text>;
}
const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const logged = async () => (await loadPracticeLog()).sessions;
const shown = async () => (await loadPracticeHistory()).sessions;

/** Practise for 20 minutes, then press Stop. */
async function practiseAndStop() {
  const r = render(<Yoga active />);
  await wait(20 * 60_000);
  r.rerender(<Yoga active={false} />);
  await wait(50);
  return r;
}

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

test("a stopped session shows in the history at once, and listeners are told", async () => {
  const heard = jest.fn();
  const off = subscribePracticeLog(heard);
  const r = render(<Yoga active />);
  await wait(20 * 60_000);
  heard.mockClear();
  r.rerender(<Yoga active={false} />);
  await wait(50);
  expect(heard).toHaveBeenCalled();
  expect(await logged()).toHaveLength(0);
  expect(await shown()).toMatchObject([{ name: "Hatha", durationSec: 1200, outcome: "stopped" }]);
  off();
});

test("Finish logs it as completed, once, and closes the session", async () => {
  await practiseAndStop();
  expect(api.isOpen).toBe(true);
  act(() => api.end(true));
  await wait(50);
  expect(api.isOpen).toBe(false);
  expect(await logged()).toMatchObject([{ durationSec: 1200, outcome: "completed" }]);
  expect(await shown()).toHaveLength(1);
});

test("left stopped with the app open, it is logged after the idle limit", async () => {
  await practiseAndStop();
  await wait(IDLE_CLOSE_MS - 1000);
  expect(await logged()).toHaveLength(0);
  await wait(2000);
  expect(api.isOpen).toBe(false);
  expect(await logged()).toMatchObject([{ durationSec: 1200, outcome: "stopped" }]);
});

test("resuming before the limit keeps one session, and the idle clock starts over", async () => {
  const r = await practiseAndStop();
  await wait(IDLE_CLOSE_MS - 60_000);
  r.rerender(<Yoga active />);
  await wait(10 * 60_000);
  expect(api.isOpen).toBe(true);
  r.rerender(<Yoga active={false} />);
  await wait(50);
  expect(await shown()).toMatchObject([{ durationSec: 1800 }]);
});

test("deleting a session that is still open keeps it deleted", async () => {
  await practiseAndStop();
  const [s] = await shown();
  let after: unknown[] = [s];
  await act(async () => {
    after = (await deletePracticeSession(s.id)).sessions;
  });
  expect(after).toHaveLength(0);
  expect(api.isOpen).toBe(false);
  await wait(IDLE_CLOSE_MS + 1000);
  expect(await shown()).toHaveLength(0);
});

test("clearing takes the open session too, and Undo brings it back", async () => {
  await practiseAndStop();
  await act(async () => {
    const was = await clearPracticeLog();
    expect(await shown()).toHaveLength(0);
    await restorePracticeLog(was);
  });
  expect(await shown()).toHaveLength(1);
});
