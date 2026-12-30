// Exact listings checked on 2026-12-18 (JST) unless dated separately.
// Keep manual corrections separate from the automatically generated cache.
export const RAKUTEN_REVIEWED_AT = '2026-12-18T00:26:00Z'

/** @typedef {{ itemPrice: number, itemName?: string, checkedAt?: string } | { unavailable: 'out_of_stock' | 'not_found' }} Review */

/** @type {Record<string, Review>} */
const reviews = {
  // 2026-12-30 JST: seller reports stockout; recheck before restoring.
  '/sakayainoue/4582214470108': { unavailable: 'out_of_stock' },
  '/jizake-watanabe/1012008': { unavailable: 'out_of_stock' },

  // 2026-12-25 JST: exact ordinary-label 一歩己 listing returned a retailer 404.
  // Recheck before manually removing this block; it is not a discontinued product.
  '/mighty-liquors/sa172109': { unavailable: 'not_found' },
  '/kaze-sake/10002066': { itemPrice: 3800, itemName: '【2026年10月】田酒 特別純米 秋田酒こまち 720ml' },
  '/ko-enterprise/bessenmorohaku': { itemPrice: 27500, checkedAt: '2026-12-20T15:06:20Z' },
  '/mighty-liquors/10000879': { unavailable: 'not_found' },
  '/shidukuya/kubota008': { unavailable: 'out_of_stock' },
  '/chigiri/denshu-tokujun-nama720': { unavailable: 'out_of_stock' },
  '/ko-enterprise/10000197': { unavailable: 'out_of_stock' },
  '/liquor-boss/31529b': { unavailable: 'not_found' },
  '/liquor-boss/31529bc2': { unavailable: 'not_found' },
  '/liquor-boss/31529': { unavailable: 'not_found' },
  '/itosaketen/10002023-2': { unavailable: 'not_found' }, // Separate あがらの田商品.
  '/yamasake/6860': { unavailable: 'out_of_stock' },
  '/cocodecow/r499jy': { unavailable: 'out_of_stock' },
}

/** @param {string} url @returns {Review | undefined} */
export function getRakutenOfferReview(url) {
  try {
    const link = new URL(url)
    const target = link.hostname === 'hb.afl.rakuten.co.jp'
      ? new URL(link.searchParams.get('pc') ?? '')
      : link
    if (target.hostname !== 'item.rakuten.co.jp') return undefined
    const key = target.pathname.replace(/\/+$/, '')
    return Object.hasOwn(reviews, key) ? reviews[key] : undefined
  } catch {
    return undefined
  }
}

/** @param {string} url */
export function isRakutenOfferUnavailable(url) {
  const review = getRakutenOfferReview(url)
  return Boolean(review && 'unavailable' in review)
}

/**
 * @template {{ affiliateUrl: string, itemPrice: number | null, itemName: string }} T
 * @param {T} offer
 * @param {string} fetchedAt
 * @returns {T | null}
 */
export function applyRakutenOfferReview(offer, fetchedAt) {
  const review = getRakutenOfferReview(offer.affiliateUrl)
  if (!review) return offer
  if ('unavailable' in review) return null
  // Prefer a newer official feed over a point-in-time manual price check.
  if (Date.parse(fetchedAt) >= Date.parse(review.checkedAt ?? RAKUTEN_REVIEWED_AT)) return offer
  return { ...offer, itemPrice: review.itemPrice, itemName: review.itemName ?? offer.itemName }
}
