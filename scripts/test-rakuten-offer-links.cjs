const test = require('node:test')
const assert = require('node:assert/strict')
const { getRakutenOfferKey, resolveRakutenOfferUrl } = require('../lib/rakuten-offer-key.js')

const tracked = (shop, item, ref) => ({
  affiliateUrl: `https://hb.afl.rakuten.co.jp/hgc/${ref}/?pc=${encodeURIComponent(`https://item.rakuten.co.jp/${shop}/${item}/`)}`,
})

test('an older card still opens the same listing after price reordering or replacement of the tracking wrapper', () => {
  const original = tracked('shop-a', 'a', 'old')
  const updated = tracked('shop-a', 'a', 'new')
  const alternative = tracked('shop-b', 'b', 'example')
  const olderPageKey = getRakutenOfferKey(original.affiliateUrl)
  assert.equal(olderPageKey, '/shop-a/a')
  assert.equal(resolveRakutenOfferUrl([alternative, updated], olderPageKey), updated.affiliateUrl)
  assert.equal(resolveRakutenOfferUrl([alternative], olderPageKey), undefined)
  assert.equal(resolveRakutenOfferUrl([], olderPageKey), undefined)
})

test('does not treat search or arbitrary nested URLs as Rakuten products', () => {
  assert.equal(getRakutenOfferKey('https://search.rakuten.co.jp/search/mall/test/'), null)
  assert.equal(getRakutenOfferKey('https://hb.afl.rakuten.co.jp/hgc/test/?pc=https%3A%2F%2Fexample.org%2Fshop%2Fitem'), null)
})
