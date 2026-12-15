import {
  DEFAULT_YOGA_BREATH_SOUND,
  YOGA_BREATH_SOUNDS,
  getYogaBreathSound,
  parseYogaBreathSound,
} from "../yoga-breath-sounds";
import { DEFAULT_PACE_SETTINGS } from "../yoga-paces";

describe("yoga breath sounds", () => {
  it("default to none, everywhere", () => {
    expect(DEFAULT_YOGA_BREATH_SOUND).toBe("none");
    expect(DEFAULT_PACE_SETTINGS.breathSound).toBe("none");
    expect(getYogaBreathSound("none").asset).toBeNull();
  });

  it("offer the ocean breath, with a sound", () => {
    const ocean = YOGA_BREATH_SOUNDS.find((s) => s.id === "ocean-breath");
    expect(ocean?.label).toBe("Ocean breath");
    expect(ocean?.asset).not.toBeNull();
  });

  it("read stored values safely: unknown or missing is none", () => {
    expect(parseYogaBreathSound("ocean-breath")).toBe("ocean-breath");
    expect(parseYogaBreathSound(undefined)).toBe("none");
    expect(parseYogaBreathSound("rain")).toBe("none");
    expect(parseYogaBreathSound(7)).toBe("none");
  });
});
