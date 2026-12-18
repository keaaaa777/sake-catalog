// A small, time-limited fallback for confirmed exact matches missed by the feed.
export const RAKUTEN_REVIEW_VALID_FOR_MS = 28 * 86400000

/** @param {string} url @returns {string | null} */
function rakutenItemKey(url) {
  try {
    const link = new URL(url)
    const target = link.hostname === 'hb.afl.rakuten.co.jp'
      ? new URL(link.searchParams.get('pc') ?? '')
      : link
    if (link.protocol !== 'https:' || target.protocol !== 'https:' || target.hostname !== 'item.rakuten.co.jp') return null
    const key = target.pathname.replace(/\/+$/, '')
    return /^\/[^/]+\/[^/]+$/.test(key) ? key : null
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
 * @param {Record<string, string>} [unavailableItems]
 * @returns {T[]}
 */
export function includeReviewedRakutenOffer(feedOffers, reviewed, reviewedAt, fetchedAt, now = Date.now(), unavailableItems = {}) {
  const isBlocked = (/** @type {string | null} */ key, /** @type {string} */ observedAt) => {
    if (!key || !Object.hasOwn(unavailableItems, key)) return false
    const stockoutAt = Date.parse(unavailableItems[key])
    const observedTimestamp = Date.parse(observedAt)
    return Number.isFinite(stockoutAt) && (!Number.isFinite(observedTimestamp) || stockoutAt >= observedTimestamp)
  }

  const currentOffers = feedOffers.filter((offer) => !isBlocked(rakutenItemKey(offer.affiliateUrl), offer.fetchedAt ?? fetchedAt))
  const reviewedTimestamp = Date.parse(reviewedAt)
  if (!reviewed || !Number.isFinite(reviewedTimestamp) || now >= reviewedTimestamp + RAKUTEN_REVIEW_VALID_FOR_MS) {
    return currentOffers
  }

  const key = rakutenItemKey(reviewed.affiliateUrl)
  if (!key || isBlocked(key, reviewedAt)) return currentOffers
  const sameItem = (/** @type {T} */ offer) => rakutenItemKey(offer.affiliateUrl) === key
  if (currentOffers.some((offer) => sameItem(offer) && Date.parse(offer.fetchedAt ?? fetchedAt) >= reviewedTimestamp)) {
    return currentOffers
  }
  return [...currentOffers.filter((offer) => !sameItem(offer)), reviewed]
}
