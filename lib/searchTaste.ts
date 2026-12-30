/** 甘辛の分類仮値は、商品固有の味のデータではない。
 * 古い検索キャッシュでマーカーが欠落する場合も確実な値とみなさない。
 */
export type TasteSearchItem = {
  name: string
  sweetDry: number
  lightRich: number
  tasteClassificationEstimated?: boolean
}
export const isTasteUnconfirmed = (item: TasteSearchItem) => item.tasteClassificationEstimated !== false

export function splitSearchTaste<T extends TasteSearchItem>(items: T[], taste: string, sort: string) {
  const activeTaste = ['dry', 'balanced', 'sweet'].includes(taste)
  const tasteSort = sort === 'dry' || sort === 'sweet'
  const matches: T[] = []
  const unconfirmed: T[] = []
  for (const item of items) {
    if (activeTaste && isTasteUnconfirmed(item)) {
      unconfirmed.push(item)
      continue
    }
    if (taste === 'dry' && item.sweetDry < 2) continue
    if (taste === 'balanced' && Math.abs(item.sweetDry) > 1) continue
    if (taste === 'sweet' && item.sweetDry > -2) continue
    matches.push(item)
  }
  matches.sort((a, b) => {
    if (tasteSort) {
      const difference = Number(isTasteUnconfirmed(a)) - Number(isTasteUnconfirmed(b))
      if (difference) return difference
      // 未確認銘柄の仮スコアで順位を付けない。
      if (isTasteUnconfirmed(a)) return 0
    }
    if (sort === 'name') return a.name.localeCompare(b.name, 'ja')
    if (sort === 'dry') return b.sweetDry - a.sweetDry
    if (sort === 'sweet') return a.sweetDry - b.sweetDry
    if (sort === 'light') return a.lightRich - b.lightRich
    if (sort === 'rich') return b.lightRich - a.lightRich
    return 0
  })
  return { matches, unconfirmed, activeTaste }
}
