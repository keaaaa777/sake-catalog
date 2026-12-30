const test = require('node:test')
const assert = require('node:assert/strict')
const corrections = require('../data/sake-verified-specs.json')
const breweries = require('../data/breweries.json')

test('Michikake exact 720ml product uses the co-developer specs and serving temperature', () => {
  const correction = corrections['michikake-junmai-genshu']
  assert.deepEqual(correction.specs, { polishing: 70, rice: '福岡県産夢一献', abv: 16, smv: 3, acid: 2.7 })
  assert.equal(correction.source.url, 'https://www.mottox.co.jp/catalog/craft-sake/002312')
  assert(correction.profile.servingTemp.includes('雪冷え'))
  assert(correction.profile.servingTemp.includes('花冷え'))
})

test('winter Sechubai uses the brewer specs, not the placeholder dry profile or unsupported numbers', () => {
  const correction = corrections['niigata-second-265']
  assert.deepEqual(correction.specs, { polishing: 60, rice: '新潟県産五百万石', abv: 16 })
  assert.equal(correction.source.url, 'https://maruyama-shuzojo.ocnk.net/product/17')
  assert(correction.description.includes('冬季限定'))
  assert(correction.profile.sweetDry < 0)
  assert(correction.profile.lightRich > 0)
  assert(correction.profile.taste.sweetness > 3)
  assert(correction.profile.taste.umami > 3)
  assert(!correction.profile.scenes.includes('daily'))
  const brewery = breweries.find(b => b.slug === 'niigata-brewery-178')
  assert(brewery.description.includes('三和区'))
  assert(!brewery.description.includes('柿崎区'))
  assert(corrections['sacchubai-futsushu'].description.includes('三和区'))
})
