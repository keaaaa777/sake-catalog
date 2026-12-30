const test = require('node:test')
const assert = require('node:assert/strict')
const { splitSearchTaste, isTasteUnconfirmed } = require('../lib/searchTaste.ts')

const items = [
  { name: 'placeholder', sweetDry: 2, lightRich: 1, tasteClassificationEstimated: true },
  { name: 'dry', sweetDry: 2, lightRich: -1, tasteClassificationEstimated: false },
  { name: 'dryest', sweetDry: 3, lightRich: -2, tasteClassificationEstimated: false },
  { name: 'sweet', sweetDry: -2, lightRich: 2, tasteClassificationEstimated: false },
  { name: 'balanced', sweetDry: 0, lightRich: 0, tasteClassificationEstimated: false },
  { name: 'cached old', sweetDry: 2, lightRich: 1 },
]
const names = list => list.map(item => item.name)

test('taste matching separates classified defaults and old-cache unknowns', () => {
  for (const taste of ['dry','sweet','balanced']) {
    const { matches, unconfirmed, activeTaste } = splitSearchTaste(items,taste,'recommended')
    assert(activeTaste)
    assert.deepEqual(names(unconfirmed),['placeholder','cached old'])
    assert.deepEqual(names(matches),taste==='dry'?['dry','dryest']:taste==='sweet'?['sweet']:['balanced'])
  }
  assert(isTasteUnconfirmed(items[5]))
})

test('unfiltered name and recommendation keep all entries, original array is unchanged', () => {
  assert.deepEqual(names(splitSearchTaste(items,'','recommended').matches),names(items))
  assert.equal(splitSearchTaste(items,'','name').matches.length,items.length)
  assert.deepEqual(names(items),['placeholder','dry','dryest','sweet','balanced','cached old'])
})

test('dry and sweet sort put unknowns last, not by their placeholder score', () => {
  assert.deepEqual(names(splitSearchTaste(items,'','dry').matches),['dryest','dry','balanced','sweet','placeholder','cached old'])
  assert.deepEqual(names(splitSearchTaste(items,'','sweet').matches),['sweet','balanced','dry','dryest','placeholder','cached old'])
})
