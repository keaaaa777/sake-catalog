export const NEW_YEAR_GUIDE_SLUG = 'new-year-osechi-sake-guide'
export const NEW_YEAR_GUIDE_PATH = `/guide/${NEW_YEAR_GUIDE_SLUG}`

// Seasonal homepage promotion is shown annually in JST. The guide itself
// stays readable and indexable year-round, including from the guide index.
export function isNewYearFeaturePeriod(now: Date): boolean {
  if (!Number.isFinite(now.getTime())) return false
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  const month = jst.getUTCMonth() + 1
  const day = jst.getUTCDate()
  return (month === 12 && day >= 20) || (month === 1 && day <= 15)
}
