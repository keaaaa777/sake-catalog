const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { getGuideArticleBySlug, parseGuideBody } = require('../lib/guides.ts')
const { CLASSIFICATIONS } = require('../lib/classification.ts')
const sakes = require('../data/sakes.json')

test('food timing guide defines food pairing and jumps to real rendered targets without duplicating tables', () => {
  const article = getGuideArticleBySlug('shokuzen-shokuchu-shokugo-sake-guide')
  assert.match(article.title, /^食中酒とは/)
  const html = parseGuideBody(article.bodyHtml).filter(part => part.type === 'html').map(part => part.html).join('')
  for (const id of ['meal-timing', 'meal-sake', 'one-bottle']) {
    assert.ok(html.includes('href="#' + id + '"'))
    assert.equal(html.split('id="' + id + '"').length, 2)
  }
  assert.equal((html.match(/<table>/g) || []).length, 2)
})

test('sushi section preserves fish guide and uses actual catalog filter values', () => {
  const article = getGuideArticleBySlug('sashimi-sake-guide')
  assert.match(article.bodyHtml, /id="sushi"/)
  assert.match(article.bodyHtml, /酢飯/)
  assert.ok(article.references.some(ref => ref.url.includes('Japanese-Sake_Service-and-Knowledge')))
  assert.ok(article.bodyHtml.includes('/search?pairing=sashimi&amp;flavor=sou'))
  assert.ok(sakes.some(sake => sake.flavorType === 'sou' && sake.pairings.includes('sashimi')))
  assert.ok(article.bodyHtml.includes('/search?flavor=jun'))
  assert.ok(sakes.some(sake => sake.flavorType === 'jun'))
  assert.ok(!article.bodyHtml.includes('/search?pairing=sashimi&amp;flavor=jun'))
  assert.ok(article.bodyHtml.includes('料理タグによる絞り込みなし'))
  assert.ok(article.bodyHtml.includes('href="#sushi"'))
})

test('classification pilot links use exact available search labels and all corresponding card data', () => {
  const source = fs.readFileSync(path.join(__dirname, '../app/(content)/classification/[slug]/page.tsx'), 'utf8')
  for (const slug of ['junmai-daiginjo', 'daiginjo']) {
    const label = CLASSIFICATIONS[slug].label
    assert.ok(sakes.some(sake => sake.classification === label))
    assert.ok(source.includes('slug === "' + slug + '"'))
  }
  assert.ok(source.includes('encodeURIComponent(classification.label)'))
  for (const id of ['classification-definition', 'classification-list', 'classification-faq']) {
    assert.ok(source.includes('href="#' + id + '"'))
    assert.equal(source.split('id="' + id + '"').length, 2)
  }
})
