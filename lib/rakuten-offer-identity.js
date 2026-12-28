import { getRakutenOfferKey } from './rakuten-offer-key.js'
import { getOfferCapacityMl } from './rakuten-offer-capacity.js'

// Generic catalog rows refined to named products must not inherit a link from a sibling variant.
const exactVariants = {
  'kuromatsu-kenbishi': {
    includes: ['黒松剣菱'],
    excludes: ['極上', '瑞穂', '瑞祥', 'ふるさと納税', '返礼品', '寄附'],
  },
  'nara-brewery-307-junmai-ginjo-2nd': {
    includes: ['篠峯', '純米吟醸'],
    excludes: ['中取り', '五割磨き', '50%', '凛々', 'Azur', 'アジュール', 'ろくまる', '純米大吟醸', 'ふるさと納税', '返礼品'],
  },
  'fukushima-brewery-244-junmai-daiginjo-2nd': {
    includes: ['一歩己', '純米大吟醸'],
    excludes: ['青白橡', 'あおしろつるばみ', '裏葉柳', 'うらはやなぎ', '生原酒', 'ふるさと納税', '返礼品'],
  },
  'akita-brewery-270-junmai-2nd': {
    includes: ['福小町', '純米', '辛口'],
    excludes: ['吟醸', '特別純米', '生原酒', '無濾過', 'しぼりたて', 'ふるさと納税', '返礼品'],
  },
  'akita-brewery-270-junmai-daiginjo-2nd': {
    includes: ['福小町', '純米大吟醸'],
    excludes: ['百田', '秋田酒こまち', '改良信交', '生原酒', '無濾過', 'ふるさと納税', '返礼品'],
  },
  'eisen-tokubetsu-junmai': {
    includes: ['栄川', '特別純米'],
    excludes: ['旭栄川', '山田錦', '純米吟醸', '原酒', 'ふるさと納税', '返礼品'],
  },
  'niigata-echigozakura-honjozo': {
    includes: ['越後桜', '普通酒'],
    excludes: ['本醸造', '吟醸', '純米', '原酒', '紙パック', 'ふるさと納税', '返礼品'],
  },
  'akita-second-5': {
    includes: ['刈穂', '銀千樹', '純米大吟醸'],
    excludes: ['嘉永', '選抜', 'アウトレット', '訳あり'],
  },
  'hiroshima-brewery-233-daiginjo-2nd': {
    includes: ['白鴻', '沙羅双樹', '大吟醸'],
    excludes: ['純米', '緑箱', '古酒'],
  },
  'niigata-brewery-265-daiginjo-2nd': {
    includes: ['越の鶴', '鑑評会出品酒', '大吟醸'],
    excludes: ['純米', 'ドメーヌ', '壱醸', 'ふるさと納税', '返礼品'],
  },
  'hanaizumi-roman-junmai-ginjo': {
    includes: ['ロ万', '純米吟醸', '一回火入れ'],
    excludes: ['花見ロ万', '皐ロ万', '七ロ万', '十ロ万', 'しもふり', 'うすにごり', '二回火入れ', 'ロ万二火'],
  },
  'harushika-chokarakuchi-junmai': {
    includes: ['春鹿', '超辛口', '純米'],
    excludes: ['吟醸', '生原酒', 'しぼりたて'],
  },
  'kubota-manju-junmai-daiginjo': {
    includes: ['久保田', '萬寿', '純米大吟醸'],
    excludes: ['自社酵母', '無濾過', '生原酒', '萬寿原酒', '千寿', '碧寿', '紅寿'],
  },
  'ibaraki-brewery-247-junmai-ginjo-2nd': {
    includes: ['男女川', 'しぼりたて', '純米吟醸', '瓶火入れ'],
    excludes: ['本生', '生原酒', 'TSUKUBA100'],
  },
  'saitama-brewery-287-daiginjo-2nd': {
    includes: ['帝松', '鑑評会出品', '大吟醸原酒'],
    excludes: ['純米', '鳳翔', '獅吼', 'ふるさと納税', '返礼品'],
  },
}
// These product pages were reviewed against the current catalog identity, not just a title.
const reviewedProducts = {
  'kuromatsu-kenbishi': { capacity: 900, keys: ['/primeliquars/570', '/sake-shindobad/kuromatsu-kenbishi90'] },
  // The generic record does not identify the named 50% or other variants.
  'nara-brewery-307-junmai-ginjo-2nd': { capacity: 720, keys: [] },
  // The ordinary-label summer release is different from 青白橡 and 裏葉柳.
  // The known exact shop listing is currently gone; keep checking new candidates.
  'fukushima-brewery-244-junmai-daiginjo-2nd': { capacity: 720, keys: [] },
  'akita-brewery-270-junmai-2nd': { capacity: 720, keys: ['/omiyageakita/4511499020470'] },
  'akita-brewery-270-junmai-daiginjo-2nd': { capacity: 720, keys: ['/issyusouden/19117016'] },
  'eisen-tokubetsu-junmai': { capacity: 720, keys: ['/kaiseiya/0621021', '/hamadaya/2204110609'] },
  'niigata-echigozakura-honjozo': { capacity: 1800, keys: ['/first19782012/1000253'] },
}
const mixedProducts = /飲み比べ|セット|詰合|詰め合|ケース販売/

/** @param {string} slug */
export function requiresVerifiedVariant(slug) {
  return Object.hasOwn(exactVariants, slug)
}

/** @param {string} slug @param {string} itemName */
export function matchesRakutenOfferIdentity(slug, itemName) {
  if (!requiresVerifiedVariant(slug)) return true
  const variant = exactVariants[/** @type {keyof typeof exactVariants} */ (slug)]
  const title = itemName.normalize('NFKC').replace(/\s+/gu, '').replace(/榮/g, '栄')
  return !mixedProducts.test(title)
    && variant.includes.every((part) => title.includes(part))
    && variant.excludes.every((part) => !title.includes(part))
}


/** @param {string} slug */
export function hasReviewedRakutenProducts(slug) {
  return Object.hasOwn(reviewedProducts, slug)
}

// 900ml bottle: accept only the exact shop key AND the directly checked title.
// This one seller uses 飲み比べ in a long gift-keyword suffix; don't loosen the
// general ban on mixed products. If the title changes, require another review.
const kuromatsuReviewedGiftTitle = '【ギフト対応可】 黒松剣菱 900ml 剣菱酒造 兵庫県 日本酒 お酒 ギフト プレゼント 飲み比べ 内祝い 誕生日 男性 女性 お歳暮 お年賀 冬ギフト'
/** @param {{itemName: string, affiliateUrl: string}} offer */
function matchesReviewedKuromatsu(offer) {
  const key = getRakutenOfferKey(offer.affiliateUrl)
  const name = offer.itemName.normalize('NFKC').replace(/\s+/g, ' ').trim()
  if (getOfferCapacityMl(name) !== 900) return false
  if (key === '/primeliquars/570') return /^黒松\s*剣菱\s+900\s*ml\s*(?:瓶)?$/i.test(name)
  return key === '/sake-shindobad/kuromatsu-kenbishi90'
    && (name === kuromatsuReviewedGiftTitle || name === '黒松剣菱 900ml 剣菱酒造 1本')
}

/** Title-only candidates remain visible for review, but published offers for
 * these rows must match a reviewed product key and capacity.
 * @param {string} slug
 * @param {{itemName: string, affiliateUrl: string}} offer
 */
export function matchesVerifiedRakutenOffer(slug, offer) {
  if (slug === 'kuromatsu-kenbishi') return matchesReviewedKuromatsu(offer)
  if (!matchesRakutenOfferIdentity(slug, offer.itemName)) return false
  if (!hasReviewedRakutenProducts(slug)) return true
  const product = reviewedProducts[/** @type {keyof typeof reviewedProducts} */ (slug)]
  const key = getRakutenOfferKey(offer.affiliateUrl)
  const name = offer.itemName.normalize('NFKC')
  return key !== null && product.keys.includes(key)
    && getOfferCapacityMl(name) === product.capacity
    && !/(?:^|[^\d])(?:[2-9]|\d{2,})\s*本(?!\s*(?:まで|同梱))/i.test(name)
}
