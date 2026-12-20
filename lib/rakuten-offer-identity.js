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
