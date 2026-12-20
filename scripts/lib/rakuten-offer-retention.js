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

// A manual in-stock review is valid for 28 days. Keep explicit stockouts longer;
// sparse/failed later searches must not erase a previously observed stockout.
const STOCKOUT_RETENTION_MS = 45 * 86400000

function recordRakutenStockouts(previous, candidateEntries, fetchedAt, previousFetchedAt) {
  const now = Date.parse(fetchedAt)
  if (!Number.isFinite(now) || now < Date.parse(previousFetchedAt)) return previous
  const result = Object.fromEntries(Object.entries(previous || {}).filter(([, seenAt]) => {
    const time = Date.parse(seenAt)
    return Number.isFinite(time) && time > now - STOCKOUT_RETENTION_MS
  }))
  const observed = new Map()
  for (const entry of Object.values(candidateEntries)) {
    if (entry.error) continue
    for (const candidate of entry.candidates || []) {
      if (candidate.availability !== 0 && candidate.availability !== 1) continue
      const key = rakutenProductKey(candidate.affiliateUrl) ?? rakutenProductKey(candidate.itemUrl)
      if (key && observed.get(key) !== 0) observed.set(key, candidate.availability)
    }
  }
  for (const [key, availability] of observed) {
    if (Date.parse(result[key]) > now) continue
    if (availability === 0) result[key] = fetchedAt
    else delete result[key]
  }
  return result
}
module.exports.recordRakutenStockouts = recordRakutenStockouts
