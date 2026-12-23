/**
 * Yoga breath sounds — a continuous sound that paces the breath through a
 * flow (ujjayi): it swells as you breathe in and falls back as you breathe
 * out. Unlike the transition and half-mark cues, it is not a moment but a
 * loop that plays for the whole session. The timer stays visual.
 *
 * Each sound is ONE breath, rendered in Sound Lab's Breath Swell tab, plus
 * 1 s: use-ambience crossfades its two players for 1 s at every joint, so this
 * file repeats every breath exactly. To add a tempo, render and sync it there,
 * then add it here.
 */
export type YogaBreathSoundId = "none" | "ocean-breath";

export interface YogaBreathSound {
  id: YogaBreathSoundId;
  label: string;
  /** Tempo, shown under the name. */
  detail?: string;
  /** Seconds in, and out: the lotus opens and closes with the sound. */
  halfSec?: number;
  /** require()'d audio module, or null for none. */
  asset: number | null;
}

export const YOGA_BREATH_SOUNDS: YogaBreathSound[] = [
  { id: "none", label: "None", asset: null },
  {
    id: "ocean-breath",
    label: "Ocean breath",
    detail: "5 s in · 5 s out",
    halfSec: 5,
    // Meditative ocean, shaped loop, 5 in / 5 out, chosen by ear 2026-12-15.
    asset: require("../sounds/meditative-breath-5-0-5-0.wav"),
  },
];

export const DEFAULT_YOGA_BREATH_SOUND: YogaBreathSoundId = "none";

/** A stored value back to a known id; anything unknown is none. */
export const parseYogaBreathSound = (raw: unknown): YogaBreathSoundId =>
  YOGA_BREATH_SOUNDS.some((s) => s.id === raw) ? (raw as YogaBreathSoundId) : DEFAULT_YOGA_BREATH_SOUND;

export const getYogaBreathSound = (id: YogaBreathSoundId | undefined): YogaBreathSound =>
  YOGA_BREATH_SOUNDS.find((s) => s.id === id) ?? YOGA_BREATH_SOUNDS[0];
