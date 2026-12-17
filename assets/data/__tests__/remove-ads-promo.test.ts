import { PROMO_SHOW_MS, shouldShowPromo, type PromoState } from "../remove-ads-promo";

const base: PromoState = { adsResolved: true, displayAds: true, screenshotMode: false, alreadyShown: false };

describe("the remove-ads promo", () => {
  it("stays 5 seconds", () => {
    expect(PROMO_SHOW_MS).toBe(5000);
  });

  it("shows once a launch to someone who still sees ads", () => {
    expect(shouldShowPromo(base)).toBe(true);
    expect(shouldShowPromo({ ...base, alreadyShown: true })).toBe(false);
  });

  it("hides when the ads are removed: a purchase or the promo code", () => {
    expect(shouldShowPromo({ ...base, displayAds: false })).toBe(false);
  });

  it("waits for the checks, so a buyer never sees it flash", () => {
    expect(shouldShowPromo({ ...base, adsResolved: false })).toBe(false);
  });

  it("never shows in a screenshot run", () => {
    expect(shouldShowPromo({ ...base, screenshotMode: true })).toBe(false);
  });
});
