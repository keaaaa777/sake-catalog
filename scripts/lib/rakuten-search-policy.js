const { rakutenProductKey } = require('./rakuten-offer-retention')

const { hasReviewedRakutenProducts, matchesVerifiedRakutenOffer } = require('../../lib/rakuten-offer-identity.js')
const reviewedQueries = {
  'fukushima-brewery-244-junmai-daiginjo-2nd': '一歩己 純米大吟醸 720ml',
  'akita-brewery-270-junmai-2nd': '福小町 純米 辛口 720ml',
  'akita-brewery-270-junmai-daiginjo-2nd': '福小町 純米大吟醸 山田錦 720ml',
  'eisen-tokubetsu-junmai': '栄川 特別純米 720ml',
  'niigata-echigozakura-honjozo': '越後桜 普通酒 1800ml',
}

const KUROMATSU_SLUG = 'kuromatsu-kenbishi'

// 剣菱酒造の商品案内: 720ml瓶はなく、900ml瓶がある。
function rakutenSearchKeyword(sake) {
  if (Object.hasOwn(reviewedQueries, sake.slug)) return reviewedQueries[sake.slug]
  return sake.slug === KUROMATSU_SLUG
    ? '黒松剣菱 900ml'
    : `${sake.name} ${sake.classification} 720ml`
}

// 直接照合済みの単品だけを許可。未確認の店舗・セットは目視へ。
function isReviewedKuromatsu900(candidate) {
  return Boolean(rakutenProductKey(candidate.affiliateUrl, true)
    && matchesVerifiedRakutenOffer(KUROMATSU_SLUG, candidate))
}

module.exports = { KUROMATSU_SLUG, rakutenSearchKeyword, isReviewedKuromatsu900, hasReviewedRakutenProducts, matchesVerifiedRakutenOffer }
