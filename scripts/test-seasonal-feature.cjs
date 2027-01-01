const test = require('node:test')
const assert = require('node:assert/strict')
const { NEW_YEAR_GUIDE_SLUG, NEW_YEAR_GUIDE_PATH, isNewYearFeaturePeriod } = require('../lib/seasonalFeature.ts')
const { GUIDE_ARTICLES, GUIDE_SLUGS, getGuideArticleBySlug, getRelatedGuideArticles } = require('../lib/guides.ts')

test('seasonal homepage feature respects JST boundaries every year', () => {
  for (const [date, expected] of [
    ['2026-12-19T14:59:59Z', false], ['2026-12-19T15:00:00Z', true],
    ['2026-12-31T15:00:00Z', true], ['2027-01-15T14:59:59Z', true],
    ['2027-01-15T15:00:00Z', false], ['2027-07-01T00:00:00Z', false],
    ['2027-12-19T15:00:00Z', true], ['2028-01-15T15:00:00Z', false],
    ['invalid', false],
  ]) assert.equal(isNewYearFeaturePeriod(new Date(date)), expected, date)
})

test('evergreen seasonal guide has a unique slug, related guides and structured search filters', () => {
  assert.equal(NEW_YEAR_GUIDE_PATH, '/guide/' + NEW_YEAR_GUIDE_SLUG)
  assert.equal(GUIDE_SLUGS.filter(s => s === NEW_YEAR_GUIDE_SLUG).length, 1)
  const article = getGuideArticleBySlug(NEW_YEAR_GUIDE_SLUG)
  assert(article)
  assert.equal(new Set(GUIDE_ARTICLES.map(a => a.slug)).size, GUIDE_ARTICLES.length)
  assert.ok(article.references.length >= 3)
  assert.match(article.bodyHtml, /個別銘柄の実食試験結果ではありません/)
  for (const slug of ['sashimi-sake-guide', 'atsukan-guide', 'gift-sake-by-price', 'sake-volume-guide']) {
    assert.ok(getGuideArticleBySlug(slug))
    assert.ok(article.bodyHtml.includes('/guide/' + slug))
  }
  assert.deepEqual(getRelatedGuideArticles(NEW_YEAR_GUIDE_SLUG).map(a => a.slug), ['sashimi-sake-guide', 'atsukan-guide', 'gift-sake-by-price'])
  const links = [...article.bodyHtml.matchAll(/href="(\/search\?[^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&'), 'https://example.test').searchParams)
  assert.equal(links.length, 3)
  assert.ok(links.some(p => p.get('pairing') === 'sashimi' && p.get('flavor') === 'sou'))
  assert.ok(links.some(p => p.get('flavor') === 'jun' && p.get('temp') === 'warm'))
  assert.ok(links.some(p => p.get('flavor') === 'kaori' && p.get('temp') === 'cold'))
  assert.ok(links.every(p => !p.has('q')))
})
