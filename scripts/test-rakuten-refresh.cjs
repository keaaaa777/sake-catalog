const test = require('node:test')
const assert = require('node:assert/strict')
const { judge } = require('./match-mall-candidates.js')
const { carryForwardRakutenOffers, recordRakutenStockouts } = require('./lib/rakuten-offer-retention.js')
const direct = (code) => `https://item.rakuten.co.jp/shop/${code}/`
const tracked = (code, ref = 'example') => `https://hb.afl.rakuten.co.jp/hgc/${ref}/?pc=${encodeURIComponent(direct(code))}`
const sample = { itemName: '確認酒 純米 720ml', availability: 1, itemPrice: 1500, affiliateUrl: tracked('a') }

test('only automatically adopts in-stock, positively priced, trackable single bottles', () => {
  assert.equal(judge('確認酒 純米', sample, 'rakuten'), 'adopt')
  for (const patch of [{ availability: null }, { availability: 0 }, { itemPrice: null }, { itemPrice: 0 }, { affiliateUrl: direct('a') }]) {
    assert.equal(judge('確認酒 純米', { ...sample, ...patch }, 'rakuten'), 'needs_review')
  }
  assert.equal(judge('確認酒 純米', { ...sample, itemName: '確認酒 純米 720ml×1ケース/6本' }, 'rakuten'), 'reject')
  assert.equal(judge('確認酒 純米', { ...sample, itemName: '確認酒 純米 720ml 12本 四合瓶' }, 'rakuten'), 'reject')
  assert.equal(judge('確認酒 純米', { ...sample, itemName: '確認酒 純米 720ml 12本まで同梱可' }, 'rakuten'), 'adopt')
})

test('drops only invalidated exact retailer items and selects the remaining shop', () => {
  const other = { ...sample, affiliateUrl: tracked('b'), fetchedAt: '2026-12-07T00:00Z' }
  const outcome = carryForwardRakutenOffers({
    currentLink: tracked('a', 'older-reference'),
    existingOffers: [sample, other], existingFetchedAt: '2026-12-14T00:00Z',
    judged: [{ availability: 0, verdict: 'needs_review', itemUrl: direct('a') }],
  })
  assert.deepEqual(outcome, { link: other.affiliateUrl, offers: [other] })
})

test('leaves a carried offer at its original timestamp when a search returns nothing', () => {
  const old = '2026-12-14T00:00Z'
  const outcome = carryForwardRakutenOffers({
    currentLink: sample.affiliateUrl, existingOffers: [sample], existingFetchedAt: old, judged: [],
  })
  assert.deepEqual(outcome, { link: sample.affiliateUrl, offers: [{ ...sample, fetchedAt: old }] })
})

test('persists explicit stockouts through absent or failed results, and clears them upon newer stock', () => {
  const monday = '2026-12-21T00:00Z'
  const later = '2026-12-28T00:00Z'
  const miss = { a: { error: 'timeout', candidates: [{ ...sample }] }, b: { candidates: [] } }
  const sold = { a: { candidates: [{ ...sample, availability: 0 }] }, b: { candidates: [sample] } }
  const previous = recordRakutenStockouts({}, sold, monday)
  assert.deepEqual(previous, { '/shop/a': monday })
  assert.deepEqual(recordRakutenStockouts(previous, miss, later, monday), previous)
  assert.deepEqual(recordRakutenStockouts(previous, { a: { candidates: [sample] } }, later, monday), {})
  assert.deepEqual(recordRakutenStockouts(previous, { a: { candidates: [sample] } }, '2026-12-14T00:00Z', monday), previous)
  assert.deepEqual(recordRakutenStockouts(previous, {}, '2027-02-10T00:00Z', monday), {})
})
