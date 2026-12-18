import { PROMO_SHOW_MS, shouldShowPromo, type PromoState } from "../remove-ads-promo";

const base: PromoState = {
  adsResolved: true,
  displayAds: true,
  screenshotMode: false,
  pathname: "/",
  shownOn: [],
};

describe("the remove-ads promo", () => {
  it("stays 10 seconds: 5, plus 5 extra", () => {
    expect(PROMO_SHOW_MS).toBe(10000);
  });

  it("shows once on each tab per open", () => {
    expect(shouldShowPromo(base)).toBe(true);
    expect(shouldShowPromo({ ...base, shownOn: ["/"] })).toBe(false);
    expect(shouldShowPromo({ ...base, pathname: "/yoga", shownOn: ["/"] })).toBe(true);
    for (const pathname of ["/", "/pranayama", "/yoga", "/meditation"]) {
      expect(shouldShowPromo({ ...base, pathname })).toBe(true);
    }
  });

  it("shows only on the four tabs, not on settings or preferences", () => {
    expect(shouldShowPromo({ ...base, pathname: "/settings" })).toBe(false);
    expect(shouldShowPromo({ ...base, pathname: "/user-preferences" })).toBe(false);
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
