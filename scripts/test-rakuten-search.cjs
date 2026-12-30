const test = require('node:test')
const assert = require('node:assert/strict')
const { searchRakutenItems } = require('./lib/rakuten-search')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const fixture = {
  itemName: '確認酒 純米 720ml', itemPrice: 1500,
  itemUrl: 'https://item.rakuten.co.jp/example/a/',
  affiliateUrl: 'https://example.invalid/tracked',
  availability: 1, shopName: '確認用',
  mediumImageUrls: ['https://example.invalid/image'], reviewCount: 0,
  reviewAverage: 0,
}
const testEnv = { RAKUTEN_APP_ID: 'test-app', RAKUTEN_ACCESS_KEY: 'test-access', RAKUTEN_AFFILIATE_ID: 'test-affiliate' }

async function search(t, body) {
  for (const [key, value] of Object.entries(testEnv)) {
    const old = process.env[key]
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old })
    process.env[key] = value
  }
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).searchParams.get('formatVersion'), '2')
    return { ok: true, json: async () => body }
  })
  return searchRakutenItems('確認酒')
}

for (const key of ['items', 'Items']) {
  test(`reads flat ${key} and preserves affiliate/stock fields`, async (t) => {
    assert.deepEqual(await search(t, { [key]: [fixture] }), [fixture])
  })
  test(`recognizes an explicit empty ${key} result`, async (t) => {
    assert.deepEqual(await search(t, { count: 0, [key]: [] }), [])
  })
}

test('rejects an unknown response instead of treating it as zero candidates', async (t) => {
  await assert.rejects(search(t, { result: [fixture] }), /形式が不明/)
})

test('rejects a nested or incomplete item instead of accepting a blank record', async (t) => {
  await assert.rejects(search(t, { items: [{ item: fixture }] }), /商品名または商品URL/)
})

test('rejects an ambiguous or non-array response', async (t) => {
  await assert.rejects(search(t, { items: [], Items: [fixture] }), /形式が不明/)
})

test('weekly fetch stops on all-empty or all-invalid results without replacing cache', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rakuten-fetch-test-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.mkdirSync(path.join(root, 'scripts', 'lib'), { recursive: true })
  fs.mkdirSync(path.join(root, 'data', 'cache'), { recursive: true })
  const script = path.join(root, 'scripts', 'fetch-rakuten-links.js')
  fs.copyFileSync(path.join(__dirname, 'fetch-rakuten-links.js'), script)
  fs.writeFileSync(path.join(root, 'scripts', 'lib', 'rakuten-search-policy.js'), 'exports.rakutenSearchKeyword = s => s.name')
  fs.writeFileSync(path.join(root, 'data', 'sakes.json'), JSON.stringify([{ slug: 'a', id: 1, name: 'A' }, { slug: 'b', id: 2, name: 'B' }]))
  const cache = path.join(root, 'data', 'cache', 'rakuten-candidates.json')
  const startingCache = '{"fetchedAt":"old"}\n'
  for (const [searchCode, message] of [
    ['return []', /全銘柄で候補0件/],
    ['throw new Error("invalid shape")', /取得失敗が多い/],
  ]) {
    fs.writeFileSync(cache, startingCache)
    fs.writeFileSync(path.join(root, 'scripts', 'lib', 'rakuten-search.js'),
      `exports.sleep = async () => {}; exports.searchRakutenItems = async () => { ${searchCode} }`)
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, message)
    assert.equal(fs.readFileSync(cache, 'utf8'), startingCache)
  }
  fs.writeFileSync(path.join(root, 'scripts', 'lib', 'rakuten-search.js'),
    `exports.sleep = async () => {}; exports.searchRakutenItems = async (name) => name === "A" ? [${JSON.stringify(fixture)}] : []`)
  const result = spawnSync(process.execPath, [script], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /1\/2銘柄で候補あり、候補1件、失敗0件/)
  assert.deepEqual(JSON.parse(fs.readFileSync(cache, 'utf8')).results.a.candidates, [fixture])
})
