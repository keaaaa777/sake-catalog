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

test('searches the official 900ml size for Kuromatsu and only adopts the reviewed single SKU', () => {
  const { rakutenSearchKeyword } = require('./lib/rakuten-search-policy.js')
  const slug = 'kuromatsu-kenbishi'
  assert.equal(rakutenSearchKeyword({ slug, name: '黒松剣菱', classification: '本醸造' }), '黒松剣菱 900ml')
  assert.equal(rakutenSearchKeyword({ slug: 'other', name: '確認酒', classification: '純米' }), '確認酒 純米 720ml')
  const url = 'https://item.rakuten.co.jp/primeliquars/570/'
  const candidate = { ...sample, itemName: '黒松　剣菱　900ml瓶', itemPrice: 1300,
    affiliateUrl: `https://hb.afl.rakuten.co.jp/hgc/example/?pc=${encodeURIComponent(url)}` }
  const check = (patch) => judge('黒松剣菱', { ...candidate, ...patch }, 'rakuten', slug)
  assert.equal(check({}), 'adopt')
  assert.notEqual(judge('黒松剣菱', candidate, 'rakuten', 'other'), 'adopt')
  for (const patch of [
    { itemName: '極上黒松剣菱 900ml瓶' }, { itemName: '黒松剣菱 900ml・1.8L' },
    { itemName: '黒松剣菱 900ml 6本' }, { itemName: '黒松剣菱 900ml×2 ケース' },
    { itemName: '黒松剣菱 720ml瓶' }, { availability: 0 },
    { itemPrice: 0 }, { affiliateUrl: tracked('other') }, { affiliateUrl: url },
  ]) assert.notEqual(check(patch), 'adopt')
})

test('editorial corrections search matching products and automatically adopt only reviewed exact stock', () => {
  const { rakutenSearchKeyword } = require('./lib/rakuten-search-policy.js')
  const { offers } = require('../data/rakuten-reviewed-additions.json')
  const cases = [
    ['akita-brewery-270-junmai-2nd', '福小町 純米 辛口 720ml'],
    ['akita-brewery-270-junmai-daiginjo-2nd', '福小町 純米大吟醸 山田錦 720ml'],
    ['eisen-tokubetsu-junmai', '栄川 特別純米 720ml'],
    ['niigata-echigozakura-honjozo', '越後桜 普通酒 1800ml'],
  ]
  for (const [slug, query] of cases) {
    const sake = { slug, name: '古い銘柄名', classification: '本醸造' }
    const offer = offers[slug]
    assert.equal(rakutenSearchKeyword(sake), query)
    assert.equal(judge(sake.name, offer, 'rakuten', slug), 'adopt')
    for (const patch of [{ availability: 0 }, { itemPrice: 0 }, { affiliateUrl: tracked('unverified') }, {itemName: offer.itemName+' 6本セット'}]) {
      assert.notEqual(judge(sake.name, {...offer,...patch}, 'rakuten', slug),'adopt')
    }
  }
})

test('Ibuki exact new listings remain in review until confirmed, including after a successful feed', () => {
  const { rakutenSearchKeyword } = require('./lib/rakuten-search-policy.js')
  const slug = 'fukushima-brewery-244-junmai-daiginjo-2nd'
  assert.equal(rakutenSearchKeyword({slug,name:'一歩己 純米大吟醸',classification:'純米大吟醸'}),'一歩己 純米大吟醸 720ml')
  const candidates = require('../data/cache/rakuten-candidates.json').results[slug].candidates
  for (const candidate of candidates) assert.notEqual(judge('一歩己 純米大吟醸',candidate,'rakuten',slug),'adopt')
  assert.notEqual(judge('一歩己 純米大吟醸',{...sample,itemName:'一歩己 純米大吟醸 720ml'},'rakuten',slug),'adopt')
})
