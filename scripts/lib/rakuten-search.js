// 楽天商品検索API(Ichiba Item Search)の共通呼び出しロジック。
// fetch-rakuten-links.js / fetch-furusato-links.js から共有して使う。
//
// 注意: 楽天APIは2026年にエンドポイントが app.rakuten.co.jp から
// openapi.rakuten.co.jp 系へ移行済み。実行前に下記URL・パラメータが
// 最新仕様と一致しているか公式ドキュメント(https://webservice.rakuten.co.jp/documentation/ichiba-item-search)
// を確認すること。
const fs = require('fs')
const path = require('path')

const envFile = path.join(__dirname, '..', '..', '.env.local')
if (fs.existsSync(envFile)) {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFile)
  } else {
    // Node.js 20.12 未満用の最小限フォールバック。既存の環境変数は優先する。
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
      if (!match || process.env[match[1]] !== undefined) continue
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
}

const ENDPOINT = 'https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701'

// 新エンドポイントは Origin/Referer ヘッダーから、楽天アフィリエイト管理画面に
// 登録した「掲載サイトURL」であることを検証する(未設定だと
// REQUEST_CONTEXT_BODY_HTTP_REFERRER_MISSING で403になる)。
// 必ず実際に登録した自サイトのURLを使うこと(他ドメインへのなりすましは
// 楽天の規約違反になるため行わない)。カスタムドメインに切り替えたら
// RAKUTEN_REGISTERED_SITE_URL を新ドメインに更新すること(README参照)。
const REGISTERED_SITE_URL = process.env.RAKUTEN_REGISTERED_SITE_URL || 'https://sake-catalog-japan.vercel.app/'

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function searchRakutenItems(keyword, { hits = 5, sort, page } = {}) {
  const appId = process.env.RAKUTEN_APP_ID
  const accessKey = process.env.RAKUTEN_ACCESS_KEY
  const affiliateId = process.env.RAKUTEN_AFFILIATE_ID
  const isMissing = (value) => !value || /^(your-|.*placeholder|x{3,})/i.test(value)
  if (isMissing(appId)) throw new Error('RAKUTEN_APP_ID が .env.local に設定されていません')
  if (isMissing(accessKey)) throw new Error('RAKUTEN_ACCESS_KEY が .env.local に設定されていません')
  if (isMissing(affiliateId)) {
    throw new Error('RAKUTEN_AFFILIATE_ID が未設定、またはプレースホルダーのままです')
  }

  const url = new URL(ENDPOINT)
  url.searchParams.set('applicationId', appId)
  url.searchParams.set('accessKey', accessKey)
  url.searchParams.set('affiliateId', affiliateId)
  url.searchParams.set('keyword', keyword)
  url.searchParams.set('hits', String(hits))
  url.searchParams.set('formatVersion', '2')
  if (sort) url.searchParams.set('sort', sort)
  if (page) url.searchParams.set('page', String(page))

  const res = await fetch(url.toString(), {
    headers: {
      Referer: REGISTERED_SITE_URL,
      Origin: REGISTERED_SITE_URL.replace(/\/$/, ''),
    },
  })
  if (!res.ok) {
    const errBody = await res.text().catch(() => '')
    throw new Error(`楽天API呼び出し失敗: ${res.status} ${res.statusText} (keyword: ${keyword}) ${errBody}`)
  }
  const body = await res.json()

  // 公式の formatVersion=2 は items、実運用で受け取った従来形式は Items。
  // 不明な形式を0件として扱うと、取得できていないのにキャッシュが新しくなる。
  const keys = ['items', 'Items'].filter((key) =>
    body && typeof body === 'object' && Object.hasOwn(body, key))
  if (keys.length !== 1 || !Array.isArray(body[keys[0]])) {
    throw new Error('楽天API応答の形式が不明です（items / Items の配列が必要）')
  }
  const items = body[keys[0]]
  if (items.some((item) => !item || typeof item.itemName !== 'string' ||
    !item.itemName.trim() || typeof item.itemUrl !== 'string' || !item.itemUrl.trim())) {
    throw new Error('楽天API応答に商品名または商品URLがない候補があります')
  }

  return items.map((item) => ({
    itemName: item.itemName,
    itemPrice: item.itemPrice,
    affiliateUrl: item.affiliateUrl,
    itemUrl: item.itemUrl,
    mediumImageUrls: item.mediumImageUrls,
    shopName: item.shopName,
    reviewAverage: item.reviewAverage,
    reviewCount: item.reviewCount,
    availability: item.availability,
  }))
}

module.exports = { searchRakutenItems, sleep }
