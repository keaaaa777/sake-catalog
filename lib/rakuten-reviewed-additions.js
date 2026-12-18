// A small, time-limited fallback for confirmed exact matches missed by the feed.
export const RAKUTEN_REVIEW_VALID_FOR_MS = 28 * 86400000

/** @param {string} url @returns {string | null} */
function rakutenItemKey(url) {
  try {
    const link = new URL(url)
    const target = link.hostname === 'hb.afl.rakuten.co.jp'
      ? new URL(link.searchParams.get('pc') ?? '')
      : link
    return target.hostname === 'item.rakuten.co.jp' ? target.pathname.replace(/\/+$/, '') : null
  } catch {
    return null
  }
}

/**
 * @template {{ affiliateUrl: string, fetchedAt?: string }} T
 * @param {T[]} feedOffers
 * @param {T | undefined} reviewed
 * @param {string} reviewedAt
 * @param {string} fetchedAt
 * @param {number} [now]
 * @returns {T[]}
 */
export function includeReviewedRakutenOffer(feedOffers, reviewed, reviewedAt, fetchedAt, now = Date.now()) {
  const reviewedTimestamp = Date.parse(reviewedAt)
  if (!reviewed || !Number.isFinite(reviewedTimestamp) || now >= reviewedTimestamp + RAKUTEN_REVIEW_VALID_FOR_MS) {
    return feedOffers
  }

  const key = rakutenItemKey(reviewed.affiliateUrl)
  if (!key) return feedOffers
  const sameItem = (/** @type {T} */ offer) => rakutenItemKey(offer.affiliateUrl) === key
  if (feedOffers.some((offer) => sameItem(offer) && Date.parse(offer.fetchedAt ?? fetchedAt) >= reviewedTimestamp)) return feedOffers
  return [...feedOffers.filter((offer) => !sameItem(offer)), reviewed]
}
