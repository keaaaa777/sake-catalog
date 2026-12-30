const test = require('node:test')
const assert = require('node:assert/strict')
const { convertSakeVolume } = require('../lib/sakeVolume.ts')
const { GUIDE_ARTICLES, getRelatedGuideArticles } = require('../lib/guides.ts')

test('720ml, 180ml, 1升 and half合 convert correctly', () => {
  assert.deepEqual(convertSakeVolume(720, 'ml', 1800), {ml:720,go:4,sho:0.4,pricePerGo:450,pricePer100ml:250})
  assert.equal(convertSakeVolume(1, 'go').ml, 180)
  assert.equal(convertSakeVolume(1, 'sho', 3600).pricePerGo, 360)
  assert.equal(convertSakeVolume(0.5, 'go').ml, 90)
  assert.equal(convertSakeVolume(900, 'ml').go, 5)
  assert.equal(convertSakeVolume(300, 'ml').pricePerGo, null)
})

test('volume calculator rejects invalid values and preserves zero price', () => {
  for (const n of [0,-1,Infinity,NaN,1000001]) assert.equal(convertSakeVolume(n,'ml'),null)
  for (const n of [-1,Infinity,NaN]) assert.equal(convertSakeVolume(720,'ml',n),null)
  assert.equal(convertSakeVolume(720,'ml',0).pricePerGo,0)
})

test('each guide has three unique related articles, no self links, and thematic recommendations', () => {
  for (const article of GUIDE_ARTICLES) {
    const related = getRelatedGuideArticles(article.slug).map(a=>a.slug)
    assert.equal(related.length,3)
    assert.equal(new Set(related).size,3)
    assert(!related.includes(article.slug))
  }
  assert.deepEqual(getRelatedGuideArticles('sashimi-sake-guide').map(a=>a.slug),['shokuzen-shokuchu-shokugo-sake-guide','yakitori-sake-pairing-guide','cheese-sake-pairing-guide'])
  assert.equal(getRelatedGuideArticles('how-to-read-sake-label')[0].slug,'sake-volume-guide')
  assert.deepEqual(getRelatedGuideArticles('not-a-guide'),[])
})
