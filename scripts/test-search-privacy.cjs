const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const { legacySearchBootstrap, analyticsReferrerExpression } = require('../lib/searchPrivacy.ts')

test('legacy search bootstrap removes free text before tags, preserves campaign and filters', () => {
  for (const path of ['/search', '/search/']) {
    const old = new URL('https://example.test' + path + '?q=synthetic-private-text&search=another-private-value&taste=dry&utm_source=test')
    let replacement
    const window = {
      location: { href: old.href },
      history: { state: { test: 1 }, replaceState(state, title, href) { replacement = new URL(href) } },
    }
    vm.runInNewContext(legacySearchBootstrap, { window, URL })
    assert.equal(window.__sakeLegacySearchQuery, 'synthetic-private-text')
    assert.equal(replacement.search, '?taste=dry&utm_source=test')
  }
})

test('GA config removes legacy terms from referrers while keeping campaign attribution', () => {
  const actual = vm.runInNewContext(analyticsReferrerExpression, {
    URL, document: { referrer: 'https://example.test/search?q=synthetic-private-text&taste=dry&utm_source=test' },
  })
  assert.equal(actual, 'https://example.test/search?taste=dry&utm_source=test')
})

test('settled search analytics only sends bounded counts and no-result flag', () => {
  const oldId = process.env.NEXT_PUBLIC_GA_ID
  const oldWindow = global.window
  process.env.NEXT_PUBLIC_GA_ID = 'G-UNITTEST00'
  const calls = []
  global.window = { gtag: (...args) => calls.push(args) }
  try {
    const { trackSearchResults } = require('../lib/gtag.ts')
    trackSearchResults(12, 0)
    trackSearchResults(0, 5)
    trackSearchResults(0, 0)
    trackSearchResults('synthetic-private-text', 0)
    trackSearchResults(10001, 0)
    trackSearchResults(0, -1)
    assert.deepEqual(calls, [
      ['event', 'search_results_settled', {result_count: 12, unconfirmed_count: 0, no_result: 0}],
      ['event', 'search_results_settled', {result_count: 0, unconfirmed_count: 5, no_result: 0}],
      ['event', 'search_results_settled', {result_count: 0, unconfirmed_count: 0, no_result: 1}],
    ])
  } finally {
    if (oldId === undefined) delete process.env.NEXT_PUBLIC_GA_ID
    else process.env.NEXT_PUBLIC_GA_ID = oldId
    if (oldWindow === undefined) delete global.window
    else global.window = oldWindow
  }
})

test('Japanese displayed pairing words are indexed alongside stable category IDs', () => {
  const { getPairingSearchTerms } = require('../lib/pairing.ts')
  const text = getPairingSearchTerms(['sashimi', 'yakitori', 'other', 'legacy']).join(' ')
  for (const term of ['刺身', '寿司', '焼き鳥', '肉料理', 'sashimi', 'yakitori', 'legacy']) {
    assert.ok(text.includes(term), term)
  }
  const unrelated = getPairingSearchTerms(['fried']).join(' ')
  assert.ok(!unrelated.includes('刺身'))
})
