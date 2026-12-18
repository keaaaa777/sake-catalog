// Identity is the registered Rakuten shop and item path, not sorting position
// or the affiliate tracking wrapper, which may change independently.
/** @param {string} url @returns {string | null} */
export function getRakutenOfferKey(url) {
  try {
    const link = new URL(url)
    if (link.protocol !== 'https:') return null
    const target = link.hostname === 'hb.afl.rakuten.co.jp'
      ? new URL(link.searchParams.get('pc') ?? '')
      : link
    if (target.protocol !== 'https:' || target.hostname !== 'item.rakuten.co.jp') return null
    const key = target.pathname.replace(/\/+$/, '')
    return /^\/[^/]+\/[^/]+$/.test(key) ? key : null
  } catch {
    return null
  }
}

/** @param {{affiliateUrl: string}[]} offers @param {string} requestedKey */
export function resolveRakutenOfferUrl(offers, requestedKey) {
  return offers.find((offer) => getRakutenOfferKey(offer.affiliateUrl) === requestedKey)?.affiliateUrl
}
