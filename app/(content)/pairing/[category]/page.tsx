import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSakesByPairing } from '@/lib/data'
import { PAIRING_CATEGORIES, PAIRING_CATEGORY_IDS } from '@/lib/pairing'
import { getGuidesLinkingTo, withFeaturedGuides } from '@/lib/guides'
import SakeFavoriteCard from '@/components/SakeFavoriteCard'
import RelatedGuides from '@/components/RelatedGuides'
import BreadcrumbJsonLd from '@/components/BreadcrumbJsonLd'
import { isIndexableSake } from '@/lib/indexability'
import { getPairingQuickStart } from '@/lib/pairingQuickStart'

export const revalidate = 86400

export function generateStaticParams() {
  return PAIRING_CATEGORY_IDS.map((category) => ({ category }))
}

export async function generateMetadata(props: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const params = await props.params;
  const category = PAIRING_CATEGORIES[params.category]
  if (!category) return {}
  const indexable = getSakesByPairing(params.category).some(isIndexableSake)
  const quickStart = getPairingQuickStart(params.category)
  return {
    title: `${quickStart?.title ?? `${category.label}に合う日本酒`}|雫 SAKE SELECT`,
    description: quickStart?.description ?? `${category.label}と好相性の日本酒を一覧で紹介。今夜の料理に合う一杯を探せます。`,
    robots: indexable ? undefined : { index: false, follow: true },
    alternates: { canonical: `/pairing/${params.category}` },
  }
}

export default async function PairingPage(props: { params: Promise<{ category: string }> }) {
  const params = await props.params;
  const category = PAIRING_CATEGORIES[params.category]
  if (!category) notFound()

  const sakes = getSakesByPairing(params.category)
  const quickStart = getPairingQuickStart(params.category)
  const relatedGuides = withFeaturedGuides(
    `/pairing/${params.category}`,
    getGuidesLinkingTo(`/pairing/${params.category}`)
  )

  return (
    <div className="mx-auto max-w-3xl">
      <BreadcrumbJsonLd items={[{ name: 'トップ', path: '/' }, { name: category.label }]} />
      <nav className="content-breadcrumb">
        <Link href="/">トップ</Link>
        <span>/</span>
        <span style={{ color: 'var(--paper-white)' }}>{category.label}</span>
      </nav>

      <header className="mb-8">
        <p className="content-eyebrow mb-2">FOOD PAIRING</p>
        <h1 className="content-title text-3xl md:text-4xl">{category.label}に合う日本酒</h1>
      </header>

      {quickStart && (
        <section className="content-card mb-8" aria-labelledby="pairing-quick-start">
          <div className="panel-header">
            <h2 id="pairing-quick-start" className="panel-header__title">料理と日本酒の選び方</h2>
            <span className="panel-header__sub">QUICK GUIDE</span>
          </div>
          <p className="text-sm leading-relaxed text-washi/80">{quickStart.advice}</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link href={quickStart.guideHref} className="content-mini-card">
              <div>
                <div className="content-mini-card__name">{quickStart.guideLabel}</div>
                <div className="content-mini-card__meta">料理に合わせるコツを知る →</div>
              </div>
            </Link>
            <Link href={quickStart.searchHref} className="content-mini-card">
              <div>
                <div className="content-mini-card__name">{quickStart.searchLabel}</div>
                <div className="content-mini-card__meta">{sakes.length}銘柄の候補を甘辛・価格帯・産地で絞る →</div>
              </div>
            </Link>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-washi/60">掲載候補は料理カテゴリの情報による目安です。個別の魚種・部位や味付けと全銘柄の相性を確認したものではありません。</p>
        </section>
      )}

      <section className="content-card">
        <div className="panel-header">
          <h2 className="panel-header__title">銘柄一覧</h2>
          <span className="panel-header__sub">{sakes.length} SAKE</span>
        </div>
        {sakes.length === 0 ? (
          <p style={{ color: 'var(--mist)' }}>現在この料理に合う銘柄は準備中です。</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sakes.map((s) => (
              <SakeFavoriteCard key={s.id} sake={s} meta={`${s.prefecture} / ${s.classification}`} />
            ))}
          </div>
        )}
      </section>

      <div className="mt-8">
        <RelatedGuides guides={relatedGuides} />
      </div>

      <div className="mt-12">
        <Link href="/" className="content-back-link">← トップへ戻る</Link>
      </div>
    </div>
  )
}
