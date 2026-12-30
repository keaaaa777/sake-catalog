export type SakeVolumeUnit = 'ml' | 'go' | 'sho'

export function convertSakeVolume(value: number, unit: SakeVolumeUnit, price?: number) {
  const factor = { ml: 1, go: 180, sho: 1800 }[unit]
  const ml = value * factor
  if (!Number.isFinite(ml) || ml <= 0 || ml > 1_000_000) return null
  if (price !== undefined && (!Number.isFinite(price) || price < 0 || price > 100_000_000)) return null
  return { ml, go: ml / 180, sho: ml / 1800,
    pricePerGo: price === undefined ? null : price / ml * 180,
    pricePer100ml: price === undefined ? null : price / ml * 100 }
}
