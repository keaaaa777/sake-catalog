const test = require('node:test')
const assert = require('node:assert/strict')
const { getPairingQuickStart } = require('../lib/pairingQuickStart.ts')
const { getGuideArticleBySlug } = require('../lib/guides.ts')
const { PAIRING_CATEGORY_IDS } = require('../lib/pairing.ts')

test('pairing quick starts have real related guides and structured filters', () => {
  for (const [category, slug] of [['sashimi', 'sashimi-sake-guide'], ['yakitori', 'yakitori-sake-pairing-guide']]) {
    const config = getPairingQuickStart(category)
    assert.ok(config)
    assert.ok(PAIRING_CATEGORY_IDS.includes(category))
    assert.equal(config.guideHref, '/guide/' + slug)
    assert.ok(getGuideArticleBySlug(slug))
    const url = new URL(config.searchHref, 'https://example.test')
    assert.equal(url.pathname, '/search')
    assert.equal(url.searchParams.get('pairing'), category)
    assert.equal(url.searchParams.size, 1)
    assert.ok(config.advice.length > 20)
  }
})
test('pilot does not revise other categories or prototype keys', () => {
  for (const category of ['fried', 'cheese', 'other', 'unknown', 'constructor', '__proto__']) assert.equal(getPairingQuickStart(category), undefined)
})
