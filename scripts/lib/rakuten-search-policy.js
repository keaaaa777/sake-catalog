const { rakutenProductKey } = require('./rakuten-offer-retention')

const { hasReviewedRakutenProducts, matchesVerifiedRakutenOffer } = require('../../lib/rakuten-offer-identity.js')
const reviewedQueries = {
  'hojun-tokubetsu-junmai-karakuchi': '豊潤 芳醇辛口 特別純米 1800ml',
  'suminoe-tokubetsu-honjozo-honkara': '墨廼江 特別本醸造 本辛 1800ml',
  'tatsuriki-tokubetsu-junmai-yamadanishiki-kimoto': '龍力 特別純米 山田錦 生酛 1800ml',
  'ugonotsuki-karakuchi-junmai': '雨後の月 辛口純米 1800ml',
  'kokuryu-icchorai-junmai-ginjo': '黒龍 いっちょらい 純吟 720ml',
  'shirataki-junmai': '白瀧 純米酒 720ml',
  'saga-second-205': '天山 特別純米酒 720ml',
  'hyogo-hakutsuru-maru': '白鶴 サケパック まる 2L',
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
