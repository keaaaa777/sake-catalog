// Run with Node.js 22.18+.
const test = require('node:test')
const assert = require('node:assert/strict')
const { applyRakutenOfferReview, isRakutenOfferUnavailable } = require('../lib/rakuten-offer-review.js')

const site = 'https://item.rakuten.co.jp'
const tracking = (product) => `https://hb.afl.rakuten.co.jp/hgc/test/?pc=${encodeURIComponent(product)}`
const old = '2026-12-14T07:16:11Z'
const next = '2026-12-21T07:00:00Z'
const item = (path, itemPrice) => ({ affiliateUrl: tracking(site + path), itemPrice, itemName: 'snapshot title' })

test('corrects the two audited prices on older snapshots without overriding a newer feed', () => {
  const denshu = item('/kaze-sake/10002066/', 3200)
  const juyondai = item('/ko-enterprise/bessenmorohaku/', 36300)
  assert.equal(applyRakutenOfferReview(denshu, old).itemPrice, 3800)
  assert.match(applyRakutenOfferReview(denshu, old).itemName, /2026年10月/)
  assert.equal(applyRakutenOfferReview(juyondai, old).itemPrice, 31900)
  assert.equal(applyRakutenOfferReview(denshu, next), denshu)
})

test('blocks all four unavailable listing URLs from cards and fallback links pending recheck', () => {
  for (const path of [
    '/mighty-liquors/10000879/', '/shidukuya/kubota008/',
    '/chigiri/denshu-tokujun-nama720/', '/ko-enterprise/10000197/',
  ]) {
    const offer = item(path, 5000)
    assert.equal(applyRakutenOfferReview(offer, old), null)
    assert.equal(isRakutenOfferUnavailable(offer.affiliateUrl), true)
    assert.equal(isRakutenOfferUnavailable(site + path), true)
    assert.equal(applyRakutenOfferReview(offer, next), null)
  }
  const other = item('/ko-enterprise/another-listing/', 1000)
  assert.equal(applyRakutenOfferReview(other, old), other)
  assert.equal(isRakutenOfferUnavailable('https://search.rakuten.co.jp/search/mall/test/'), false)
})
