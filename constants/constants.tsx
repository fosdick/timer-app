interface ConstantsType {
  PURCHASES_API_KEY: string;
  ENTITLEMENT_IDENTIFIER: string;
  USER_SETTINGS_DATA: string;
  ADMOD_ADUNIT_ID: string;
  SUPPORT_EMAIL: string;
  REMOVE_ADS_DATA_KEY: string;
  CONTACT_EMAIL: string;
}

export const Constants: ConstantsType = {
  PURCHASES_API_KEY: "appl_UyuTSCzlxJTScOsnzdZYXCsGfQn",
  ENTITLEMENT_IDENTIFIER: "timer-app-yoga-no-ads",
  USER_SETTINGS_DATA: "user-settings-data",
  ADMOD_ADUNIT_ID: "ca-app-pub-9298793039154739/4696334699",
  SUPPORT_EMAIL: "app.support@fastmail.fm",
  REMOVE_ADS_DATA_KEY: "remove-ads-data-key",
  CONTACT_EMAIL: "timerapp.yoga@fastmail.fm",
};

export const YOGA_FLOW_ENABLED = false;

/**
 * Stacks: circles on the sphere that hold yoga flows, made by dropping one flow
 * on another. On hold (Jarvis, 2026-12-22: "a fun idea, but it's nearly
 * impossible to do it in practice. let's hold off on this"). While false, none can be made or added to.
 */
export const STACKS_ENABLED: boolean = false;
