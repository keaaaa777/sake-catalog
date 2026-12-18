function rakutenProductKey(value, affiliateOnly = false) {
  try {
    const link = new URL(value)
    if (link.protocol !== 'https:') return null
    const isAffiliate = link.hostname === 'hb.afl.rakuten.co.jp'
    if (affiliateOnly && !isAffiliate) return null
    const target = isAffiliate ? new URL(link.searchParams.get('pc') || '') : link
    if (target.protocol !== 'https:' || target.hostname !== 'item.rakuten.co.jp') return null
    const key = target.pathname.replace(/\/+$/, '')
    return /^\/[^/]+\/[^/]+$/.test(key) ? key : null
  } catch {
    return null
  }
}

function carryForwardRakutenOffers({ currentLink, existingOffers = [], existingFetchedAt, judged }) {
  // An empty query (including a fetch error) says nothing about individual listings.
  // A specific result marked out of stock or rejected does invalidate that exact item.
  const invalid = new Set(judged.flatMap((candidate) => {
    if (candidate.verdict !== 'reject' && candidate.availability !== 0) return []
    const key = rakutenProductKey(candidate.affiliateUrl) ?? rakutenProductKey(candidate.itemUrl)
    return key ? [key] : []
  }))
  const wasInvalidated = (url) => invalid.has(rakutenProductKey(url))
  const retained = existingOffers
    .filter((offer) => offer.availability !== 0 && !wasInvalidated(offer.affiliateUrl))
    .map((offer) => ({
      ...offer,
      // Preserve the actual age of a cached offer after a partial result or error.
      fetchedAt: offer.fetchedAt ?? existingFetchedAt,
    }))

  return {
    offers: retained,
    link: currentLink && !wasInvalidated(currentLink) ? currentLink : retained[0]?.affiliateUrl,
  }
}

module.exports = { rakutenProductKey, carryForwardRakutenOffers }
