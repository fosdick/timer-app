/**
 * The remove-ads promo: a banner at the top of the screen for a few seconds
 * when the app opens, telling people the ads can be removed. Separate from the
 * AdMob banner at the bottom (an AdMob house ad was considered; a banner of our
 * own suits the in-app purchase better).
 *
 * User, 2026-12-17: "a promo banner that alerts the user to the fact that it is
 * possible to remove the ads ... it would hide if the promo code was used";
 * "let's do a 5 second remove ad's banner at the top of the screen independent
 * of the ad mod banner when the app opens."
 *
 * Pure: the rule for when it shows, for the component in
 * components/ads/remove-ads-promo.tsx.
 */

/** How long the banner stays, once it has slid in. */
export const PROMO_SHOW_MS = 5000;

export interface PromoState {
  /** The entitlement, cache and promo-code checks have all finished. */
  adsResolved: boolean;
  /** Ads are on: no purchase, no remove-ads promo code. */
  displayAds: boolean;
  /** App Store screenshot runs show no ads and no promo. */
  screenshotMode: boolean;
  /** It has already shown since the app opened. */
  alreadyShown: boolean;
}

/**
 * Show it once per launch, only to someone who still sees ads, and only after
 * the checks have finished, so a buyer never sees it flash on a cold launch.
 */
export const shouldShowPromo = (s: PromoState): boolean =>
  s.adsResolved && s.displayAds && !s.screenshotMode && !s.alreadyShown;
