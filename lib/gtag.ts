export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void
    dataLayer?: unknown[]
    __sakeLegacySearchQuery?: string
  }
}

function trackEvent(name: string, params: Record<string, unknown>) {
  if (typeof window === 'undefined' || !GA_MEASUREMENT_ID) return
  window.dataLayer = window.dataLayer || []
  if (!window.gtag) {
    window.gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args)
    }
  }
  window.gtag('event', name, params)
}

type PurchaseClick = { sake_id: string; mall: string; source_flow: string }

export function trackPurchaseLinkClick(params: PurchaseClick, isAffiliate: boolean) {
  if (isAffiliate) trackAffiliateClick(params)
  else trackEvent('marketplace_untracked_click', params)
}

export function trackSearchResultClick(params: { sake_id: string; has_priced_offer: number }) {
  trackEvent('search_result_click', params)
}

export function trackAffiliateClick(params: { sake_id: string; mall: string; source_flow: string }) {
  trackEvent('affiliate_click', params)
}

export function trackAffiliateClickAttempt(params: { sake_id: string; mall: string; source_flow: string; environment: 'nonproduction' }) {
  trackEvent('affiliate_click_attempt', params)
}

export function trackDiagnosisStart() {
  trackEvent('diagnosis_start', {})
}

export function trackDiagnosisComplete(params: { type_id: string }) {
  trackEvent('diagnosis_complete', params)
}

export function trackFavoriteAdd(params: { sake_slug: string }) {
  trackEvent('favorite_add', params)
}

export function trackFavoriteRemove(params: { sake_slug: string }) {
  trackEvent('favorite_remove', params)
}

export function trackCompareAdd(params: { sake_slug: string; compare_count: number }) {
  trackEvent('compare_add', params)
}

// A settled keyword result, not a form submission. Do not forward arbitrary
// strings or pass through extra properties, even from a mistyped caller.
export function trackSearchResults(resultCount: number, unconfirmedCount: number) {
  if (!Number.isInteger(resultCount) || resultCount < 0 || resultCount > 10000
    || !Number.isInteger(unconfirmedCount) || unconfirmedCount < 0 || unconfirmedCount > 10000) return
  trackEvent('search_results_settled', {
    result_count: resultCount,
    unconfirmed_count: unconfirmedCount,
    no_result: Number(resultCount === 0 && unconfirmedCount === 0),
  })
}
