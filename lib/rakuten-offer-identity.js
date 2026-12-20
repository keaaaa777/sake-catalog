// Generic catalog rows refined to named products must not inherit a link from a sibling variant.
const exactVariants = {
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
const mixedProducts = /飲み比べ|セット|詰合|詰め合|ケース販売/

/** @param {string} slug */
export function requiresVerifiedVariant(slug) {
  return Object.hasOwn(exactVariants, slug)
}

/** @param {string} slug @param {string} itemName */
export function matchesRakutenOfferIdentity(slug, itemName) {
  if (!requiresVerifiedVariant(slug)) return true
  const variant = exactVariants[/** @type {keyof typeof exactVariants} */ (slug)]
  const title = itemName.normalize('NFKC').replace(/\s+/gu, '')
  return !mixedProducts.test(title)
    && variant.includes.every((part) => title.includes(part))
    && variant.excludes.every((part) => !title.includes(part))
}
