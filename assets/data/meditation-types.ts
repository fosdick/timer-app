/**
 * Meditation types — HOW you sit, not how long.
 *
 * - Silent: the bells and nothing else.
 * - Japa: a mala of 108 chants in Jarvis's own voice, with a choice of mantra
 *   (assets/data/japa.ts). The count is always on screen ("54 / 108"), and the
 *   mantra sets the length: 108 chants, not a chosen time. User, 2026-12-15:
 *   "Japa with a choice of mantra, count always on, thing is that there needs to
 *   be a concept of duration to let the user know how long".
 * - Ocean: the Pranayama tab's ocean bed under the sit.
 * - Vagus: a metronome click every 6 s over the ocean bed — Jarvis's own
 *   Pranayama setup (Metronome at 6 s + Ocean, 5–10 min), which is what reaches
 *   the vagus nerve. A slow even breath, six seconds in and six out.
 *
 * Ambience ids refer to the Pranayama catalog (components/breath/breath-sounds),
 * so both tabs play the very same bed.
 */
export type MeditationTypeId = "silent" | "japa" | "ocean" | "vagus";

export interface MeditationType {
  id: MeditationTypeId;
  label: string;
  /** One line, shown under the picker. */
  blurb: string;
  /** Ambience id from the Pranayama catalog; omitted = silence. */
  ambienceId?: string;
  /** Metronome click interval in seconds; omitted = no clicks. */
  pulseSec?: number;
  available: boolean;
}

/** The Vagus pace — also the lotus's open and close time. */
export const VAGUS_PULSE_SEC = 6;

export const MEDITATION_TYPES: MeditationType[] = [
  {
    id: "silent",
    label: "Silent",
    blurb: "Bells mark the start and the end. Nothing else.",
    available: true,
  },
  {
    id: "japa",
    label: "Japa",
    blurb: "Sit with a chanted mantra: a mala of 108 repetitions, or several.",
    available: true,
  },
  {
    id: "ocean",
    label: "Ocean",
    blurb: "Sit with the sound of the ocean.",
    ambienceId: "ocean",
    available: true,
  },
  {
    id: "vagus",
    label: "Vagus",
    blurb: "Inhale on one click, exhale on the next — 6 seconds each, over the ocean.",
    ambienceId: "ocean",
    pulseSec: VAGUS_PULSE_SEC,
    available: true,
  },
];

export const DEFAULT_MEDITATION_TYPE: MeditationTypeId = "silent";

export const meditationType = (id: MeditationTypeId): MeditationType =>
  MEDITATION_TYPES.find((t) => t.id === id) ?? MEDITATION_TYPES[0];

/** Session lengths offered as presets, in seconds. */
export const MEDITATION_PRESETS = [300, 600, 900, 1200, 1800] as const;

export const DEFAULT_MEDITATION_SEC = 600;

export const presetLabel = (sec: number): string => `${Math.round(sec / 60)} min`;
