/** The Today dialog: today's practice only, measured against the minutes a day. */
import { render } from "@testing-library/react-native";

import { DEFAULT_PRACTICE_GOALS } from "@/assets/data/practice-goals";
import { totalsByKind, type PracticeLog, type PracticeSession } from "@/assets/data/practice-log";

jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));

import { KindBars } from "@/components/practice-history";
import { TodayDialog } from "@/components/sadhana/TodayDialog";

const session = (kind: PracticeSession["kind"], localDate: string, min: number): PracticeSession =>
  ({ v: 1, id: `${kind}-${localDate}`, kind, name: kind, localDate, durationSec: min * 60, outcome: "completed" }) as unknown as PracticeSession;

const log: PracticeLog = {
  v: 1,
  sessions: [
    session("yoga", "2026-12-22", 60), // yesterday
    session("yoga", "2026-12-23", 10),
    session("meditation", "2026-12-23", 20),
  ],
};

test("shows today alone against the daily goal", () => {
  const s = render(<TodayDialog visible totals={totalsByKind(log, "2026-12-23", 1)} onClose={jest.fn()} />);
  expect(s.getByText("Today")).toBeTruthy();
  expect(s.getByText("10 min today · 1 session")).toBeTruthy();
  expect(s.getByText("Goal 40 min")).toBeTruthy();
  expect(s.getByText("None today")).toBeTruthy(); // Pranayama
  expect(s.getByText("Goal 20 min · ✓ Met")).toBeTruthy();
});

test("the week's bars keep their own wording and goal", () => {
  const s = render(<KindBars totals={totalsByKind(log, "2026-12-23", 3)} goals={DEFAULT_PRACTICE_GOALS} />);
  expect(s.getByText("1 h 10 min this week · 2 sessions")).toBeTruthy();
  expect(s.getByText("Goal 2 h 40 min")).toBeTruthy();
});
