import offersData from '@/data/cache/sake-offers.json'
import reviewedAdditions from '@/data/rakuten-reviewed-additions.json'
import { includeReviewedRakutenOffer } from './rakuten-reviewed-additions.js'
import { getPublishableRakutenOffers } from './rakuten-publishable-offers.js'
export { isExcludedOffer } from './rakuten-publishable-offers.js'
import { matchesRakutenOfferIdentity } from './rakuten-offer-identity.js'

// data/cache/sake-offers.json (scripts/match-mall-candidates.js が生成) を読み込み、
// 銘柄ごとの楽天市場オファー(価格の安い順、最大3件)を返す。
// オファーが無い銘柄は空配列を返し、呼び出し側は既存の単一リンクボタンに
// フォールバックする。Cloudflare Workersでは実行時にファイルを読めないため、
// fsではなくビルド時に取り込む静的importを使う。
export interface SakeOffer {
  shopName: string | null
  itemName: string
  itemPrice: number | null
  affiliateUrl: string
  imageUrl: string | null
  reviewAverage: number | null
  reviewCount: number | null
  availability: number | null
  fetchedAt?: string
}

interface OffersCacheFile {
  fetchedAt: string
  offers: Record<string, SakeOffer[]>
  unavailableItems?: Record<string, string>
}

const cache = offersData as OffersCacheFile
const reviewedAdditionsBySlug: Record<string, SakeOffer> = reviewedAdditions.offers

function hasReviewedOfferAddition(slug: string): boolean {
  return Object.hasOwn(reviewedAdditionsBySlug, slug)
}

function loadCache(): OffersCacheFile | null {
  return cache
}

// 価格比較・構造化データ・/api/out の転送先はすべてこの一覧を使う
export function getOffersForSake(slug: string): SakeOffer[] {
  const data = loadCache()
  if (!data) return []
  const reviewed = hasReviewedOfferAddition(slug) ? reviewedAdditionsBySlug[slug] : undefined
  return getPublishableRakutenOffers(slug, data.offers[slug] || [], reviewed, reviewed?.fetchedAt ?? reviewedAdditions.reviewedAt, data.fetchedAt, Date.now(), data.unavailableItems)
}

// 銘柄の商品写真。除外した商品でも写っているのは同じ銘柄なので、写真には使ってよい
export function getOfferImageUrl(slug: string): string | null {
  const data = loadCache()
  if (!data) return null
  const reviewed = hasReviewedOfferAddition(slug) ? reviewedAdditionsBySlug[slug] : undefined
  return includeReviewedRakutenOffer(data.offers[slug] || [], reviewed, reviewed?.fetchedAt ?? reviewedAdditions.reviewedAt, data.fetchedAt, Date.now(), data.unavailableItems).find((o) => o.imageUrl && matchesRakutenOfferIdentity(slug, o.itemName))?.imageUrl ?? null
}

export function getOffersFetchedAt(): string | null {
  return loadCache()?.fetchedAt ?? null
}
