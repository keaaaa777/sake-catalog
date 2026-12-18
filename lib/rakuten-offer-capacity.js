// Only label capacity when the listing explicitly identifies a single size.
/** @param {string} itemName @returns {number | null} */
export function getOfferCapacityMl(itemName) {
  const sizes = new Set()
  const normalized = itemName.normalize('NFKC').toLowerCase()
  for (const [, amount, unit] of normalized.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s*(ml|l\b|ミリリットル|リットル)/g)) {
    const ml = Math.round(Number(amount) * (unit === 'l' || unit === 'リットル' ? 1000 : 1))
    if (ml > 0) sizes.add(ml)
  }
  if (/一升瓶|1升瓶/.test(normalized)) sizes.add(1800)
  if (/四合瓶|4合瓶/.test(normalized)) sizes.add(720)
  return sizes.size === 1 ? [...sizes][0] : null
}

/** @param {string} itemName @param {'ja' | 'en'} locale */
export function formatOfferCapacity(itemName, locale) {
  const ml = getOfferCapacityMl(itemName)
  if (ml != null) return `${ml.toLocaleString(locale === 'en' ? 'en-US' : 'ja-JP')}ml`
  return locale === 'en' ? 'Check bottle size at shop' : '容量は楽天で確認'
}
