import type { Sake } from '@/lib/types'
import { MIN_SAMPLE } from '@/lib/areaStats'

// 特定名称ページの「掲載銘柄のデータで見る」用の集計。
// 味わいタイプと飲用温度は特定名称から機械的に付けている項目なので集計に使わず、
// 出典のある精米歩合・日本酒度・度数だけを扱う。

export interface NumberSummary {
  median: number | null
  min: number | null
  max: number | null
  average: number | null
  sampleSize: number
}

function summarize(values: number[]): NumberSummary {
  if (values.length < MIN_SAMPLE) {
    return { median: null, min: null, max: null, average: null, sampleSize: values.length }
  }
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
  return {
    median,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    average: sorted.reduce((sum, v) => sum + v, 0) / sorted.length,
    sampleSize: sorted.length,
  }
}

export interface ClassificationProfile {
  sakeCount: number
  polishing: NumberSummary
  smv: NumberSummary
  abv: NumberSummary
  /** 日本酒度がプラス / 0 / マイナスの銘柄数 */
  smvSplit: { plus: number; zero: number; minus: number }
  /** 表示基準の上限を超える精米歩合が登録されていて、集計から除いた銘柄数 */
  excludedPolishing: number
  /** スペックを公式情報で確認できておらず(仮の値だった)、集計に含めていない銘柄数 */
  estimatedSpecs: number
}

const numbers = (sakes: Sake[], pick: (s: Sake) => unknown) =>
  sakes.map(pick).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))

export function getClassificationProfile(sakes: Sake[], maxPolishing?: number): ClassificationProfile {
  const allPolishing = numbers(sakes, (s) => s.specs.polishing)
  const polishing = maxPolishing ? allPolishing.filter((v) => v <= maxPolishing) : allPolishing
  const smv = numbers(sakes, (s) => s.specs.smv)
  return {
    sakeCount: sakes.length,
    polishing: summarize(polishing),
    smv: summarize(smv),
    abv: summarize(numbers(sakes, (s) => s.specs.abv)),
    smvSplit: {
      plus: smv.filter((v) => v > 0).length,
      zero: smv.filter((v) => v === 0).length,
      minus: smv.filter((v) => v < 0).length,
    },
    excludedPolishing: allPolishing.length - polishing.length,
    estimatedSpecs: sakes.filter((s) => s.specsEstimated).length,
  }
}
