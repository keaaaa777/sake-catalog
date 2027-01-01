'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { FLAVOR_TYPES } from '@/lib/flavor'
import { PAIRING_CATEGORIES } from '@/lib/pairing'
import type { FlavorType, HomeSakeSummary } from '@/lib/types'
import FavoriteButton from '@/components/FavoriteButton'
import { trackSearchResultClick, trackSearchResults } from '@/lib/gtag'
import { isTasteUnconfirmed, splitSearchTaste } from '@/lib/searchTaste'
import { SEARCH_TEXT_PARAMETERS } from '@/lib/searchPrivacy'

const PAGE_SIZE = 30
const SELECT_CLASS = 'w-full rounded-lg border border-gold/25 bg-[#030914]/80 px-3 py-2.5 text-sm text-washi focus:border-gold focus:outline-none'
type SortId = 'recommended' | 'name' | 'dry' | 'sweet' | 'light' | 'rich'

function normalize(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase('ja-JP')
}

export default function SearchClient({ production }: { production: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [sakes, setSakes] = useState<HomeSakeSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [flavor, setFlavor] = useState(() => searchParams.get('flavor') || '')
  const [prefecture, setPrefecture] = useState(() => searchParams.get('pref') || '')
  const [classification, setClassification] = useState(() => searchParams.get('class') || '')
  const [taste, setTaste] = useState(() => searchParams.get('taste') || '')
  const [price, setPrice] = useState(() => searchParams.get('price') || '')
  const [temperature, setTemperature] = useState(() => searchParams.get('temp') || '')
  const [pairing, setPairing] = useState(() => searchParams.get('pairing') || '')
  const [sort, setSort] = useState<SortId>(() => (searchParams.get('sort') as SortId) || 'recommended')
  const currentFilters = { flavor, prefecture, classification, taste, price, temperature, pairing, sort }
  const currentFiltersRef = useRef(currentFilters)
  currentFiltersRef.current = currentFilters
  const [visibleCount, setVisibleCount] = useState(() => {
    const page = Number(searchParams.get('page'))
    return Number.isInteger(page) && page > 1 ? Math.min(page, 1000) * PAGE_SIZE : PAGE_SIZE
  })
  const [unconfirmedVisibleCount, setUnconfirmedVisibleCount] = useState(PAGE_SIZE)
  const skipFilterReset = useRef(true)
  const lastTrackedResults = useRef('')

  const loadSakes = async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const response = await fetch('/api/sakes/search-index?v=3')
      if (!response.ok) throw new Error(`Failed to load sake index: ${response.status}`)
      setSakes(await response.json() as HomeSakeSummary[])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const legacyQuery = window.__sakeLegacySearchQuery || new URLSearchParams(window.location.search).get('q')
    delete window.__sakeLegacySearchQuery
    if (legacyQuery) setQuery(legacyQuery)
    void loadSakes()
  }, [])

  const serializedSearchParams = searchParams.toString()

  // Keep controls and pagination in sync when the user navigates with Back/Forward.
  useEffect(() => {
    const params = new URLSearchParams(serializedSearchParams)
    const requestedSort = params.get('sort') as SortId | null
    const nextValues = {
      flavor: params.get('flavor') || '',
      prefecture: params.get('pref') || '',
      classification: params.get('class') || '',
      taste: params.get('taste') || '',
      price: params.get('price') || '',
      temperature: params.get('temp') || '',
      pairing: params.get('pairing') || '',
      sort: requestedSort && ['recommended', 'name', 'dry', 'sweet', 'light', 'rich'].includes(requestedSort) ? requestedSort : 'recommended',
    }
    const current = currentFiltersRef.current
    const filtersChanged = nextValues.flavor !== current.flavor
      || nextValues.prefecture !== current.prefecture
      || nextValues.classification !== current.classification
      || nextValues.taste !== current.taste
      || nextValues.price !== current.price
      || nextValues.temperature !== current.temperature
      || nextValues.pairing !== current.pairing
      || nextValues.sort !== current.sort
    if (filtersChanged) {
      skipFilterReset.current = true
      setUnconfirmedVisibleCount(PAGE_SIZE)
    }
    setFlavor(nextValues.flavor)
    setPrefecture(nextValues.prefecture)
    setClassification(nextValues.classification)
    setTaste(nextValues.taste)
    setPrice(nextValues.price)
    setTemperature(nextValues.temperature)
    setPairing(nextValues.pairing)
    setSort(nextValues.sort)
    const page = Number(params.get('page'))
    setVisibleCount(Number.isInteger(page) && page > 1 ? Math.min(page, 1000) * PAGE_SIZE : PAGE_SIZE)
  }, [serializedSearchParams])

  useEffect(() => {
    if (skipFilterReset.current) {
      skipFilterReset.current = false
      return
    }
    setVisibleCount(PAGE_SIZE)
    setUnconfirmedVisibleCount(PAGE_SIZE)
  }, [classification, flavor, pairing, prefecture, price, query, sort, taste, temperature])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      // Keep campaign parameters and shareable filters, but not private input.
      const params = new URLSearchParams(window.location.search)
      for (const key of [...SEARCH_TEXT_PARAMETERS, 'flavor', 'pref', 'class', 'taste', 'price', 'temp', 'pairing', 'sort', 'page']) params.delete(key)
      if (flavor) params.set('flavor', flavor)
      if (prefecture) params.set('pref', prefecture)
      if (classification) params.set('class', classification)
      if (taste) params.set('taste', taste)
      if (price) params.set('price', price)
      if (temperature) params.set('temp', temperature)
      if (pairing) params.set('pairing', pairing)
      if (sort !== 'recommended') params.set('sort', sort)
      if (visibleCount > PAGE_SIZE) params.set('page', String(Math.ceil(visibleCount / PAGE_SIZE)))
      const next = params.size > 0 ? `${pathname}?${params}` : pathname
      if (next !== window.location.pathname + window.location.search) router.replace(next, { scroll: false })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [classification, flavor, pairing, pathname, prefecture, price, router, sort, taste, temperature, visibleCount])

  const prefectures = useMemo(
    () => [...new Set(sakes.map((sake) => sake.prefecture))].sort((a, b) => a.localeCompare(b, 'ja')),
    [sakes]
  )
  const classifications = useMemo(
    () => [...new Set(sakes.map((sake) => sake.classification))].sort((a, b) => a.localeCompare(b, 'ja')),
    [sakes]
  )

  const { matches: filtered, unconfirmed, activeTaste } = useMemo(() => {
    const normalizedQuery = normalize(query.trim())
    const results = sakes.filter((sake) => {
      if (normalizedQuery && !sake.searchText.includes(normalizedQuery)) return false
      if (flavor && sake.flavorType !== flavor) return false
      if (prefecture && sake.prefecture !== prefecture) return false
      if (classification && sake.classification !== classification) return false
      if (price && sake.priceRange !== Number(price)) return false
      if (temperature === 'cold' && !sake.servingTemp.some((item) => /雪冷え|花冷え|涼冷え/.test(item))) return false
      if (temperature === 'room' && !sake.servingTemp.includes('常温')) return false
      if (temperature === 'warm' && !sake.servingTemp.some((item) => item.includes('燗'))) return false
      if (pairing && !sake.pairings.includes(pairing)) return false
      return true
    })
    return splitSearchTaste(results, taste, sort)
  }, [classification, flavor, pairing, prefecture, price, query, sakes, sort, taste, temperature])

  useEffect(() => {
    const trimmed = normalize(query.trim())
    if (!trimmed) {
      lastTrackedResults.current = ''
      return
    }
    if (loading || loadError) return
    // A filter change is a new search state even when the count is the same.
    // The key stays local; only bounded result counts leave the component.
    const key = JSON.stringify([trimmed, classification, flavor, pairing, prefecture, price, taste, temperature])
    if (key === lastTrackedResults.current) return
    const timer = window.setTimeout(() => {
      lastTrackedResults.current = key
      trackSearchResults(filtered.length, unconfirmed.length)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [query, classification, flavor, pairing, prefecture, price, taste, temperature, loading, loadError, filtered.length, unconfirmed.length])

  const visible = filtered.slice(0, visibleCount)
  const tasteSort = sort === 'dry' || sort === 'sweet'
  const hasFilters = Boolean(query || flavor || prefecture || classification || taste || price || temperature || pairing || sort !== 'recommended')
  const resetFilters = () => {
    setQuery('')
    setFlavor('')
    setPrefecture('')
    setClassification('')
    setTaste('')
    setPrice('')
    setTemperature('')
    setPairing('')
    setSort('recommended')
  }

  return (
    <section className="content-card">
      <div className="panel-header">
        <h2 className="panel-header__title">銘柄一覧</h2>
        <span className="panel-header__sub">{loading ? 'LOADING' : `${filtered.length} / ${sakes.length} SAKE`}</span>
      </div>

      <div className="mb-6 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm text-washi/70">キーワード</span>
          <input type="search" placeholder="銘柄名、酒蔵、都道府県、使用米、料理など" value={query} onChange={(event) => setQuery(event.target.value)} className="w-full rounded-lg border border-gold/30 bg-[#030914]/80 px-4 py-3 text-sm text-washi placeholder-washi/30 focus:border-gold focus:outline-none" />
          <span className="mt-1 block text-xs text-washi/50">入力したキーワードは共有URLやアクセス解析には含めません。</span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FilterSelect label="香味タイプ" value={flavor} onChange={setFlavor}>
            <option value="">すべて</option>
            {(Object.entries(FLAVOR_TYPES) as [FlavorType, typeof FLAVOR_TYPES[FlavorType]][]).map(([id, item]) => <option key={id} value={id}>{item.label}（{item.kana}）</option>)}
          </FilterSelect>
          <FilterSelect label="都道府県" value={prefecture} onChange={setPrefecture}>
            <option value="">全国</option>
            {prefectures.map((item) => <option key={item} value={item}>{item}</option>)}
          </FilterSelect>
          <FilterSelect label="特定名称" value={classification} onChange={setClassification}>
            <option value="">すべて</option>
            {classifications.map((item) => <option key={item} value={item}>{item}</option>)}
          </FilterSelect>
          <FilterSelect label="甘辛" value={taste} onChange={setTaste}>
            <option value="">すべて</option><option value="dry">辛口</option><option value="balanced">中間</option><option value="sweet">甘口</option>
          </FilterSelect>
          <FilterSelect label="価格帯" value={price} onChange={setPrice}>
            <option value="">すべて</option><option value="1">¥</option><option value="2">¥¥</option><option value="3">¥¥¥</option><option value="4">¥¥¥¥</option>
          </FilterSelect>
          <FilterSelect label="飲用温度" value={temperature} onChange={setTemperature}>
            <option value="">すべて</option><option value="cold">冷酒</option><option value="room">常温</option><option value="warm">燗酒</option>
          </FilterSelect>
          <FilterSelect label="合う料理" value={pairing} onChange={setPairing}>
            <option value="">すべて</option>
            {Object.entries(PAIRING_CATEGORIES).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
          </FilterSelect>
          <FilterSelect label="並べ替え" value={sort} onChange={(value) => setSort(value as SortId)}>
            <option value="recommended">おすすめ順</option><option value="name">名前順</option><option value="dry">辛口順</option><option value="sweet">甘口順</option><option value="light">軽快順</option><option value="rich">濃醇順</option>
          </FilterSelect>
        </div>
        {hasFilters && <button type="button" onClick={resetFilters} className="text-sm text-gold hover:underline">検索条件をすべて解除</button>}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-washi/50" role="status">銘柄データを読み込んでいます...</div>
      ) : loadError ? (
        <div className="py-12 text-center text-sm text-washi/60"><p>銘柄データを読み込めませんでした</p><button type="button" onClick={() => void loadSakes()} className="mt-3 text-gold hover:underline">再読み込み</button></div>
      ) : filtered.length === 0 && unconfirmed.length === 0 ? (
        <div className="py-12 text-center text-sm text-washi/50"><p>条件に合う銘柄がありません</p><button type="button" onClick={resetFilters} className="mt-3 text-gold hover:underline">条件を解除する</button></div>
      ) : (
        <>
          {(activeTaste || tasteSort) && (
            <p className="mb-4 text-xs leading-relaxed text-washi/70">
              甘辛は掲載データからの目安で、実際の感じ方には個人差があります。特定名称からの仮の甘辛や確認状況が不明な銘柄は、甘辛の一致・順位を確定できないため区別しています。
            </p>
          )}
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-washi/70">甘辛の条件に合う銘柄がありません。下の未確認銘柄もご覧いただけます。</p>
          ) : (
            <ResultCards items={visible} production={production} markTaste={activeTaste || tasteSort} />
          )}
          <div className="mt-7 text-center">
            <p className="mb-3 text-xs text-washi/50">{visible.length}件を表示中（全{filtered.length}件）</p>
            {visible.length < filtered.length && <button type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)} className="rounded-full border border-gold/40 px-7 py-2.5 text-sm text-gold transition hover:bg-gold/10">次の30件を表示</button>}
          </div>
          {activeTaste && unconfirmed.length > 0 && (
            <details className="mt-8 rounded-lg border border-gold/20 p-4">
              <summary className="cursor-pointer text-sm font-medium text-washi">
                甘辛未確認・特定名称からの目安（{unconfirmed.length}銘柄）
              </summary>
              <p className="my-4 text-xs leading-relaxed text-washi/70">甘辛では絞り込んでいません。キーワード・産地など、ほかの検索条件に合う銘柄です。</p>
              <ResultCards items={unconfirmed.slice(0, unconfirmedVisibleCount)} production={production} markTaste />
              {unconfirmedVisibleCount < unconfirmed.length && (
                <button type="button" onClick={() => setUnconfirmedVisibleCount(count => count + PAGE_SIZE)} className="mt-4 rounded-full border border-gold/40 px-6 py-2 text-sm text-gold">未確認銘柄をさらに30件表示</button>
              )}
            </details>
          )}
        </>
      )}
    </section>
  )
}

function ResultCards({ items, production, markTaste }: { items: HomeSakeSummary[]; production: boolean; markTaste: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((sake) => (
        <div key={sake.id} className="relative">
          <Link
            href={`/sake/${sake.slug}`}
            className="content-mini-card pr-14"
            onClick={() => {
              if (production) trackSearchResultClick({ sake_id: sake.id, has_priced_offer: sake.hasPricedOffer ? 1 : 0 })
            }}
          >
            <span className="h-10 w-10 shrink-0 rounded-lg border border-gold/20 bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(sake.backgroundImageUrl)})` }} aria-hidden="true" />
            <div className="min-w-0">
              <div className="content-mini-card__name">{sake.name}</div>
              <div className="content-mini-card__meta">{sake.prefecture} / {sake.classification} / {FLAVOR_TYPES[sake.flavorType].label}</div>
              {markTaste && isTasteUnconfirmed(sake) && (
                <span className="mt-1 block text-xs text-washi/70">
                  {sake.tasteClassificationEstimated === true ? '甘辛：特定名称からの目安' : '甘辛：確認状況不明'}
                </span>
              )}
              {sake.hasPricedOffer && <span className="mt-1 block text-xs font-medium text-gold">購入先・価格を見る →</span>}
            </div>
          </Link>
          <span className="absolute right-3 top-1/2 -translate-y-1/2"><FavoriteButton slug={sake.slug} name={sake.name} compact /></span>
        </div>
      ))}
    </div>
  )
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs text-washi/60">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={SELECT_CLASS}>{children}</select>
    </label>
  )
}
