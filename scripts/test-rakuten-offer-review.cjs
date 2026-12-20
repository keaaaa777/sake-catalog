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
  assert.equal(applyRakutenOfferReview(juyondai, old).itemPrice, 27500)
  assert.equal(applyRakutenOfferReview(denshu, next), denshu)
  // A feed between the first review and this recheck does not override the recheck.
  const between = '2026-12-20T00:00:00Z'
  assert.equal(applyRakutenOfferReview(juyondai, between).itemPrice, 27500)
  assert.equal(applyRakutenOfferReview(denshu, between), denshu)
  assert.equal(applyRakutenOfferReview(juyondai, next), juyondai)
})

test('blocks all audited unavailable listing URLs from cards and fallback links pending recheck', () => {
  for (const path of [
    '/mighty-liquors/10000879/', '/shidukuya/kubota008/',
    '/chigiri/denshu-tokujun-nama720/', '/ko-enterprise/10000197/',
    '/liquor-boss/31529b/', '/liquor-boss/31529bc2/', '/liquor-boss/31529/',
    '/itosaketen/10002023-2/', '/yamasake/6860/', '/cocodecow/r499jy/',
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
