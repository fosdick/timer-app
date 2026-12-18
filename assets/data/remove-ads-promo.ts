/**
 * The remove-ads promo: a banner at the top of the screen for a few seconds,
 * telling people the ads can be removed. Separate from the AdMob banner at the
 * bottom (an AdMob house ad was considered; a banner of our own suits the
 * in-app purchase better).
 *
 * User, 2026-12-17: "a promo banner that alerts the user to the fact that it is
 * possible to remove the ads ... it would hide if the promo code was used";
 * "let's do a 5 second remove ad's banner at the top of the screen independent
 * of the ad mod banner when the app opens." Then, after living with it: "let's
 * have it say 5 extra seconds and show once on each tab for every time it's
 * open. i rarely close the app, and i barely read what it said or even noticed
 * it ... contrast can be a touch higher so it pops out a bit."
 *
 * So: 10 seconds, once on each tab per open, where an open is a launch or a
 * return from the background.
 *
 * Pure: the rule for when it shows, for the component in
 * components/ads/remove-ads-promo.tsx.
 */

/** How long the banner stays, once it has slid in: 5 s, plus 5 extra. */
export const PROMO_SHOW_MS = 10000;

/** The tabs it shows on, by route path: Sadhana, Pranayama, Yoga, Meditation. */
export const PROMO_TABS = ["/", "/pranayama", "/yoga", "/meditation"] as const;

export interface PromoState {
  /** The entitlement, cache and promo-code checks have all finished. */
  adsResolved: boolean;
  /** Ads are on: no purchase, no remove-ads promo code. */
  displayAds: boolean;
  /** App Store screenshot runs show no ads and no promo. */
  screenshotMode: boolean;
  /** The route on screen. */
  pathname: string;
  /** Tabs it has already shown on since the app was last opened. */
  shownOn: readonly string[];
}

/**
 * Show it on a tab it has not shown on since the app was opened, only to
 * someone who still sees ads, and only after the checks have finished, so a
 * buyer never sees it flash on a cold launch.
 */
export const shouldShowPromo = (s: PromoState): boolean =>
  s.adsResolved &&
  s.displayAds &&
  !s.screenshotMode &&
  (PROMO_TABS as readonly string[]).includes(s.pathname) &&
  !s.shownOn.includes(s.pathname);
