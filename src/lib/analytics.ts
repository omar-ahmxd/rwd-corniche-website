/* Google Analytics 4 and Google Ads, in one place.

   Why this exists: the old WordPress site carried a gtag.js snippet, and
   RWD's GA4 property was fed through it. When rwd.in moved to this site at
   the end of October 2026 nothing replaced it, and GA4 went silent from
   28 Oct. RWD asked for it back.

   These are public IDs, printed into every page's HTML by design, not
   secrets. They live here rather than in an env var so that a dashboard
   setting can never quietly drop them at build time. An empty string means
   that thing is off: with no GA_ID, the site loads no Google tag at all.

   The privacy policy (src/pages/legal/privacy.astro) says what this does.
   Change it if you change this. */

/* GA4 → Admin → Data streams → the www.rwd.in web stream → Measurement ID. */
export const GA_ID = '';

/* Google Ads conversion for a delivered enquiry, as "AW-123456789/AbCdEf…".
   The ads agency supplies it. Optional: GA4's generate_lead event can also be
   imported into Google Ads as a conversion instead. */
export const ADS_LEAD_SEND_TO = '';

const MEASUREMENT = /^G-[A-Z0-9]{4,}$/;
const ADS = /^AW-\d+\/[\w-]+$/;

export interface Analytics {
  ga: string;
  /* The AW- account part, for its own gtag('config'). */
  adsAccount: string;
  adsSendTo: string;
}

/* Validated: a typo in an ID gives you no tag, not a broken one. Returns null
   when nothing is configured, so the layout prints nothing. */
export function analyticsConfig(
  ga: string = GA_ID,
  adsSendTo: string = ADS_LEAD_SEND_TO,
): Analytics | null {
  const g = ga.trim();
  const a = adsSendTo.trim();
  const gaOk = MEASUREMENT.test(g);
  const adsOk = ADS.test(a);
  if (!gaOk && !adsOk) return null;
  return {
    ga: gaOk ? g : '',
    adsAccount: adsOk ? a.split('/')[0] : '',
    adsSendTo: adsOk ? a : '',
  };
}
