'use client'

import { useState, useEffect, useMemo, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Heart, ChevronRight } from 'lucide-react'
import { HomeSakeSummary, REGIONS, PREFECTURE_SLUGS } from '@/lib/types'
import { REGION_COLORS } from '@/lib/mapData'
import JapanMap from '@/components/JapanMap'
import WaterBackground from '@/components/WaterBackground'
import SiteFooter from '@/components/SiteFooter'
import AgeGate from '@/components/AgeGate'
import { useFavorites } from '@/lib/useFavorites'
import { isNewYearFeaturePeriod, NEW_YEAR_GUIDE_PATH } from '@/lib/seasonalFeature'

export default function HomeClient({ children }: { children?: ReactNode }) {
  const router = useRouter()
  const [step, setStep] = useState('home')
  const [showNewYearFeature, setShowNewYearFeature] = useState(false)
  useEffect(() => { setShowNewYearFeature(isNewYearFeaturePeriod(new Date())) }, [])
  const [activePanel, setActivePanel] = useState<string | null>(null)
  const [isTransitioning, setIsTransitioning] = useState(false)

  const [selectedRegion, setSelectedRegion] = useState<string | null>(null)
  const [selectedPrefecture, setSelectedPrefecture] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const { favoriteSlugs: favorites, toggleFavorite } = useFavorites()
  const [sakes, setSakes] = useState<HomeSakeSummary[]>([])
  const [isLoadingSakes, setIsLoadingSakes] = useState(false)
  const [sakesLoadError, setSakesLoadError] = useState(false)

  const loadSakes = async () => {
    if (sakes.length > 0 || isLoadingSakes) return
    setIsLoadingSakes(true)
    setSakesLoadError(false)
    try {
      const response = await fetch('/api/sakes/search-index?v=3')
      if (!response.ok) throw new Error(`Failed to load sake index: ${response.status}`)
      setSakes(await response.json() as HomeSakeSummary[])
    } catch {
      setSakesLoadError(true)
    } finally {
      setIsLoadingSakes(false)
    }
  }

  const filteredSakes = useMemo(
    () =>
      sakes.filter((sake) =>
        sake.searchText.includes(searchQuery.normalize('NFKC').toLocaleLowerCase('ja-JP'))
      ),
    [sakes, searchQuery]
  )

  // スクロール制御およびパネルオープン状態の body 反映
  useEffect(() => {
    // トップ(home)は索引セクションまでスクロールできるようにし、地図・パネル表示中のみ固定する
    const isFixed = step === 'region' || !!activePanel
    document.body.classList.toggle('fixed-screen', isFixed)
    document.body.classList.toggle('panel-opened', !!activePanel)

    // 他ページへ実遷移してこのコンポーネントがアンマウントされた際に、
    // body に付与した固定スクロール用クラスが残り続けないようにする
    return () => {
      document.body.classList.remove('fixed-screen', 'panel-opened')
    }
  }, [step, activePanel])

  // 水面トランジションを伴う遷移関数
  const changeStepWithTransition = (newStep: string, targetPanel: string | null = null) => {
    setIsTransitioning(true)
    // 水が押し寄せるトランジションのピーク時にステート更新
    setTimeout(() => {
      setStep(newStep)
      setActivePanel(targetPanel)

      // 戻るボタンやトップへの遷移時はフィルターリセット
      if (newStep === 'home' && !targetPanel) {
        setSelectedRegion(null)
        setSelectedPrefecture(null)
        setSearchQuery('')
      }
    }, 600)

    // トランジション解除
    setTimeout(() => {
      setIsTransitioning(false)
    }, 1100)
  }

  // 都道府県決定 → 選択アニメーションを見せてから一覧ページへ実遷移
  const goToPrefecture = (pref: string) => {
    setSelectedPrefecture(pref)
    if (window.SakeAudio) window.SakeAudio.playDrip(0.5)
    const slug = PREFECTURE_SLUGS[pref]
    if (!slug) return
    setTimeout(() => router.push(`/area/${slug}`), 380)
  }

  // 香味タイプ決定 → 一覧ページへ実遷移
  const goToFlavorType = (flavorType: string) => {
    if (window.SakeAudio) window.SakeAudio.playDrip(0.5)
    router.push(`/type/${flavorType}`)
  }

  // ホバー時の波紋トリガー
  const handleBtnHover = (e: React.PointerEvent<HTMLElement>) => {
    if (!window.SakeWater) return
    const canvas = document.getElementById('water-canvas')
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const btnRect = e.currentTarget.getBoundingClientRect()
    const cx = btnRect.left + btnRect.width / 2 - rect.left
    const cy = btnRect.top + btnRect.height / 2 - rect.top
    window.SakeWater.triggerRipple(cx, cy, 0.6)
  }

  // ホバー時の水滴音
  const playHoverDrip = () => {
    if (window.SakeAudio) {
      window.SakeAudio.playDrip(0.7) // やや高めの金属的なきらめき
    }
  }

  return (
    <>
      {/* 水面および音響背景 */}
      <WaterBackground />

      {/* 水面トランジション演出用 */}
      <div id="overlay-transition" className={isTransitioning ? 'is-active' : ''} aria-hidden="true" />

      {/* ヘッダー */}
      <header className="site-header">
        <div className="brand" onClick={() => changeStepWithTransition('home', null)} style={{ cursor: 'pointer' }}>
          <span className="brand__logo" aria-hidden="true">雫</span>
          <span className="brand__name">SAKE SELECT</span>
        </div>
        <div className="flex items-center gap-4">
          {favorites.length > 0 && (
            <Link href="/favorites" className="hub-back-btn flex items-center gap-2">
              ♥ お気に入り ({favorites.length})
            </Link>
          )}
          <Link href="/en" lang="en" className="text-sm text-washi/60 hover:text-gold">EN</Link>
        </div>
      </header>

      {/* メインステージ */}
      <main className="stage">
        {/* 縦書きヒーローセクション（和・静寂） */}
        <section className="hero-vertical">
          <p className="hero-vertical__eyebrow">清麗なる、一滴との対話</p>
          <h1 className="hero-vertical__title">
            清らかな水が、<br />
            銘酒を醸す。
          </h1>
          <p className="hero-vertical__lead">
            日本酒の味わいは、その土地の澄んだ水、磨き抜かれた米、<br />
            そして連綿と受け継がれる伝統の技から紡ぎ出されます。<br />
            水面に指先を触れるように、あなたに合う一杯を探してみてください。
          </p>
        </section>

        {/* 「どうやって探すか」の選択エリア */}
        <section className="search-selector">
          <h2 className="search-selector__title">酒の探し方を選ぶ</h2>

          {showNewYearFeature && (
            <Link href={NEW_YEAR_GUIDE_PATH} className="new-year-feature flex items-center justify-between gap-3 rounded-lg border border-gold/60 bg-[#30251b]/80 px-4 py-3 text-left hover:border-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
              <span>
                <span className="block text-[10px] tracking-[0.2em] text-gold">季節の特集 · NEW YEAR</span>
                <span className="mt-1 block text-base font-medium text-washi">お正月・おせちと日本酒</span>
                <span className="mt-1 block text-xs text-washi/70">料理別の相性早見表</span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-gold">→</span>
            </Link>
          )}

          <Link
            href="/area"
            className="option-btn block"
            onPointerEnter={(e) => { handleBtnHover(e); playHoverDrip(); }}
            onClick={(e) => { e.preventDefault(); changeStepWithTransition('region', 'panel-map') }}
          >
            <div className="option-btn__content">
              <div className="option-btn__meta">
                <span className="option-btn__label">地図から探す</span>
                <span className="option-btn__sub">全国の銘酒、地域ごとの個性をたどる</span>
              </div>
              <span className="option-btn__arrow" aria-hidden="true">→</span>
            </div>
          </Link>

          <Link
            href="/type"
            className="option-btn block"
            onPointerEnter={(e) => { handleBtnHover(e); playHoverDrip(); }}
            onClick={(e) => { e.preventDefault(); changeStepWithTransition('home', 'panel-taste') }}
          >
            <div className="option-btn__content">
              <div className="option-btn__meta">
                <span className="option-btn__label">好みから探す</span>
                <span className="option-btn__sub">薫・爽・醇・熟、味わいのチャートから</span>
              </div>
              <span className="option-btn__arrow" aria-hidden="true">→</span>
            </div>
          </Link>

          <Link
            href="/search"
            className="option-btn block"
            onPointerEnter={(e) => { handleBtnHover(e); playHoverDrip(); }}
            onClick={(e) => {
              e.preventDefault()
              void loadSakes()
              changeStepWithTransition('home', 'panel-brand')
            }}
          >
            <div className="option-btn__content">
              <div className="option-btn__meta">
                <span className="option-btn__label">銘柄から探す</span>
                <span className="option-btn__sub">格付け、醸造元の名前から直接探す</span>
              </div>
              <span className="option-btn__arrow" aria-hidden="true">→</span>
            </div>
          </Link>

          <Link
            href="/diagnosis"
            className="option-btn block"
            onPointerEnter={(e) => { handleBtnHover(e); playHoverDrip(); }}
          >
            <div className="option-btn__content">
              <div className="option-btn__meta">
                <span className="option-btn__label">診断から探す</span>
                <span className="option-btn__sub">今日の気分と料理から最適の一杯を診断</span>
              </div>
              <span className="option-btn__arrow" aria-hidden="true">→</span>
            </div>
          </Link>
        </section>

        {children && step === 'home' && (
          <a href="#sake-index" className="stage-scroll-cue">
            <span>SAKE INDEX</span>
            <span aria-hidden="true">↓</span>
          </a>
        )}
      </main>

      {/* 索引(サーバー描画)。トップ表示中のみ */}
      {step === 'home' && children}

      {/* 各検索パネルコンテナ */}
      <div id="panels-container" className={activePanel ? 'is-active' : ''} role="dialog" aria-modal="true">
        {/* 1. 地図から探す (移植された JapanMap を表示) */}
        {activePanel === 'panel-map' && (
          <div className="sake-panel sake-panel--map is-active" style={{ maxWidth: '1100px', width: '95vw' }}>
            <div className="panel-header shrink-0">
              <h3 className="panel-header__title">地図から探す</h3>
              <span className="panel-header__sub">REGIONAL SAKE</span>
            </div>

            <div className="flex flex-col lg:flex-row gap-6 text-left flex-1 lg:min-h-0">
              <div className="lg:w-80 flex-shrink-0 flex flex-col gap-4 lg:h-full lg:min-h-0">
                <div className="bg-[#030914]/60 p-3 rounded-xl border border-gold/20 lg:flex-1 lg:min-h-0 lg:flex lg:flex-col">
                  <div className="flex items-center gap-2 mb-2.5 shrink-0">
                    <span className="inline-flex items-center justify-center rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold tracking-wide text-sumi">STEP 1</span>
                    <span className="text-sm font-bold text-washi">地方を選択してください</span>
                  </div>
                  <div className="space-y-1.5 max-h-[180px] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto pr-1">
                    {Object.keys(REGIONS).map((region) => (
                      <button
                        key={region}
                        onClick={() => {
                          setSelectedRegion(region)
                          setSelectedPrefecture(null)
                          if (window.SakeAudio) window.SakeAudio.playDrip(0.5)
                        }}
                        className={`w-full flex items-center justify-between px-2 py-2.5 lg:py-1.5 rounded-lg border transition text-left text-xs ${
                          selectedRegion === region
                            ? 'border-gold bg-gold/10 text-gold font-bold'
                            : 'border-white/10 hover:border-gold/40 hover:bg-gold/5 text-washi/80'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: REGION_COLORS[region as keyof typeof REGION_COLORS] }}
                          />
                          <span>{region}地方</span>
                        </span>
                        <ChevronRight size={14} className="text-gold/50" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-[#030914]/60 p-3 rounded-xl border border-gold/20 lg:flex-1 lg:min-h-0 lg:flex lg:flex-col">
                  <div className="flex items-center gap-2 mb-2.5 shrink-0">
                    <span className="inline-flex items-center justify-center rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold tracking-wide text-sumi">STEP 2</span>
                    <span className="text-sm font-bold text-washi">都道府県を選択</span>
                  </div>
                  <div className="h-44 lg:h-auto lg:flex-1 lg:min-h-0">
                    {!selectedRegion ? (
                      <div className="h-full flex items-center justify-center text-center text-xs text-washi/40 bg-white/5 rounded-lg p-4">
                        先に地方を選択してください
                      </div>
                    ) : (
                      <div className="space-y-1.5 h-full overflow-y-auto pr-1">
                        {REGIONS[selectedRegion as keyof typeof REGIONS]?.map((pref) => (
                          <button
                            key={pref}
                            onClick={() => goToPrefecture(pref)}
                            className="w-full flex items-center justify-between px-2 py-2.5 lg:py-1.5 rounded-lg border border-white/5 hover:border-gold/40 hover:bg-gold/5 transition text-left text-xs text-washi"
                          >
                            <span>{pref}</span>
                            <ChevronRight size={14} className="text-gold/50" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 bg-[#030914]/40 p-4 rounded-xl border border-gold/25 min-h-[350px] lg:min-h-0 lg:h-full">
                <JapanMap
                  selectedRegion={selectedRegion}
                  selectedPrefecture={selectedPrefecture}
                  onSelectRegion={(region) => {
                    setSelectedRegion(region)
                    setSelectedPrefecture(null)
                    if (window.SakeAudio) window.SakeAudio.playDrip(0.6)
                  }}
                  onSelectPrefecture={(pref) => goToPrefecture(pref)}
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. 好みから探す */}
        {activePanel === 'panel-taste' && (
          <div className="sake-panel is-active">
            <div className="panel-header">
              <h3 className="panel-header__title">好みから探す</h3>
              <span className="panel-header__sub">FLAVOUR PROFILE</span>
            </div>
            <div className="taste-chart">
              <Link
                href="/type/kaori"
                className="taste-card text-left block"
                onPointerEnter={playHoverDrip}
                onClick={() => goToFlavorType('kaori')}
              >
                <div className="taste-card__header">
                  <h4 className="taste-card__title">薫酒 (くんしゅ)</h4>
                  <span className="taste-card__eng">Fragrant & Light</span>
                </div>
                <p className="taste-card__desc">フルーティーで華やかな香りと、軽快な飲み口。大吟醸や吟醸酒がこのタイプに属します。乾杯や、フルーツを使ったオードブルと合わせて。</p>
              </Link>

              <Link
                href="/type/sou"
                className="taste-card text-left block"
                onPointerEnter={playHoverDrip}
                onClick={() => goToFlavorType('sou')}
              >
                <div className="taste-card__header">
                  <h4 className="taste-card__title">爽酒 (そうしゅ)</h4>
                  <span className="taste-card__eng">Light & Fresh</span>
                </div>
                <p className="taste-card__desc">すっきりとした香り、軽やかでシャープなキレ味。本醸造や生酒など、冷やすと最も良さが引き立ち、様々なお料理に万成に合います。</p>
              </Link>

              <Link
                href="/type/jun"
                className="taste-card text-left block"
                onPointerEnter={playHoverDrip}
                onClick={() => goToFlavorType('jun')}
              >
                <div className="taste-card__header">
                  <h4 className="taste-card__title">醇酒 (じゅんしゅ)</h4>
                  <span className="taste-card__eng">Rich & Savoury</span>
                </div>
                <p className="taste-card__desc">米本来の深いコク、ふくよかな旨みと酸味。純米酒の多くがこれに該当し、ぬる燗にするとさらに旨みが膨らみます。お肉や濃いめのお料理に。</p>
              </Link>

              <Link
                href="/type/juku"
                className="taste-card text-left block"
                onPointerEnter={playHoverDrip}
                onClick={() => goToFlavorType('juku')}
              >
                <div className="taste-card__header">
                  <h4 className="taste-card__title">熟酒 (じゅくしゅ)</h4>
                  <span className="taste-card__eng">Aged & Heavy</span>
                </div>
                <p className="taste-card__desc">ドライフルーツやスパイスのような複雑で濃厚な香りと、とろりとした深い味わい。古酒や長期熟成酒。食後酒として、チーズやドライフルーツと。</p>
              </Link>
            </div>
          </div>
        )}

        {/* 3. 銘柄から探す */}
        {activePanel === 'panel-brand' && (
          <div className="sake-panel is-active">
            <div className="panel-header">
              <h3 className="panel-header__title">銘柄から探す</h3>
              <span className="panel-header__sub">FAMOUS BRANDS</span>
            </div>
            <div className="mb-6">
              <input
                type="text"
                placeholder="銘柄名、酒蔵、都道府県、分類などで検索..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#030914]/80 border border-gold/30 rounded-lg px-4 py-2.5 text-sm text-washi placeholder-washi/30 focus:outline-none focus:border-gold"
              />
            </div>

            <div className="brand-list max-h-[350px] overflow-y-auto pr-2">
              {isLoadingSakes ? (
                <div className="text-center py-6 text-sm text-washi/40" role="status">銘柄データを読み込んでいます...</div>
              ) : sakesLoadError ? (
                <div className="text-center py-6 text-sm text-washi/50">
                  <p>銘柄データを読み込めませんでした</p>
                  <button type="button" onClick={() => void loadSakes()} className="mt-3 text-gold hover:underline">再読み込み</button>
                </div>
              ) : filteredSakes.length === 0 ? (
                <div className="text-center py-6 text-sm text-washi/40">該当する銘柄がありません</div>
              ) : (
                filteredSakes.map((sake) => (
                  <Link key={sake.id} href={`/sake/${sake.slug}`} className="brand-row">
                    <div className="brand-row__main">
                      <span className="brand-row__name text-washi">{sake.name}</span>
                      <span className="brand-row__type text-washi/50">{sake.classification}</span>
                    </div>
                    <span className="brand-row__area">{sake.prefecture}</span>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}

      </div>

      {/* 閉じる（戻る）ボタン。初期HTMLにテキストを含めないよう activePanel 時のみ描画する */}
      {activePanel && (
        <button
          type="button"
          id="back-btn"
          className="is-active"
          onClick={() => changeStepWithTransition('home', null)}
          aria-label="詳細パネルを閉じる"
        >
          ← 閉じる
        </button>
      )}

      {/* 5. お気に入り表示 */}
      {step === 'favorites' && (
        <div className="relative z-10 min-h-screen px-6 py-28 max-w-2xl mx-auto animate-fade-in text-left">
          <button
            onClick={() => changeStepWithTransition('home', null)}
            className="mb-8 inline-flex items-center gap-2 text-sm text-washi/60 transition hover:text-gold"
          >
            ← トップへ戻る
          </button>

          <h2 className="font-display text-3xl font-bold text-gold mb-6 border-b border-gold/20 pb-4 flex items-center gap-2">
            <Heart size={26} className="text-red-400" fill="currentColor" />
            お気に入り銘柄
          </h2>

          <div className="space-y-4">
            {sakes.filter(sake => favorites.includes(sake.slug)).length === 0 ? (
              <div className="text-center py-12 text-washi/40">お気に入りはまだありません</div>
            ) : (
              sakes.filter(sake => favorites.includes(sake.slug)).map(sake => (
                <div
                  key={sake.id}
                  className="bg-[#0a172c]/40 backdrop-blur-md rounded-xl p-4 border border-gold/15 flex items-center justify-between transition hover:border-gold/30"
                >
                  <Link href={`/sake/${sake.slug}`} className="flex items-center gap-3">
                    <span
                      className="h-10 w-10 shrink-0 rounded-lg border border-gold/20 bg-cover bg-center"
                      style={{ backgroundImage: `url(${JSON.stringify(sake.backgroundImageUrl)})` }}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="font-display text-sm font-bold text-washi">{sake.name}</div>
                      <div className="text-[11px] text-gold/80">{sake.prefecture}</div>
                    </div>
                  </Link>
                  <button
                    onClick={() => toggleFavorite(sake.slug)}
                    className="p-2 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 transition hover:bg-red-500/20"
                    aria-label="お気に入り解除"
                  >
                    <Heart size={16} fill="currentColor" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      <SiteFooter />
      <AgeGate />
    </>
  )
}
