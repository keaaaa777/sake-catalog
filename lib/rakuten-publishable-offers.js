import { includeReviewedRakutenOffer } from './rakuten-reviewed-additions.js'
import { applyRakutenOfferReview } from './rakuten-offer-review.js'
import { matchesVerifiedRakutenOffer, reviewedRakutenDisplayTitle } from './rakuten-offer-identity.js'

// 価格が通常の1本(720ml前後)の値段と誤解される商品は、オファーとして扱わない。
// Product構造化データの price も実際の価格と食い違ってしまう。
// - 複数本: 「720ml×6本」「2本セット」「2本詰合せ」「ケース販売」
//   (「×1本」や「1ケース(12本)まで同梱可」のような1本売りは対象外)
// - ふるさと納税: 表示額は価格ではなく寄附額
// - 小容量を含む: 「180ml / 300ml / 720ml」のように、価格が小瓶のものになっている
const MULTI_PACK = /詰合|詰め合|\d\s*本詰|[×xX✕*]\s*([2-9]|\d{2,})\s*本|([2-9]|\d{2,})\s*本\s*(セット|組|入)|ケース販売|[×xX✕*]\s*\d*\s*ケース/
const FURUSATO = /ふるさと納税|返礼品|寄附/
const SMALL_BOTTLE = /(^|[^\d])(180|200|300|500)\s*ml/i

/** @param {{ itemName: string }} offer */
export function isExcludedOffer(offer) {
  return [MULTI_PACK, FURUSATO, SMALL_BOTTLE].some((pattern) => pattern.test(offer.itemName))
}

// Production uses this same function as the offline catalogue audit.
/**
 * @template {{ affiliateUrl: string, itemName: string, itemPrice: number | null, availability: number | null, fetchedAt?: string }} T
 * @param {string} slug
 * @param {T[]} offers
 * @param {T | undefined} reviewed
 * @param {string} reviewedAt
 * @param {string} fetchedAt
 * @param {number} now
 * @param {Record<string, string>} [unavailableItems]
 * @returns {T[]}
 */
export function getPublishableRakutenOffers(slug, offers, reviewed, reviewedAt, fetchedAt, now, unavailableItems) {
  return includeReviewedRakutenOffer(offers, reviewed, reviewedAt, fetchedAt, now, unavailableItems)
    .map((offer) => applyRakutenOfferReview(offer, offer.fetchedAt ?? fetchedAt))
    .filter((offer) => offer !== null && offer.availability !== 0 && !isExcludedOffer(offer) && matchesVerifiedRakutenOffer(slug, offer))
    .map((offer) => ({ ...offer, itemName: reviewedRakutenDisplayTitle(slug, offer) }))
    .sort((a, b) => (a.itemPrice ?? Infinity) - (b.itemPrice ?? Infinity))
}
