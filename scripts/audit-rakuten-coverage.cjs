// Read-only snapshot of catalogue purchase coverage. Never follows affiliate redirects.
const { getPublishableRakutenOffers, isExcludedOffer } = require('../lib/rakuten-publishable-offers.js')
const { getRakutenOfferKey } = require('../lib/rakuten-offer-key.js')
const { getRakutenOfferReview, isRakutenOfferUnavailable } = require('../lib/rakuten-offer-review.js')
const { matchesRakutenOfferIdentity, requiresVerifiedVariant } = require('../lib/rakuten-offer-identity.js')
const { getOfferCapacityMl } = require('../lib/rakuten-offer-capacity.js')
const site = 'https://item.rakuten.co.jp'
const tracked = (url) => { try { return new URL(url).origin === 'https://hb.afl.rakuten.co.jp' } catch { return false } }
const bulkOrRelated = /飲み比べ|セット|グラス|福袋|返礼品|寄附|ふるさと納税|(?:\d+\s*ml\s*)[×x✕*]?\s*(?:[2-9]|\d{2,})\s*本(?!\s*(?:まで|同梱))|欠品|売り切れ|完売/i;
const blockedInFeed = (key, items) => Boolean(key && Object.hasOwn(items, key))
function leadFromCandidate(c, slug, unavailable, snapshotAt) {
  const key = getRakutenOfferKey(c.affiliateUrl)
  const title = typeof c.itemName === 'string' ? c.itemName.normalize('NFKC') : ''
  const capacity = getOfferCapacityMl(title)
  if (!key || !tracked(c.affiliateUrl) || c.availability !== 1
      || !Number.isInteger(c.itemPrice) || c.itemPrice <= 0 || !capacity
      || bulkOrRelated.test(title) || isExcludedOffer(c)
      || isRakutenOfferUnavailable(c.affiliateUrl) || blockedInFeed(key, unavailable)
      || !matchesRakutenOfferIdentity(slug, title)) return null
  return { productUrl: site + key + '/', title, cachedPriceYen: c.itemPrice, capacityMl: capacity, snapshotAt }
}

function auditCoverage({ sakes, specs, cache, additions, feeds, now }) {
  const recentFirst = [...feeds].sort((a, b) => (Date.parse(b.fetchedAt) || 0) - (Date.parse(a.fetchedAt) || 0))
  const rows = sakes.map(sake => {
    const { slug } = sake
    const name = (Object.hasOwn(specs, slug) && specs[slug].name) || sake.name
    const addition = Object.hasOwn(additions.offers, slug) ? additions.offers[slug] : undefined
    const offers = getPublishableRakutenOffers(slug, cache.offers[slug] || [], addition, addition?.fetchedAt ?? additions.reviewedAt, cache.fetchedAt, now, cache.unavailableItems)
    const direct = sake.affiliate?.[0]?.rakuten
    const usableDirect = direct && !requiresVerifiedVariant(slug) && !getRakutenOfferReview(direct)?.unavailable ? direct : null
    const hasOffer = offers.some(o => getRakutenOfferKey(o.affiliateUrl))
    const hasPricedTracked = offers.some(o => Number.isInteger(o.itemPrice) && o.itemPrice > 0 && getRakutenOfferKey(o.affiliateUrl) && tracked(o.affiliateUrl))
    const hasDirect = hasOffer || !!getRakutenOfferKey(usableDirect)
    const mode = hasPricedTracked ? 'priced_tracked'
      : hasDirect ? 'other_direct'
      : usableDirect ? 'other_marketplace'
      : 'rakuten_search'
    const unique = new Map()
    const decided = new Set()
    let hasResults = false, hasEntry = false, hadError = false
    if (!hasPricedTracked) for (const feed of recentFirst) {
      const entry = feed.results?.[slug]
      if (!entry) continue
      hasEntry = true
      if (entry.error) { hadError = true; continue }
      if (entry.candidates?.length) hasResults = true
      // If the newest snapshot says an exact shop listing is unavailable,
      // a stale in-stock reading must not put it back into the review queue.
      const batchStockouts = new Set((entry.candidates ?? [])
        .filter(item => item.availability === 0)
        .map(item => getRakutenOfferKey(item.affiliateUrl ?? item.itemUrl)).filter(Boolean))
      for (const key of batchStockouts) decided.add(key)
      for (const item of entry.candidates ?? []) {
        const key = getRakutenOfferKey(item.affiliateUrl ?? item.itemUrl)
        if (!key || decided.has(key)) continue
        if (item.availability === 1) decided.add(key)
        const lead = leadFromCandidate(item, slug, cache.unavailableItems ?? {}, feed.fetchedAt ?? null)
        if (lead && !unique.has(lead.productUrl)) unique.set(lead.productUrl, lead)
      }
    }
    const candidatesToReview = [...unique.values()].slice(0, 3)
    const queue = hasPricedTracked ? null : candidatesToReview.length ? 'review_candidates'
      : hadError ? 'refresh_incomplete' : hasResults ? 'no_eligible_candidate'
      : hasEntry ? 'no_candidates' : 'not_in_saved_feed'
    return { slug, name, mode, queue, candidatesToReview }
  })
  const counts = { priced_tracked: 0, other_direct: 0, other_marketplace: 0, rakuten_search: 0 }
  const backlog = { review_candidates: 0, refresh_incomplete: 0, no_eligible_candidate: 0, no_candidates: 0, not_in_saved_feed: 0 }
  for (const row of rows) {
    counts[row.mode]++
    if (row.queue) backlog[row.queue]++
  }
  return { auditedAt: new Date(now).toISOString(), sourceFetchedAt: cache.fetchedAt, total: rows.length, counts, backlog, rows }
}

if (require.main === module) {
  if (process.argv.slice(2).some(x => x !== '--detail')) throw new Error('Usage: node scripts/audit-rakuten-coverage.cjs [--detail]')
  const report = auditCoverage({
    sakes: require('../data/sakes.json'), specs: require('../data/sake-verified-specs.json'),
    cache: require('../data/cache/sake-offers.json'), additions: require('../data/rakuten-reviewed-additions.json'),
    feeds: [require('../data/cache/rakuten-candidates.json'), require('../data/cache/rakuten-retry-candidates.json')],
    now: Date.now(),
  })
  if (!process.argv.includes('--detail')) delete report.rows
  console.log(JSON.stringify(report, null, 2))
}
module.exports = { auditCoverage }
