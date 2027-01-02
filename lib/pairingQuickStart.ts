export interface PairingQuickStart {
  title: string
  description: string
  advice: string
  guideHref: string
  guideLabel: string
  searchHref: string
  searchLabel: string
}

// Pilot on the two most prominent homepage pairing categories that already
// have dedicated explanatory guides. No new catalog tags or recommendations.
const QUICK_STARTS: Record<string, PairingQuickStart> = {
  sashimi: {
    title: '刺身・寿司に合う日本酒｜魚の種類・味わいから選ぶ',
    description: '白身・貝には軽快な味わい、脂の乗った魚には旨みや酸味を目安に。魚種別の選び方と、料理・甘辛・価格帯で日本酒を絞り込む検索を案内します。',
    advice: '白身魚や貝には香りが穏やかですっきりした酒、脂の乗った魚には旨みや酸味のある酒を目安に。魚の部位や醤油・薬味などの味付けによって相性は変わります。',
    guideHref: '/guide/sashimi-sake-guide',
    guideLabel: '魚の種類別の早見表を見る',
    searchHref: '/search?pairing=sashimi',
    searchLabel: '刺身・寿司で絞り込んで探す',
  },
  yakitori: {
    title: '焼き鳥・肉料理に合う日本酒｜塩・たれ・味わいから選ぶ',
    description: '塩味や香ばしさにはすっきり系、たれや照り焼きには旨み系を目安に。部位・味付け別の選び方と、料理・甘辛・価格帯で日本酒を絞り込む検索を案内します。',
    advice: '塩味や香ばしさには後味が軽い酒、甘辛いたれや照り焼きには旨みのある酒を目安に。脂の多い部位では酸味やキレなども参考にしましょう。',
    guideHref: '/guide/yakitori-sake-pairing-guide',
    guideLabel: '塩・たれ・部位別の選び方を見る',
    searchHref: '/search?pairing=yakitori',
    searchLabel: '焼き鳥・肉料理で絞り込んで探す',
  },
}

export function getPairingQuickStart(category: string): PairingQuickStart | undefined {
  return Object.prototype.hasOwnProperty.call(QUICK_STARTS, category) ? QUICK_STARTS[category] : undefined
}
