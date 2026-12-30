import sakesJson from '@/data/sakes.json'
import breweriesJson from '@/data/breweries.json'
import verifiedSakeSpecs from '@/data/sake-verified-specs.json'
import { Sake, Brewery, FlavorType, ContentSource } from '@/lib/types'
import { getClassificationSlug } from '@/lib/classification'

// Keep sourced editorial corrections separate from the automated catalog payload.
// specs を省略した修正は、商品を特定できないが紹介文の誤りだけを直したい場合に使う(数値は元のまま扱う)
type SakeProfileCorrection = Partial<Pick<Sake, 'sweetDry' | 'lightRich' | 'flavorType' | 'servingTemp' | 'pairings' | 'scenes'>> & { taste?: Partial<Sake['taste']> }
type SakeSpecCorrection = { name?: string; classification?: string; specs?: Sake['specs']; description: string; source: ContentSource; additionalSources?: ContentSource[]; profile?: SakeProfileCorrection }
const verifiedSpecs = verifiedSakeSpecs as Readonly<Record<string, SakeSpecCorrection>>

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// 一括登録時に、蔵元情報で数値を確認できなかった銘柄へ特定名称ごとの仮の値を入れていた
// (scripts/generate-second-products.js の CLASSIFICATION_DEFAULTS と同じ値)。
// 4項目すべてがこの仮の値と一致する銘柄は、数値を実データとして表示・集計しない。
const PLACEHOLDER_SPECS: Readonly<Record<string, { polishing?: number; abv: number; smv: number; acid: number }>> = {
  純米大吟醸: { polishing: 45, abv: 16.5, smv: 3, acid: 1.3 },
  大吟醸: { polishing: 45, abv: 16.5, smv: 4, acid: 1.2 },
  特別純米: { polishing: 58, abv: 15.5, smv: 3, acid: 1.4 },
  純米吟醸: { polishing: 55, abv: 15.5, smv: 3, acid: 1.3 },
  吟醸: { polishing: 55, abv: 15.5, smv: 4, acid: 1.2 },
  特別本醸造: { polishing: 58, abv: 15.5, smv: 4, acid: 1.3 },
  本醸造: { polishing: 65, abv: 15.5, smv: 4, acid: 1.3 },
  純米: { polishing: 65, abv: 15.5, smv: 3, acid: 1.4 },
  普通酒: { abv: 15.5, smv: 3, acid: 1.3 },
}

function hasPlaceholderSpecs(sake: Sake): boolean {
  if (!Object.hasOwn(PLACEHOLDER_SPECS, sake.classification)) return false
  const placeholder = PLACEHOLDER_SPECS[sake.classification]
  const { polishing, abv, smv, acid } = sake.specs
  return polishing === placeholder.polishing && abv === placeholder.abv && smv === placeholder.smv && acid === placeholder.acid
}

function withoutPlaceholderSpecs(sake: Sake): Sake {
  if (!hasPlaceholderSpecs(sake)) return sake
  // 甘辛・香味は診断で使うため残し、画面では「特定名称からの目安」と明記する
  const { polishing: _polishing, abv: _abv, smv: _smv, acid: _acid, ...rest } = sake.specs
  return { ...sake, specs: rest, specsEstimated: true, tasteClassificationEstimated: true }
}

export const allSakes = (sakesJson as Sake[]).map((sake): Sake => {
  if (!Object.hasOwn(verifiedSpecs, sake.slug)) return withoutPlaceholderSpecs(sake)
  const correction = verifiedSpecs[sake.slug]
  const base = correction.specs ? sake : withoutPlaceholderSpecs(sake)
  // 甘辛は日本酒度から機械的に算出する。定性的な根拠に基づく編集上の
  // 目安がある場合はその値を優先し、実測された数値とは区別する。
  const smv = correction.specs?.smv
  const computedSweetDry = typeof smv === 'number' ? clamp(Math.round(smv / 2), -3, 3) : base.sweetDry
  const sweetDry = correction.profile?.sweetDry ?? computedSweetDry
  const taste = typeof smv === 'number'
    ? { ...base.taste, sweetness: clamp(3 - sweetDry, 1, 5) }
    : base.taste
  return {
    ...base,
    ...correction.profile,
    sweetDry,
    // スペックの一部が確認できても、甘辛の根拠が得られなければ仮の甘辛は残る。
    tasteClassificationEstimated: hasPlaceholderSpecs(sake) && typeof smv !== 'number' && correction.profile?.sweetDry === undefined,
    taste: { ...taste, ...correction.profile?.taste },
    ...(correction.profile ? { flavorProfileEstimated: true } : {}),
    name: correction.name ?? base.name,
    classification: correction.classification ?? base.classification,
    specs: correction.specs ?? base.specs,
    description: correction.description,
    sources: [correction.source, ...(correction.additionalSources ?? []), ...(base.sources ?? [])],
    lastReviewedAt: correction.source.checkedAt,
  }
})
export const allBreweries = breweriesJson as Brewery[]

export function getAllSakes(): Sake[] {
  return allSakes
}

export function getSakeBySlug(slug: string): Sake | undefined {
  return allSakes.find((s) => s.slug === slug)
}

export function getAllBreweries(): Brewery[] {
  return allBreweries
}

export function getBreweryBySlug(slug: string): Brewery | undefined {
  return allBreweries.find((b) => b.slug === slug)
}

export function getBreweryForSake(sake: Sake): Brewery | undefined {
  return sake.breweryId ? getBreweryBySlug(sake.breweryId) : undefined
}

export function getSakesByBrewery(breweryId: string): Sake[] {
  return allSakes.filter((s) => s.breweryId === breweryId)
}

export function getSakesByPrefecture(prefecture: string): Sake[] {
  return allSakes.filter((s) => s.prefecture === prefecture)
}

export function getSakesByFlavorType(flavorType: FlavorType): Sake[] {
  return allSakes.filter((s) => s.flavorType === flavorType)
}

export function getSakesByPairing(category: string): Sake[] {
  return allSakes.filter((s) => s.pairings.includes(category))
}

export function getSakesByScene(scene: string): Sake[] {
  return allSakes.filter((s) => s.scenes.includes(scene))
}

export function getSakesByClassificationSlug(slug: string): Sake[] {
  return allSakes.filter((s) => getClassificationSlug(s.classification) === slug)
}

function informationScore(sake: Sake): number {
  const specCount = Object.values(sake.specs).filter((value) => value != null && value !== '').length
  const hasUsableImage = Boolean(sake.imageUrl && sake.imageUrl !== '🍶')
  const hasPurchaseLink = sake.affiliate.some((links) => Object.values(links).some(Boolean))

  return (
    specCount * 2
    + Math.min(sake.description.length / 50, 4)
    + Math.min(sake.servingTemp.length, 3)
    + Math.min(sake.pairings.length, 3)
    + (hasPurchaseLink ? 2 : 0)
    + (hasUsableImage ? 2 : 0)
    + (sake.isRealData ? 1 : 0)
  )
}

// 順位ではなく、情報の充実度を基礎に、4つの香味タイプと産地の偏りを
// 抑えて比較しやすい銘柄を選ぶ。売上・報酬額は選定に使用しない。
export function getFeaturedSakes(limit = 24): Sake[] {
  const flavorOrder: FlavorType[] = ['kaori', 'sou', 'jun', 'juku']
  const candidates = [...allSakes].sort(
    (a, b) => informationScore(b) - informationScore(a) || a.name.localeCompare(b.name, 'ja')
  )
  const selected: Sake[] = []
  const selectedIds = new Set<string>()
  const usedPrefectures = new Set<string>()

  while (selected.length < Math.min(limit, candidates.length)) {
    const flavorType = flavorOrder[selected.length % flavorOrder.length]
    const sameFlavor = candidates.filter((sake) => sake.flavorType === flavorType && !selectedIds.has(sake.id))
    const next = sameFlavor.find((sake) => !usedPrefectures.has(sake.prefecture)) ?? sameFlavor[0]
      ?? candidates.find((sake) => !selectedIds.has(sake.id))

    if (!next) break
    selected.push(next)
    selectedIds.add(next.id)
    usedPrefectures.add(next.prefecture)
  }

  return selected
}

// 診断結果ページのおすすめ銘柄を選ぶ。単純な先頭N件ではなく、情報の充実度で
// 並べたうえで同じ蔵元が連続しないようにし、紹介の幅を持たせる。
export function getDiagnosisRecommendations(
  flavorType: FlavorType,
  limit = 3,
  allowedSlugs?: Set<string>
): Sake[] {
  const pool = allSakes.filter(
    (s) => s.flavorType === flavorType && (!allowedSlugs || allowedSlugs.has(s.slug))
  )
  const candidates = [...pool].sort(
    (a, b) => informationScore(b) - informationScore(a) || a.name.localeCompare(b.name, 'ja')
  )

  const selected: Sake[] = []
  const usedBreweries = new Set<string>()

  for (const sake of candidates) {
    if (selected.length >= limit) break
    if (sake.breweryId && usedBreweries.has(sake.breweryId)) continue
    selected.push(sake)
    if (sake.breweryId) usedBreweries.add(sake.breweryId)
  }
  if (selected.length < limit) {
    for (const sake of candidates) {
      if (selected.length >= limit) break
      if (!selected.some((s) => s.id === sake.id)) selected.push(sake)
    }
  }

  return selected
}

export function getSimilarSakes(sake: Sake, limit = 4): Sake[] {
  return allSakes
    .filter((s) => s.id !== sake.id)
    .map((s) => {
      const dist = Math.hypot(
        s.sweetDry - sake.sweetDry,
        s.lightRich - sake.lightRich,
        s.taste.sweetness - sake.taste.sweetness,
        s.taste.aroma - sake.taste.aroma,
        s.taste.umami - sake.taste.umami
      )
      return { s, dist }
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, limit)
    .map((x) => x.s)
}
