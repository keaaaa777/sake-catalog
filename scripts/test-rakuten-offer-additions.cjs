// Run with Node.js 22.18+.
const test = require('node:test')
const assert = require('node:assert/strict')
const { offers, reviewedAt } = require('../data/rakuten-reviewed-additions.json')
const { getOfferCapacityMl } = require('../lib/rakuten-offer-capacity.js')
const { includeReviewedRakutenOffer } = require('../lib/rakuten-reviewed-additions.js')

test('reviewed entries use the verified price, capacity and exact affiliate destination', () => {
  const expected = [
    ['asabiraki-junmai-ginjo-white-label', '/morioka/1asa-012/', 1990],
    ['kid-junmai', '/mighty-liquors/sa0871281/', 1700],
    ['tsujun-semi-junmai-ginjo', '/e-alma/n00337-1/', 1969],
    ['nara-second-291', '/auc-komesou/suiryu_18296/', 1540],
  ]
  for (const [slug, path, price] of expected) {
    const offer = offers[slug]
    const url = new URL(offer.affiliateUrl)
    assert.equal(url.hostname, 'hb.afl.rakuten.co.jp')
    assert.equal(url.searchParams.get('pc'), `https://item.rakuten.co.jp${path}`)
    assert.equal(offer.itemPrice, price)
    assert.equal(offer.availability, 1)
    assert.equal(getOfferCapacityMl(offer.itemName), 720)
  }
})

test('favors a newer feed entry for the same listing, even if out of stock, and expires manual fallback', () => {
  const reviewed = offers['kid-junmai']
  const older = { ...reviewed, itemPrice: 1670 }
  const newer = { ...reviewed, itemPrice: 1750, availability: 0 }
  const soon = Date.parse('2026-12-22T00:00Z')
  const expired = Date.parse('2027-02-01T00:00Z')
  assert.deepEqual(includeReviewedRakutenOffer([older], reviewed, reviewedAt, '2026-12-14', soon), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([newer], reviewed, reviewedAt, '2026-12-21', soon), [newer])
  assert.deepEqual(includeReviewedRakutenOffer([{ ...older, fetchedAt: '2026-12-14' }], reviewed, reviewedAt, '2026-12-21', soon), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, '2026-12-21', soon), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, '2026-12-21', expired), [])
})

test('normalizes capacities and avoids guessing when variants differ', () => {
  assert.equal(getOfferCapacityMl('７２０ｍＬ 四合瓶'), 720)
  assert.equal(getOfferCapacityMl('1800ml / 1.8L 一升瓶'), 1800)
  assert.equal(getOfferCapacityMl('720ml～1800ml'), null)
  assert.equal(getOfferCapacityMl('720ミリリットル、1.8リットル'), null)
  assert.equal(getOfferCapacityMl('箱入り'), null)
})

test('explicit newer stockout prevents resurrection with and without another shop', () => {
  const reviewed = offers['kid-junmai']
  const replacement = { ...offers['nara-second-291'], fetchedAt: '2026-12-21T00:00Z' }
  const negative = { '/mighty-liquors/sa0871281': '2026-12-21T00:00Z' }
  const batch = '2026-12-21T00:00Z'
  const now = Date.parse(batch)
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, batch, now, negative), [])
  assert.deepEqual(includeReviewedRakutenOffer([replacement], reviewed, reviewedAt, batch, now, negative), [replacement])
  assert.deepEqual(includeReviewedRakutenOffer([{ ...reviewed, fetchedAt: '2026-12-18T00:00Z' }], reviewed, reviewedAt, batch, now, negative), [])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, batch, now, {}), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, batch, now, {
    '/mighty-liquors/sa0871281': '2026-12-17T00:00Z',
  }), [reviewed])
})
