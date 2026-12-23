/**
 * Mini flows on the Yoga tab: tapped mid-hatha, the flow plays, is marked
 * complete, and hatha carries on, all as one logged session.
 */
import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@/assets/utils/sounds", () => ({ playStoppableCue: jest.fn(async () => {}) }));
jest.mock("@/assets/utils/use-ambience", () => ({ useAmbience: jest.fn() }));
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return { useFocusEffect: (fn: () => void) => useEffect(fn, [fn]), router: { navigate: jest.fn() } };
});
jest.mock("expo-av", () => ({ Audio: { Sound: { createAsync: jest.fn() } }, Video: () => null, ResizeMode: {} }));
jest.mock("expo-linear-gradient", () => ({ LinearGradient: () => null }));
jest.mock("react-native-timer-picker", () => ({ TimerPickerModal: () => null }));

import YogaView from "@/components/yoga-view";
import { SadhanaCardsProvider, useSadhanaCards } from "@/components/sadhana/sadhana-cards";
import { SadhanaLaunchProvider, useSadhanaLaunch } from "@/components/sadhana/sadhana-launch";
import type { SadhanaCard } from "@/assets/data/sadhana";
import { GATE_FLOW, HEADSTAND_FLOW, MINI_FLOWS, miniFlowSeconds } from "@/assets/data/mini-flows";
import { playStoppableCue } from "@/assets/utils/sounds";
import { useAmbience } from "@/assets/utils/use-ambience";
import { loadPracticeHistory, loadPracticeLog } from "@/assets/utils/use-session-log";

// A whole flow is some 400 one-second steps: more than the 5 s default on a busy machine.
jest.setTimeout(60_000);

const cues = () => (playStoppableCue as jest.Mock).mock.calls.length;
/** Pass `sec` seconds one at a time, so the screen reacts between them as it does live. */
const pass = async (sec: number) => {
  for (let i = 0; i < sec; i++) await act(async () => void (await jest.advanceTimersByTimeAsync(1000)));
};
const open = async () => {
  const s = render(<YogaView />);
  await pass(1);
  return s;
};

/** From the lotus: the first tap brings the headstand to the centre, the second starts it. */
const startHeadstand = (s: Awaited<ReturnType<typeof open>>) => {
  // Over a running pace, a touch brings the ring back first.
  if (s.queryByTestId("breathing-lotus")) fireEvent.press(s.getByTestId("breathing-lotus"));
  fireEvent.press(s.getByTestId("mini-flow-headstand"));
  expect(s.queryByTestId("mini-flow-stage")).toBeNull();
  fireEvent.press(s.getByTestId("mini-flow-headstand"));
};

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date("2026-12-23T14:00:00Z") });
  jest.clearAllMocks();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

test("tapped mid-hatha: plays through, is marked complete, and hatha carries on in the same session", async () => {
  const s = await open();
  expect(s.queryByTestId("mini-flow-headstand-done")).toBeNull();
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(8);

  startHeadstand(s);
  await pass(1);
  expect(s.getByTestId("mini-flow-stage")).toBeTruthy();
  expect(s.getByText("Wide-legged fold")).toBeTruthy();
  const before = cues();
  await pass(miniFlowSeconds(HEADSTAND_FLOW) - 2);
  expect(cues() - before).toBe(HEADSTAND_FLOW.steps.length - 1); // one call per change
  expect(s.getByTestId("mini-flow-stage")).toBeTruthy();
  await pass(2);

  expect(s.queryByTestId("mini-flow-stage")).toBeNull();
  expect(s.getByTestId("mini-flow-headstand-done")).toBeTruthy();
  expect(s.getByText("Stop")).toBeTruthy(); // hatha is running again
  expect((useAmbience as jest.Mock).mock.calls.at(-1)[1]).toBe(true);
  expect((await loadPracticeLog()).sessions).toHaveLength(0); // still the one open session

  await pass(12);
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(1);
  fireEvent.press(s.getByTestId("yoga-finish"));
  await pass(1);
  const { sessions } = await loadPracticeLog();
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ kind: "yoga", outcome: "completed", settings: { mode: "manual" }, counts: { "flow:headstand": 1 } });
  expect(sessions[0].durationSec).toBeGreaterThan(miniFlowSeconds(HEADSTAND_FLOW) + 15);
});

test("the tick survives reopening the screen today, and is gone tomorrow", async () => {
  await AsyncStorage.setItem(
    "yoga_mini_flows_done",
    JSON.stringify({ v: 1, date: "2026-12-23", counts: { headstand: 1 } }),
  );
  const s = await open();
  expect(s.getByTestId("mini-flow-headstand-done")).toBeTruthy();
  s.unmount();
  jest.setSystemTime(new Date("2026-12-24T14:00:00Z"));
  const t = await open();
  expect(t.queryByTestId("mini-flow-headstand-done")).toBeNull();
});

test("stopping pauses the flow; leaving it goes back to hatha without a tick", async () => {
  const s = await open();
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(5);
  startHeadstand(s);
  await pass(20);
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(60);
  expect(s.getByText("Resume")).toBeTruthy();
  expect(s.getByText("Wide-legged fold")).toBeTruthy(); // did not move on while stopped
  fireEvent.press(s.getByTestId("mini-flow-leave"));
  await pass(2);
  expect(s.queryByTestId("mini-flow-stage")).toBeNull();
  expect(s.queryByTestId("mini-flow-headstand-done")).toBeNull();
  expect(s.getByText("Stop")).toBeTruthy();
});

test("started on its own, the flow is logged as its own completed session", async () => {
  const s = await open();
  startHeadstand(s);
  await pass(miniFlowSeconds(HEADSTAND_FLOW) + 2);
  expect(s.getByText("Start")).toBeTruthy();
  const { sessions } = await loadPracticeHistory();
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ name: "Headstand flow", outcome: "completed", settings: { flowId: "headstand" } });
});

test("paces are chosen from the menu", async () => {
  const s = await open();
  expect(s.queryByTestId("yoga-center-icon")).toBeNull();
  fireEvent.press(s.getByTestId("yoga-menu"));
  await pass(1);
  fireEvent.press(s.getByTestId("yoga-open-paces"));
  await pass(1);
  fireEvent.press(s.getByText("Vinyasa"));
  await pass(1);
  expect(s.getByText("Vinyasa")).toBeTruthy(); // once: the lotus belongs to no pace
});

test("the centred lotus starts the practice, and does not stop it", async () => {
  const s = await open();
  fireEvent.press(s.getByTestId("mini-flow-lotus"));
  await pass(3);
  expect(s.getByText("Stop")).toBeTruthy();
  fireEvent.press(s.getByTestId("breathing-lotus"));
  await pass(1);
  fireEvent.press(s.getByTestId("mini-flow-lotus")); // back to the breathing lotus
  await pass(1);
  expect(s.queryByTestId("mini-flow-ring")).toBeNull();
  expect(s.getByText("Stop")).toBeTruthy();
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(1);
  fireEvent.press(s.getByTestId("mini-flow-lotus"));
  await pass(1);
  expect(s.getByText("Stop")).toBeTruthy(); // resumed
});

test("stopped in the pause between poses, the timer is ready for the next pose and starts again", async () => {
  const s = await open();
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  for (let i = 0; i < 60 && !s.queryByText("00:00"); i++) await pass(1);
  expect(s.getByText("00:00")).toBeTruthy();
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(1);
  expect(s.getByText("00:30")).toBeTruthy();
  expect(s.getByTestId("yoga-finish")).toBeTruthy(); // the same practice, paused
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  await pass(3);
  expect(s.queryByText("00:00")).toBeNull();
  expect(s.queryByText("00:30")).toBeNull();
});

test("previous goes back a pose, is not offered on the first, and keeps a stopped flow stopped", async () => {
  const s = await open();
  startHeadstand(s);
  await pass(2);
  expect(s.queryByTestId("mini-flow-previous")).toBeNull();
  fireEvent.press(s.getByTestId("mini-flow-next"));
  await pass(2);
  expect(s.getByText("2 of 7")).toBeTruthy();
  fireEvent.press(s.getByTestId("yoga-start-stop"));
  fireEvent.press(s.getByTestId("mini-flow-previous"));
  await pass(10);
  expect(s.getByText("1 of 7")).toBeTruthy();
  expect(s.getByText("00:05")).toBeTruthy();
  expect(s.getByText("Resume")).toBeTruthy();
});

test("the ring follows the scroll, and goes on past both ends", async () => {
  const s = await open();
  const ring = s.getByTestId("mini-flow-ring");
  const centred = () => s.getAllByRole("button", { selected: true }).map((b) => b.props.accessibilityLabel);
  expect(centred()).toEqual(["Practice, no flow"]);
  const n = MINI_FLOWS.length + 1;
  const start = 50 * n; // the lotus in the middle lap
  const step = async (index: number) => {
    fireEvent.scroll(ring, {
      nativeEvent: {
        contentOffset: { x: index * 128, y: 0 },
        contentSize: { width: 101 * n * 128, height: 184 },
        layoutMeasurement: { width: 402, height: 184 },
      },
    });
    await pass(1);
  };
  // The list draws further icons only once it has been laid out.
  fireEvent(ring, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 184 } } });
  fireEvent(ring, "contentSizeChange", 101 * n * 128, 184);
  let at = start;
  /** One icon at a time, as a finger does: the list draws only what is near. */
  const scrollTo = async (index: number) => {
    while (at !== index) await step((at += Math.sign(index - at)));
  };
  await scrollTo(start + 1);
  expect(centred()).toEqual(["Headstand flow, 7 min"]);
  await scrollTo(start + n); // once round
  expect(centred()).toEqual(["Practice, no flow"]);
  await scrollTo(start - 1); // back past the first: the last
  expect(centred()[0]).toMatch(new RegExp(`^${MINI_FLOWS.at(-1)!.name} flow`));
});

describe("a pace running", () => {
  const yoga = { holdSec: 30, transitionPauseMs: 5000, halfMarkPauseMs: 5000, halfMarkEnabled: true };
  /** My Sadhana holds Hatha, then the flows named. */
  const withMySadhana = async (flows: string[]) => {
    const cards = [
      { id: "hatha", name: "Hatha", tab: "yoga", yoga },
      ...flows.map((f) => ({ id: `card-${f}`, name: f, tab: "yoga", yoga: { ...yoga, flowId: f } })),
    ];
    await AsyncStorage.setItem("sadhana_cards", JSON.stringify({ v: 1, cards }));
    await AsyncStorage.setItem("my_sadhana", JSON.stringify({ v: 1, items: cards.map((c) => c.id) }));
    const s = render(
      <SadhanaCardsProvider>
        <YogaView />
      </SadhanaCardsProvider>,
    );
    await pass(1);
    return s;
  };
  /** Seconds until `id` is there, or null if it has not come within `max`. */
  const until = async (there: () => boolean, max: number) => {
    for (let t = 0; t <= max; t++) {
      if (there()) return t;
      await pass(1);
    }
    return null;
  };

  test("the lotus breathes alone; a touch brings the ring, which goes when left alone", async () => {
    const s = await open();
    expect(s.queryByTestId("breathing-lotus")).toBeNull();
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    await pass(2);
    expect(s.queryByTestId("mini-flow-ring")).toBeNull();
    fireEvent.press(s.getByTestId("breathing-lotus"));
    await pass(6);
    expect(s.getByTestId("mini-flow-ring")).toBeTruthy();
    expect(s.queryByTestId("mini-flow-stage")).toBeNull(); // it did not start anything
    fireEvent.press(s.getByTestId("mini-flow-headstand")); // choosing keeps it
    await pass(6);
    expect(s.getByTestId("mini-flow-ring")).toBeTruthy();
    await pass(4);
    expect(s.queryByTestId("mini-flow-ring")).toBeNull();
    expect(s.getByText("Stop")).toBeTruthy();
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    await pass(1);
    expect(s.getByTestId("mini-flow-ring")).toBeTruthy(); // stopped: the ring is back
    expect(s.queryByTestId("breathing-lotus")).toBeNull();
  });

  test("after 24 breaths an undone flow takes the lotus's place for one breath, and comes again", async () => {
    const s = await withMySadhana(["gate"]);
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    const shown = () => !!s.queryByTestId("flow-nudge-gate");
    const first = (await until(shown, 400))!;
    expect(first).toBeGreaterThanOrEqual(24 * 12);
    expect(first).toBeLessThanOrEqual(24 * 12 + 54); // the breath after the next change of pose
    await pass(2);
    expect(s.queryByTestId("lotus")).toBeNull(); // in its place, not beside it
    const stayed = 2 + (await until(() => !shown(), 90))!;
    expect(stayed).toBeGreaterThanOrEqual(11);
    expect(stayed).toBeLessThanOrEqual(14); // one breath, and the fade
    expect(s.getByTestId("lotus")).toBeTruthy();
    expect(await until(shown, 400)).toBeGreaterThanOrEqual(24 * 12 - 2);

    fireEvent.press(s.getByTestId("flow-nudge-gate"));
    await pass(1);
    expect(s.getByTestId("mini-flow-stage")).toBeTruthy();
    for (let i = 0; i < GATE_FLOW.steps.length; i++) {
      fireEvent.press(s.getByTestId("mini-flow-next"));
      await pass(1);
    }
    expect(s.getByTestId("mini-flow-gate-done")).toBeTruthy(); // its tick, before the lotus returns
    await pass(10);
    expect(s.getByTestId("breathing-lotus")).toBeTruthy();
    expect(await until(shown, 400)).toBeNull(); // done today
  });

  test("two undone flows take turns", async () => {
    const s = await withMySadhana(["gate", "headstand"]);
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    expect(await until(() => !!s.queryByTestId("flow-nudge-gate"), 400)).not.toBeNull();
    expect(await until(() => !!s.queryByTestId("flow-nudge-headstand"), 450)).not.toBeNull();
  });

  test("no flows in My Sadhana, no nudge", async () => {
    const s = await withMySadhana([]);
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    expect(await until(() => s.queryAllByTestId(/^flow-nudge/).length > 0, 420)).toBeNull();
  });
});

describe("the bookmark and the circle it makes", () => {
  let cards: SadhanaCard[] = [];
  let launch: (card: SadhanaCard) => void = () => {};
  const Probe = () => {
    cards = useSadhanaCards().cards;
    launch = useSadhanaLaunch();
    return null;
  };
  const openWithSadhana = async () => {
    const s = render(
      <SadhanaCardsProvider>
        <SadhanaLaunchProvider>
          <YogaView />
          <Probe />
        </SadhanaLaunchProvider>
      </SadhanaCardsProvider>,
    );
    await pass(1);
    fireEvent.press(s.getByTestId("yoga-menu"));
    await pass(1);
    fireEvent.press(s.getByTestId("yoga-open-paces"));
    await pass(1);
    fireEvent.press(s.getByText("Vinyasa"));
    await pass(1);
    // Choosing a pace leaves the menu panel open; the bookmark is hidden behind it.
    if (!s.queryByTestId("save-to-sadhana")) fireEvent.press(s.getByTestId("yoga-menu"));
    await pass(1);
    return s;
  };
  /** Press the bookmark and accept the name it suggests. */
  const bookmark = async (s: Awaited<ReturnType<typeof openWithSadhana>>) => {
    const prompt = jest.spyOn(Alert, "prompt").mockImplementation(() => {});
    fireEvent.press(s.getByTestId("save-to-sadhana"));
    const buttons = prompt.mock.calls[0][2] as { text: string; onPress?: (name?: string) => void }[];
    await act(async () => buttons.find((b) => b.text === "Save")!.onPress!(prompt.mock.calls[0][4]));
    prompt.mockRestore();
    return cards.at(-1)!;
  };

  test("saves the flow in the centre, or the pace when the lotus is there", async () => {
    const s = await openWithSadhana();
    const pace = await bookmark(s);
    expect(pace.name).toBe("Vinyasa");
    expect(pace).not.toHaveProperty("yoga.flowId");
    fireEvent.press(s.getByTestId("mini-flow-headstand"));
    expect(await bookmark(s)).toMatchObject({ name: "Headstand", tab: "yoga", yoga: { flowId: "headstand" } });
  });

  test("the flow's circle plays it as its own session, leaving the pace alone", async () => {
    const s = await openWithSadhana();
    // Left part way through a vinyasa session, stopped.
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    await pass(15);
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    await pass(1);
    fireEvent.press(s.getByTestId("mini-flow-headstand"));
    const id = "yoga-flow-circle";
    const yoga = { holdSec: 99, transitionPauseMs: 0, halfMarkPauseMs: 0, halfMarkEnabled: false, flowId: "headstand" };
    act(() => launch({ id, name: "My headstand", tab: "yoga", yoga }));
    await pass(3);
    expect(s.getByTestId("mini-flow-stage")).toBeTruthy();
    await pass(miniFlowSeconds(HEADSTAND_FLOW) + 2);

    expect(s.getByTestId("mini-flow-headstand-done")).toBeTruthy();
    expect(s.getByText("Vinyasa")).toBeTruthy();
    expect(s.getByText("00:10")).toBeTruthy();
    expect(s.getByText("Start")).toBeTruthy(); // the pace does not start by itself
    const { sessions } = await loadPracticeHistory();
    const mine = sessions.filter((x) => x.sadhanaId === id); // what ticks it in My Sadhana
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ name: "Headstand flow", outcome: "completed" });
    expect(sessions).toHaveLength(2);
  });

  test("a stack plays its pace with only its flows in the ring, until its session is finished", async () => {
    const s = await openWithSadhana();
    const id = "yoga-stack";
    const yoga = { holdSec: 30, transitionPauseMs: 0, halfMarkPauseMs: 0, halfMarkEnabled: false, flowIds: ["headstand"] };
    act(() => launch({ id, name: "Morning", tab: "yoga", yoga }));
    await pass(3);
    expect(s.getByText("Morning")).toBeTruthy();
    expect(s.getByText("Stop")).toBeTruthy(); // the pace is running
    expect(s.queryByTestId("mini-flow-stage")).toBeNull(); // the flow waits to be tapped
    fireEvent.press(s.getByTestId("breathing-lotus"));
    expect(s.getByTestId("mini-flow-headstand")).toBeTruthy();
    expect(s.queryByTestId("mini-flow-gate")).toBeNull();

    fireEvent.press(s.getByTestId("mini-flow-headstand"));
    fireEvent.press(s.getByTestId("mini-flow-headstand"));
    await pass(2);
    expect(s.getByTestId("mini-flow-stage")).toBeTruthy();
    for (let i = 0; i < HEADSTAND_FLOW.steps.length; i++) {
      fireEvent.press(s.getByTestId("mini-flow-next"));
      await pass(1);
    }
    expect(s.getByTestId("mini-flow-headstand-done")).toBeTruthy();
    expect(s.queryByTestId("mini-flow-gate")).toBeNull(); // still the stack

    await pass(10);
    fireEvent.press(s.getByTestId("yoga-start-stop"));
    await pass(1);
    expect(s.queryByTestId("mini-flow-gate")).toBeNull(); // stopped, not finished
    fireEvent.press(s.getByTestId("yoga-finish"));
    await pass(1);
    expect(s.queryByText("Morning")).toBeNull();
    expect(s.getByTestId("mini-flow-gate")).toBeTruthy(); // every flow again
    const { sessions } = await loadPracticeHistory();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ sadhanaId: id, counts: { "flow:headstand": 1 } });
  });
});
