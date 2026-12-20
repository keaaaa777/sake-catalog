const assert = require('node:assert/strict')
const test = require('node:test')
const { auditCoverage } = require('./audit-rakuten-coverage.cjs')
const tracked = key => `https://hb.afl.rakuten.co.jp/hgc/test/?pc=${encodeURIComponent('https://item.rakuten.co.jp/store/'+key+'/')}`
const offer = (id, title = '商品 720ml') => ({ affiliateUrl: tracked(id), itemName: title, itemPrice: 2200, availability: 1 })
const sake = (slug, rakuten) => ({ slug, name: slug, affiliate: rakuten ? [{ rakuten }] : [] })
function report(patch = {}) {
  return auditCoverage({
    now: Date.parse('2026-12-21T07:00:00Z'), sakes: [], specs: {}, feeds: [],
    cache: { fetchedAt: '2026-12-14T07:00:00Z', offers: {} },
    additions: { reviewedAt: '2026-12-21T01:00:00Z', offers: {} }, ...patch,
  })
}

test('audit distinguishes displayed affiliate prices, bare direct offers and fallback', () => {
  const sakes = [sake('priced'), sake('bare', tracked('bare')), sake('missing')]
  const r = report({ sakes, cache: { fetchedAt: '2026-12-14', offers: { priced: [offer('priced')] } } })
  assert.equal(r.total, 3)
  assert.deepEqual(r.counts, { priced_tracked: 1, other_direct: 1, other_marketplace: 0, rakuten_search: 1 })
  assert.equal(r.backlog.not_in_saved_feed, 2)
})

test('stale or unrelated candidates never appear as verified catalog links', () => {
  const r = report({ sakes: [sake('unlinked')], feeds: [
    { fetchedAt: '2026-12-14', results: { unlinked: { candidates: [offer('previous')] } } },
    { fetchedAt: '2026-12-21', results: { unlinked: { candidates: [
      { ...offer('previous'), availability: 0 }, offer('previous'),
      offer('single'), offer('bulk', '商品 720ml 6本'), offer('donation', 'ふるさと納税 商品 720ml'),
      offer('size', '商品 720ml / 1.8L'), offer('stockout-title', '商品 720ml 欠品中'),
    ] } } },
  ] })
  assert.equal(r.counts.rakuten_search, 1)
  assert.equal(r.backlog.review_candidates, 1)
  assert.deepEqual(r.rows[0].candidatesToReview.map(c => c.productUrl), ['https://item.rakuten.co.jp/store/single/'])
  assert.equal(JSON.stringify(r).includes('hb.afl.rakuten.co.jp'), false)
})

test('excludes only evidenced sale termination or current non-carriage, never unknown or temporary stockouts', () => {
  const evidence = { checkedAt: '2026-12-20', sourceUrl: 'https://example.com/notice', evidence: 'exact product review' }
  const actual = report({
    sakes: ['closed', 'not-carried', 'stale', 'no-evidence', 'out-of-stock', 'resumed'].map(x => sake(x)),
    cache: { fetchedAt: '2026-12-21', offers: { resumed: [offer('resumed')] } },
    exclusions: {
      closed: { ...evidence, reason: 'discontinued' },
      'not-carried': { ...evidence, reason: 'not_carried' },
      stale: { ...evidence, checkedAt: '2026-01-01', reason: 'not_carried' },
      'no-evidence': { ...evidence, sourceUrl: '', reason: 'not_carried' },
      'out-of-stock': { ...evidence, reason: 'temporarily_out_of_stock' },
      resumed: { ...evidence, reason: 'not_carried' },
    },
  })
  assert.deepEqual(actual.provisional, { searchOrMarketplaceOpen: 3, directNeedsReview: 0, excluded: 2 })
  assert.equal(actual.backlog.not_in_saved_feed, 3)
  assert.equal(actual.counts.priced_tracked, 1)
})
