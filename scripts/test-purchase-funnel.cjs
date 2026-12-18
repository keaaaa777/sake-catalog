// Run with Node.js 22.18+ (native TypeScript type stripping).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { isRakutenAffiliateUrl, buildAffiliateLinks } = require('../lib/affiliate.ts')

test('Recognizes the HTTPS Rakuten affiliate host, not the plain marketplace or malformed URLs', () => {
  assert.equal(isRakutenAffiliateUrl('https://hb.afl.rakuten.co.jp/hgc/example/'), true)
  for (const url of [
    'https://search.rakuten.co.jp/search/mall/sake/',
    'https://item.rakuten.co.jp/shop/sake/',
    'http://hb.afl.rakuten.co.jp/hgc/example/',
    'https://hb.afl.rakuten.co.jp.example.com/',
    '',
  ]) assert.equal(isRakutenAffiliateUrl(url), false, url)
})

test('Sends search, affiliate and untracked marketplace clicks to separate GA4 events', () => {
  const previousId = process.env.NEXT_PUBLIC_GA_ID
  const previousWindow = global.window
  const calls = []
  process.env.NEXT_PUBLIC_GA_ID = 'G-UNITTEST00'
  global.window = { gtag: (...args) => calls.push(args) }
  try {
    const { trackPurchaseLinkClick, trackSearchResultClick } = require('../lib/gtag.ts')
    const event = { sake_id: 'test-1', mall: 'rakuten', source_flow: 'detail' }
    const plainSearch = buildAffiliateLinks({ affiliate: [], name: '日本酒' })[0]
    assert.equal(plainSearch.isDirect, false)
    trackSearchResultClick({ sake_id: 'test-1', has_priced_offer: 1 })
    trackPurchaseLinkClick(event, isRakutenAffiliateUrl('https://hb.afl.rakuten.co.jp/hgc/example/'))
    trackPurchaseLinkClick(event, isRakutenAffiliateUrl(plainSearch.url))
    assert.deepEqual(calls, [
      ['event', 'search_result_click', { sake_id: 'test-1', has_priced_offer: 1 }],
      ['event', 'affiliate_click', event],
      ['event', 'marketplace_untracked_click', event],
    ])
  } finally {
    if (previousId === undefined) delete process.env.NEXT_PUBLIC_GA_ID
    else process.env.NEXT_PUBLIC_GA_ID = previousId
    if (previousWindow === undefined) delete global.window
    else global.window = previousWindow
  }
})
