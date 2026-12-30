// Run with Node.js 22.18+.
const test = require('node:test')
const assert = require('node:assert/strict')
const { offers, reviewedAt } = require('../data/rakuten-reviewed-additions.json')
const { getOfferCapacityMl, getComparableLowestPriceIndices } = require('../lib/rakuten-offer-capacity.js')
const { matchesRakutenOfferIdentity } = require('../lib/rakuten-offer-identity.js')
const { includeReviewedRakutenOffer } = require('../lib/rakuten-reviewed-additions.js')

test('reviewed entries use the verified price, capacity and exact affiliate destination', () => {
  const expected = [
    ['asabiraki-junmai-ginjo-white-label', '/morioka/1asa-012/', 1990],
    ['kid-junmai', '/mighty-liquors/sa0871281/', 1700],
    ['tsujun-semi-junmai-ginjo', '/e-alma/n00337-1/', 1969],
    ['nara-second-291', '/auc-komesou/suiryu_18296/', 1540],
    ['nogomi-junmai-ginjo', '/sagamarche/100675/', 2200],
    ['hokkaido-otokoyama-josen-honjozo', '/atigus/kk-7009885/', 2495, 1800],
    ['fukushima-gakkimasamune-junmai', '/chagatapark/188962026/', 2480],
    ['akita-second-5', '/bigbossshibazaki/4970916461102/', 2742],
    ['hiroshima-brewery-233-daiginjo-2nd', '/osakestyle-plus/13001523/', 6600],
    ['kenkonichi-tokubetsu-junmai-karakuchi', '/tanbo-sabun/sake866/', 1815],
    ['kikuyoi-tokubetsu-junmai', '/auc-chitashige/8098810-2/', 1925],
    ['shinomine-junmai-yamadanishiki-chokara-muroka-namazake', '/auc-komesou/shinomine_14665_720/', 2108],
    ['yamagatamasamune-junmai-ginjo-omachi', '/maruishi/10007228/', 2200],
    ['niigata-brewery-265-daiginjo-2nd', '/nagaokashi/105801/', 6300],
    ['hanaizumi-roman-junmai-ginjo', '/e-wine/ew056/', 1995],
    ['harushika-chokarakuchi-junmai', '/newyork001/101000720531/', 1714],
    ['kubota-manju-junmai-daiginjo', '/b-liquors/1495768/', 4580],
    ['ibaraki-brewery-247-junmai-ginjo-2nd', '/kuranosuke/1262/', 2310],
    ['saitama-brewery-287-daiginjo-2nd', '/nipponselect/s05250004/', 7700],
  ]
  for (const [slug, path, price, capacity = 720] of expected) {
    const offer = offers[slug]
    const url = new URL(offer.affiliateUrl)
    assert.equal(url.hostname, 'hb.afl.rakuten.co.jp')
    assert.equal(url.searchParams.get('pc'), `https://item.rakuten.co.jp${path}`)
    assert.equal(offer.itemPrice, price)
    assert.equal(offer.availability, 1)
    assert.equal(getOfferCapacityMl(offer.itemName), capacity)
    assert.equal(matchesRakutenOfferIdentity(slug, offer.itemName), true)
  }
})

test('favors a newer feed entry for the same listing, even if out of stock, and expires manual fallback', () => {
  const reviewed = offers['kid-junmai']
  const older = { ...reviewed, itemPrice: 1670 }
  const newer = { ...reviewed, itemPrice: 1750, availability: 0 }
  const soon = Date.parse('2026-12-22T00:00Z')
  const expired = Date.parse('2027-02-01T00:00Z')
  assert.deepEqual(includeReviewedRakutenOffer([older], reviewed, reviewedAt, '2026-12-14', soon), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([newer], reviewed, reviewedAt, '2026-12-21', soon), [newer])
  assert.deepEqual(includeReviewedRakutenOffer([{ ...older, fetchedAt: '2026-12-14' }], reviewed, reviewedAt, '2026-12-21', soon), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, '2026-12-21', soon), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, '2026-12-21', expired), [])
})

test('normalizes capacities and avoids guessing when variants differ', () => {
  assert.equal(getOfferCapacityMl('７２０ｍＬ 四合瓶'), 720)
  assert.equal(getOfferCapacityMl('1800ml / 1.8L 一升瓶'), 1800)
  assert.equal(getOfferCapacityMl('720ml～1800ml'), null)
  assert.equal(getOfferCapacityMl('720ミリリットル、1.8リットル'), null)
  assert.equal(getOfferCapacityMl('箱入り'), null)
})

test('explicit newer stockout prevents resurrection with and without another shop', () => {
  const reviewed = offers['kid-junmai']
  const replacement = { ...offers['nara-second-291'], fetchedAt: '2026-12-21T00:00Z' }
  const negative = { '/mighty-liquors/sa0871281': '2026-12-21T00:00Z' }
  const batch = '2026-12-21T00:00Z'
  const now = Date.parse(batch)
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, batch, now, negative), [])
  assert.deepEqual(includeReviewedRakutenOffer([replacement], reviewed, reviewedAt, batch, now, negative), [replacement])
  assert.deepEqual(includeReviewedRakutenOffer([{ ...reviewed, fetchedAt: '2026-12-18T00:00Z' }], reviewed, reviewedAt, batch, now, negative), [])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, batch, now, {}), [reviewed])
  assert.deepEqual(includeReviewedRakutenOffer([], reviewed, reviewedAt, batch, now, {
    '/mighty-liquors/sa0871281': '2026-12-17T00:00Z',
  }), [reviewed])
})

test('does not compare the listed prices of different or ambiguous volumes', () => {
  const item = (itemName, itemPrice) => ({ itemName, itemPrice })
  const small = item('720ml', 2200)
  const large = item('1.8L', 4000)
  const uncertain = item('720ml / 1800ml', 1500)
  assert.deepEqual([...getComparableLowestPriceIndices([small, large, uncertain])], [])
  assert.deepEqual([...getComparableLowestPriceIndices([small, large, uncertain, item('四合瓶', 2100)])], [3])
  assert.deepEqual([...getComparableLowestPriceIndices([item('720ml', null), small])], [])
})

test('an added listing uses its own review date without extending older listings', () => {
  const nogomi = offers['nogomi-junmai-ginjo']
  const old = offers['kid-junmai']
  const now = Date.parse('2027-01-15T06:00:00Z')
  assert.deepEqual(includeReviewedRakutenOffer([], old, old.fetchedAt ?? reviewedAt, reviewedAt, now), [])
  assert.deepEqual(includeReviewedRakutenOffer([], nogomi, nogomi.fetchedAt ?? reviewedAt, reviewedAt, now), [nogomi])
})

test('refined catalog listings exclude similar variants and multi-packs', () => {
  const white = 'hiroshima-brewery-233-daiginjo-2nd'
  const silver = 'akita-second-5'
  assert.equal(matchesRakutenOfferIdentity(white, '白鴻　沙羅双樹 大吟醸 赤箱 720ml'), true)
  assert.equal(matchesRakutenOfferIdentity(white, '白鴻 沙羅双樹 純米大吟醸50 緑箱 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity(white, '白鴻 沙羅双樹 大吟醸 15年古酒 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity(silver, '刈穂 銀千樹 純米大吟醸 720ml'), true)
  assert.equal(matchesRakutenOfferIdentity(silver, '刈穂 純米大吟醸 嘉永 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity(silver, '刈穂 銀千樹 純米大吟醸 飲み比べセット 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity('other', 'その他の単品'), true)
})

test('Kenkonichi correction retains only corroborated specifications', () => {
  const { 'kenkonichi-tokubetsu-junmai-karakuchi': correction } = require('../data/sake-verified-specs.json')
  assert.deepEqual(correction.specs, { polishing: 55, rice: '宮城県産ササニシキ' })
  assert.equal(correction.source.url, 'https://item.rakuten.co.jp/tanbo-sabun/sake866/')
})

test('newly reviewed variants reject a separate release or donation', () => {
  assert.equal(matchesRakutenOfferIdentity('hanaizumi-roman-junmai-ginjo', '花見ロ万 純米吟醸 一回火入れ 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity('hanaizumi-roman-junmai-ginjo', 'ロ万二火 純米吟醸 二回火入れ 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity('harushika-chokarakuchi-junmai', '春鹿 純米吟醸 超辛口 生原酒 720ml'), false)
  assert.equal(matchesRakutenOfferIdentity('niigata-brewery-265-daiginjo-2nd', 'ふるさと納税 越の鶴 大吟醸 鑑評会出品酒 720ml'), false)
})

test('reviewed products survive only on their verified shop keys; reject sibling and stale redirects', () => {
  const { getPublishableRakutenOffers } = require('../lib/rakuten-publishable-offers.js')
  const { getRakutenOfferKey, resolveRakutenOfferUrl } = require('../lib/rakuten-offer-key.js')
  const { requiresVerifiedVariant, matchesVerifiedRakutenOffer } = require('../lib/rakuten-offer-identity.js')
  const cache = require('../data/cache/sake-offers.json')
  const exact = [
    ['akita-brewery-270-junmai-2nd', '/omiyageakita/4511499020470', 1518, 720, '/issyusouden/19117003'],
    ['akita-brewery-270-junmai-daiginjo-2nd', '/issyusouden/19117016', 6768, 720, '/akitatokusan/10007017'],
    ['eisen-tokubetsu-junmai', '/kaiseiya/0621021', 1362, 720, '/tokyo-shusui/3329072006'],
    ['niigata-echigozakura-honjozo', '/first19782012/1000253', 1148, 1800, '/don-online01/20230206-029yz'],
  ]
  for (const [slug, key, price, capacity, wrong] of exact) {
    const reviewed = offers[slug]
    assert(requiresVerifiedVariant(slug))
    assert.equal(getOfferCapacityMl(reviewed.itemName), capacity)
    assert.equal(matchesVerifiedRakutenOffer(slug, reviewed), true)
    assert.equal(matchesVerifiedRakutenOffer(slug, { ...reviewed, affiliateUrl: 'https://item.rakuten.co.jp/unreviewed/a/' }), false)
    assert.equal(matchesVerifiedRakutenOffer(slug, { ...reviewed, itemName: reviewed.itemName + ' ×6本' }), false)
    const valid = getPublishableRakutenOffers(slug, cache.offers[slug] ?? [], reviewed, reviewed.fetchedAt, cache.fetchedAt, Date.parse(reviewed.fetchedAt), cache.unavailableItems)
    assert.deepEqual(valid.map(v => [getRakutenOfferKey(v.affiliateUrl), v.itemPrice]), [[key, price]])
    assert.equal(resolveRakutenOfferUrl(valid, wrong), undefined)
  }
  const f = offers['akita-brewery-270-junmai-2nd']
  assert.equal(matchesVerifiedRakutenOffer('akita-brewery-270-junmai-2nd', {...f, itemName: '福小町 純米吟醸 辛口 720ml'}), false)
  const d = offers['akita-brewery-270-junmai-daiginjo-2nd']
  for (const rice of ['百田40','秋田酒こまち','改良信交20']) assert.equal(matchesVerifiedRakutenOffer('akita-brewery-270-junmai-daiginjo-2nd', {...d,itemName:'福小町 純米大吟醸 '+rice+' 720ml'}),false)
  const e = offers['niigata-echigozakura-honjozo']
  assert.equal(matchesVerifiedRakutenOffer('niigata-echigozakura-honjozo', {...e,itemName:'越後桜 本醸造 1800ml'}),false)
})

test('Ibuki plain summer release stays separate from named seasonal editions and missing listings', () => {
  const { getPublishableRakutenOffers } = require('../lib/rakuten-publishable-offers.js')
  const { resolveRakutenOfferUrl } = require('../lib/rakuten-offer-key.js')
  const { requiresVerifiedVariant, matchesRakutenOfferIdentity, matchesVerifiedRakutenOffer } = require('../lib/rakuten-offer-identity.js')
  const { isRakutenOfferUnavailable } = require('../lib/rakuten-offer-review.js')
  const cache = require('../data/cache/sake-offers.json')
  const slug = 'fukushima-brewery-244-junmai-daiginjo-2nd'
  assert.equal(requiresVerifiedVariant(slug), true)
  assert.equal(matchesRakutenOfferIdentity(slug, '一歩己 純米大吟醸 720ml'), true)
  for (const edition of ['青白橡','裏葉柳','あおしろつるばみ','うらはやなぎ']) {
    assert.equal(matchesRakutenOfferIdentity(slug,'一歩己 純米大吟醸 '+edition+' 720ml'),false)
  }
  const valid = getPublishableRakutenOffers(slug,cache.offers[slug],undefined,reviewedAt,cache.fetchedAt,Date.parse('2026-12-25T08:25Z'),cache.unavailableItems)
  assert.deepEqual(valid, [])
  for (const item of cache.offers[slug]) assert.equal(matchesVerifiedRakutenOffer(slug,item),false)
  assert.equal(isRakutenOfferUnavailable('https://item.rakuten.co.jp/mighty-liquors/sa172109/'),true)
  for (const wrong of ['/mighty-liquors/sa172106','/mighty-liquors/sa172109']) assert.equal(resolveRakutenOfferUrl(valid,wrong),undefined)
  const spec = require('../data/sake-verified-specs.json')[slug]
  assert(!spec.specs)
  assert(spec.description.includes('夏の限定品'))
  assert.equal(spec.source.type,'retailer')
})

test('weekly Shino-mine 50% and other named variants cannot supply the unidentified 55% record', () => {
  const slug = 'nara-brewery-307-junmai-ginjo-2nd'
  const { getPublishableRakutenOffers } = require('../lib/rakuten-publishable-offers.js')
  const { resolveRakutenOfferUrl } = require('../lib/rakuten-offer-key.js')
  const { requiresVerifiedVariant, matchesVerifiedRakutenOffer } = require('../lib/rakuten-offer-identity.js')
  const { judge } = require('./match-mall-candidates.js')
  const cache = require('../data/cache/sake-offers.json')
  const feed = require('../data/cache/rakuten-candidates.json')
  assert.equal(requiresVerifiedVariant(slug), true)
  const saved = cache.offers[slug] ?? []
  const wrong = {itemName:'篠峯 純米吟醸 中取り生酒 五割磨き 720ml', itemPrice:2200, availability:1, affiliateUrl:'https://hb.afl.rakuten.co.jp/hgc/example/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fmizusinsaketen%2F30100126%2F'}
  for (const candidate of [wrong, ...feed.results[slug].candidates]) {
    assert.equal(matchesVerifiedRakutenOffer(slug, candidate), false)
    assert.notEqual(judge('篠峯 純米吟醸', candidate, 'rakuten', slug), 'adopt')
  }
  const valid = getPublishableRakutenOffers(slug, saved, undefined, reviewedAt, cache.fetchedAt, Date.parse('2026-12-28T08:30Z'), cache.unavailableItems)
  assert.deepEqual(valid, [])
  assert.equal(resolveRakutenOfferUrl(valid, '/mizusinsaketen/30100126'), undefined)
})

test('Kuromatsu 900ml: only directly checked single bottles with exact tracked keys qualify', () => {
  const slug = 'kuromatsu-kenbishi'
  const { judge } = require('./match-mall-candidates.js')
  const { getPublishableRakutenOffers } = require('../lib/rakuten-publishable-offers.js')
  const { getRakutenOfferKey } = require('../lib/rakuten-offer-key.js')
  const { matchesVerifiedRakutenOffer } = require('../lib/rakuten-offer-identity.js')
  const candidates = require('../data/cache/rakuten-candidates.json').results[slug].candidates
  const reviewed = offers[slug]
  assert.equal(reviewed.itemPrice, 1397)
  const key = '/sake-shindobad/kuromatsu-kenbishi90'
  assert.equal(getRakutenOfferKey(reviewed.affiliateUrl), key)
  const actual = {...reviewed, itemName:'【ギフト対応可】 黒松剣菱 900ml 剣菱酒造 兵庫県 日本酒 お酒 ギフト プレゼント 飲み比べ 内祝い 誕生日 男性 女性 お歳暮 お年賀 冬ギフト'}
  assert.equal(judge('黒松剣菱', actual, 'rakuten', slug), 'adopt')
  for (const candidate of candidates.filter(c => getRakutenOfferKey(c.affiliateUrl) !== key)) {
    if (getRakutenOfferKey(candidate.affiliateUrl) !== '/primeliquars/570') {
      assert.notEqual(judge('黒松剣菱', candidate, 'rakuten', slug), 'adopt')
    }
  }
  for (const suffix of ['2本','3本','6本','12本','ふるさと納税','極上','720ml','セット']) {
    const bad = {...reviewed,itemName: reviewed.itemName + ' ' + suffix}
    assert.equal(matchesVerifiedRakutenOffer(slug, bad), false)
    assert.notEqual(judge('黒松剣菱', bad, 'rakuten', slug), 'adopt')
  }
  assert.notEqual(judge('黒松剣菱', {...actual,availability:0}, 'rakuten',slug),'adopt')
  const valid = getPublishableRakutenOffers(slug, [], reviewed, reviewed.fetchedAt, '2026-12-27T21:40Z', Date.parse('2026-12-28T09:00Z'))
  assert.deepEqual(valid, [reviewed])
})

test('Dec30 verified exact single-bottle links preserve price, key and corrected display identity', () => {
  const { getPublishableRakutenOffers } = require('../lib/rakuten-publishable-offers.js')
  const { getRakutenOfferKey, resolveRakutenOfferUrl } = require('../lib/rakuten-offer-key.js')
  const { matchesVerifiedRakutenOffer } = require('../lib/rakuten-offer-identity.js')
  const { judge } = require('./match-mall-candidates.js')
  const cases = [
    ['hojun-tokubetsu-junmai-karakuchi','/tlsinfo/802377',3190,1800],
    ['suminoe-tokubetsu-honjozo-honkara','/jizake-watanabe/10003106',2420,1800],
    ['tatsuriki-tokubetsu-junmai-yamadanishiki-kimoto','/syuraku-shop/40458',3630,1800],
    ['ugonotsuki-karakuchi-junmai','/manroku/0106akw-ugo-k-b',2970,1800],
    ['kokuryu-icchorai-junmai-ginjo','/b-liquors/a-02212',1550,720],
  ]
  for (const [slug,key,price,capacity] of cases) {
    const offer=offers[slug]
    assert.equal(getRakutenOfferKey(offer.affiliateUrl),key)
    assert.equal(offer.itemPrice,price)
    assert.equal(getOfferCapacityMl(offer.itemName),capacity)
    assert.equal(matchesVerifiedRakutenOffer(slug,offer),true)
    assert.equal(judge('確認用',offer,'rakuten',slug),'adopt')
    assert.notEqual(judge('確認用',{...offer,availability:0},'rakuten',slug),'adopt')
    assert.equal(matchesVerifiedRakutenOffer(slug,{...offer,itemName:offer.itemName+' 6本セット'}),false)
    const valid=getPublishableRakutenOffers(slug, [], offer,offer.fetchedAt,'2026-12-27T21:40:00Z',Date.parse(offer.fetchedAt)+1000)
    assert.equal(resolveRakutenOfferUrl(valid,key),offer.affiliateUrl)
  }
  const slug='hojun-tokubetsu-junmai-karakuchi', offer=offers[slug]
  const seller={...offer,itemName:'豊潤 芳醇辛口 特別純米 1800ml 【日本酒】【関東甲信越地方　長野県】'}
  const result=getPublishableRakutenOffers(slug,[seller],undefined,offer.fetchedAt,offer.fetchedAt,Date.parse(offer.fetchedAt)+1000)
  assert.equal(result[0].itemName,offer.itemName)
  assert.equal(matchesVerifiedRakutenOffer(slug,{...seller,itemName:seller.itemName+' 生原酒'}),false)
})

test('Dec30 no substitute: exact White pure sake, generic White daiginjo, unavailable Tenzan and Maru remain search-only', () => {
  const { requiresVerifiedVariant, matchesVerifiedRakutenOffer } = require('../lib/rakuten-offer-identity.js')
  const { rakutenSearchKeyword } = require('./lib/rakuten-search-policy.js')
  const { isRakutenOfferUnavailable } = require('../lib/rakuten-offer-review.js')
  const raw=require('../data/sakes.json')
  for (const slug of ['shirataki-junmai','niigata-second-4','saga-second-205','hyogo-hakutsuru-maru']) {
    assert.equal(requiresVerifiedVariant(slug),true)
    assert.equal(matchesVerifiedRakutenOffer(slug,{itemName:'白瀧酒造 湊屋藤助 純米大吟醸 1800ml',affiliateUrl:'https://item.rakuten.co.jp/jozen/421413/'}),false)
  }
  for(const [slug,query] of [['hyogo-hakutsuru-maru','白鶴 サケパック まる 2L'],['saga-second-205','天山 特別純米酒 720ml'],['hojun-tokubetsu-junmai-karakuchi','豊潤 芳醇辛口 特別純米 1800ml'],['kokuryu-icchorai-junmai-ginjo','黒龍 いっちょらい 純吟 720ml']]) {
    assert.equal(rakutenSearchKeyword(raw.find(s=>s.slug===slug)),query)
  }
  assert.equal(isRakutenOfferUnavailable('https://item.rakuten.co.jp/sakayainoue/4582214470108/'),true)
  assert.equal(isRakutenOfferUnavailable('https://item.rakuten.co.jp/jizake-watanabe/1012008/'),true)
  const specs=require('../data/sake-verified-specs.json')
  assert.equal(specs['saga-second-205'].specs.polishing,60)
  assert.equal(specs['shirataki-junmai'].specs.polishing,70)
  assert.equal(specs['tatsuriki-tokubetsu-junmai-yamadanishiki-kimoto'].specs.polishing,65)
  assert.equal(specs['ugonotsuki-karakuchi-junmai'].specs.polishing,undefined)
})
