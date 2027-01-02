import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSakesByClassificationSlug } from '@/lib/data'
import { CLASSIFICATIONS, CLASSIFICATION_SLUG_IDS } from '@/lib/classification'
import { getGuidesLinkingTo, withFeaturedGuides } from '@/lib/guides'
import SakeFavoriteCard from '@/components/SakeFavoriteCard'
import RelatedGuides from '@/components/RelatedGuides'
import BreadcrumbJsonLd from '@/components/BreadcrumbJsonLd'
import { isIndexableSake } from '@/lib/indexability'
import { formatSigned } from '@/lib/areaStats'
import {
  CLASSIFICATION_COMMON_NOTE,
  CLASSIFICATION_GUIDES,
  CLASSIFICATION_REFERENCES,
} from '@/lib/classificationContent'
import { getClassificationProfile, type NumberSummary } from '@/lib/classificationStats'

export const revalidate = 86400

export function generateStaticParams() {
  return CLASSIFICATION_SLUG_IDS.map((slug) => ({ slug }))
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const classification = CLASSIFICATIONS[params.slug]
  if (!classification) return {}
  const sakes = getSakesByClassificationSlug(params.slug)
  const indexable = sakes.some(isIndexableSake)
  const guide = CLASSIFICATION_GUIDES[params.slug]
  return {
    title: `${pageHeading(params.slug, classification.label)}|雫 SAKE SELECT`,
    description: `${classification.desc} ${guide ? `${guide.formalName}の条件やほかの特定名称との違い、` : ''}掲載${sakes.length}銘柄の精米歩合・日本酒度の傾向と銘柄一覧を紹介します。`,
    robots: indexable ? undefined : { index: false, follow: true },
    alternates: { canonical: `/classification/${params.slug}` },
  }
}

function pageHeading(slug: string, label: string): string {
  const guide = CLASSIFICATION_GUIDES[slug]
  if (!guide) return `${label}の日本酒一覧`
  if (slug === "junmai-daiginjo") return "純米大吟醸酒とは？大吟醸との違い・精米歩合・銘柄一覧"
  if (slug === "daiginjo") return "大吟醸酒とは？純米大吟醸との違い・精米歩合・銘柄一覧"
  return guide.rule
    ? `${guide.formalName}とは?精米歩合・特徴と銘柄一覧`
    : `${guide.formalName}とは?特定名称との違いと銘柄一覧`
}

function SummaryTile({ label, stat, render }: { label: string; stat: NumberSummary; render: (s: NumberSummary) => React.ReactNode }) {
  return (
    <div className="content-stat-tile">
      <div className="content-stat-tile__label">{label}</div>
      <div className="content-stat-tile__value">
        {stat.median !== null ? render(stat) : <span className="text-sm" style={{ color: 'var(--mist)' }}>データ不足</span>}
      </div>
    </div>
  )
}

export default async function ClassificationPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const classification = CLASSIFICATIONS[params.slug]
  if (!classification) notFound()

  const sakes = getSakesByClassificationSlug(params.slug)
  const guide = CLASSIFICATION_GUIDES[params.slug]
  const profile = getClassificationProfile(sakes, guide?.maxPolishing)
  const heading = pageHeading(params.slug, classification.label)
  const comparisonPilot = params.slug === "junmai-daiginjo" || params.slug === "daiginjo"
  const faqJsonLd = guide && guide.faqs.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: guide.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      }
    : null
  const relatedGuides = withFeaturedGuides(
    `/classification/${params.slug}`,
    getGuidesLinkingTo(`/classification/${params.slug}`)
  )

  return (
    <div className="mx-auto max-w-3xl">
      <BreadcrumbJsonLd
        items={[
          { name: 'トップ', path: '/' },
          { name: '特定名称から探す', path: '/classification' },
          { name: classification.label },
        ]}
      />
      <nav className="content-breadcrumb">
        <Link href="/">トップ</Link>
        <span>/</span>
        <Link href="/classification">特定名称から探す</Link>
        <span>/</span>
        <span style={{ color: 'var(--paper-white)' }}>{classification.label}</span>
      </nav>

      <header className="mb-8">
        <p className="content-eyebrow mb-2">{classification.eng}</p>
        <h1 className="content-title text-3xl md:text-4xl">{heading}</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed" style={{ color: 'var(--mist)' }}>{classification.desc}</p>
      </header>

      {comparisonPilot && guide && (
        <nav aria-label="このページの内容" className="mb-8 flex flex-wrap gap-2">
          <a href="#classification-definition" className="content-back-link">定義・違い</a>
          <a href="#classification-list" className="content-back-link">{sakes.length}銘柄の一覧</a>
          <a href="#classification-faq" className="content-back-link">よくある質問</a>
          <Link href={`/search?class=${encodeURIComponent(classification.label)}`} className="content-back-link">甘辛・価格で絞り込む</Link>
        </nav>
      )}

      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      )}

      {guide && (
        <section id="classification-definition" className="content-card mb-8 scroll-mt-24">
          <div className="panel-header">
            <h2 className="panel-header__title">{guide.formalName}とは</h2>
            <span className="panel-header__sub">DEFINITION</span>
          </div>
          <div className="guide-prose">
            {guide.rule && (
              <table className="guide-table-compact">
                <tbody>
                  <tr><th>使用原料</th><td>{guide.rule.ingredients}</td></tr>
                  <tr><th>精米歩合</th><td>{guide.rule.polishing}</td></tr>
                  <tr><th>製法</th><td>{guide.rule.method}</td></tr>
                  <tr><th>香味・色沢</th><td>{guide.rule.quality}</td></tr>
                </tbody>
              </table>
            )}
            {guide.overview.map((text) => (
              <p key={text}>{text}</p>
            ))}
            <p className="guide-note">{CLASSIFICATION_COMMON_NOTE}</p>
            {guide.differences.length > 0 && (
              <>
                <h3 className="mt-6 mb-2 text-sm tracking-widest" style={{ color: 'var(--gold-foil)' }}>ほかの特定名称との違い</h3>
                <ul>
                  {guide.differences.map((d) => (
                    <li key={d.slug}>
                      <Link href={`/classification/${d.slug}`}>{CLASSIFICATIONS[d.slug]?.label}</Link>:{d.text}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p>
              8種類の違いをまとめて見たい方は<Link href="/guide/junmai-ginjo-daiginjo-guide">純米・吟醸・大吟醸の違い</Link>、ラベルの読み方は<Link href="/guide/how-to-read-sake-label">日本酒ラベルの見方</Link>で解説しています。
            </p>
          </div>
        </section>
      )}

      {(profile.polishing.median !== null || profile.smv.median !== null || profile.abv.median !== null) && (
        <section className="content-card mb-8">
          <div className="panel-header">
            <h2 className="panel-header__title">掲載銘柄のデータで見る{classification.label}</h2>
            <span className="panel-header__sub">DATA</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="content-stat-tile">
              <div className="content-stat-tile__label">掲載銘柄</div>
              <div className="content-stat-tile__value">{profile.sakeCount}</div>
            </div>
            <SummaryTile
              label="精米歩合(中央値)"
              stat={profile.polishing}
              render={(s) => (<>{s.median}<span className="text-sm">%</span></>)}
            />
            <SummaryTile label="平均日本酒度" stat={profile.smv} render={(s) => formatSigned(s.average ?? 0)} />
            <SummaryTile
              label="度数(中央値)"
              stat={profile.abv}
              render={(s) => (<>{s.median}<span className="text-sm">%</span></>)}
            />
          </div>
          <div className="guide-prose mt-4">
            {profile.polishing.median !== null && (
              <p>
                {`精米歩合が分かる${profile.polishing.sampleSize}銘柄では、${profile.polishing.min}%から${profile.polishing.max}%までの幅があります。`}
                {guide?.maxPolishing && profile.polishing.median !== null && profile.polishing.median < guide.maxPolishing
                  ? `表示基準の上限は${guide.maxPolishing}%以下で、精米歩合を確認できた${profile.polishing.sampleSize}銘柄のうち半数以上は条件よりさらに磨いた米を使っています。`
                  : ''}
              </p>
            )}
            {profile.smv.median !== null && (
              <p>
                {`日本酒度が分かる${profile.smv.sampleSize}銘柄のうち、プラス(辛口寄り)が${profile.smvSplit.plus}銘柄、マイナス(甘口寄り)が${profile.smvSplit.minus}銘柄${profile.smvSplit.zero > 0 ? `、±0が${profile.smvSplit.zero}銘柄` : ''}です。甘辛の感じ方は酸度などでも変わるため、`}
                <Link href="/guide/nihonshu-do-guide">日本酒度と酸度の読み方</Link>もあわせてご覧ください。
              </p>
            )}
          </div>
          <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--mist)' }}>
            {`数値は当サイトの掲載銘柄のうち、蔵元の公式情報などをもとに登録した値から算出しています。${classification.label}全体の統計ではありません。`}
            {profile.estimatedSpecs > 0 ? `スペックを公式情報でまだ確認できていない${profile.estimatedSpecs}銘柄は集計に含めていません。` : ''}
            {profile.excludedPolishing > 0 ? `表示基準の上限を超える精米歩合が登録されている${profile.excludedPolishing}銘柄は、確認中のため集計から除いています。` : ''}
          </p>
        </section>
      )}

      <section id="classification-list" className="content-card scroll-mt-24">
        <div className="panel-header">
          <h2 className="panel-header__title">銘柄一覧</h2>
          <span className="panel-header__sub">{sakes.length} SAKE</span>
        </div>
        {sakes.length === 0 ? (
          <p style={{ color: 'var(--mist)' }}>現在この分類の銘柄は準備中です。</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {sakes.map((s) => (
              <SakeFavoriteCard key={s.id} sake={s} meta={s.prefecture} />
            ))}
          </div>
        )}
      </section>

      {guide && guide.faqs.length > 0 && (
        <section id="classification-faq" className="content-card mt-8 scroll-mt-24">
          <div className="panel-header">
            <h2 className="panel-header__title">よくある質問</h2>
            <span className="panel-header__sub">FAQ</span>
          </div>
          <div className="guide-prose">
            {guide.faqs.map((faq) => (
              <div key={faq.question} className="mb-5">
                <h3 className="mb-1 text-base" style={{ color: 'var(--paper-white)' }}>{faq.question}</h3>
                <p>{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8">
        <RelatedGuides guides={relatedGuides} />
      </div>

      {guide && (
        <section className="content-card mt-8 text-sm leading-relaxed" style={{ color: 'var(--mist)' }}>
          <div className="panel-header">
            <h2 className="panel-header__title">参考資料</h2>
            <span className="panel-header__sub">SOURCES</span>
          </div>
          <ul className="space-y-2">
            {CLASSIFICATION_REFERENCES.map((reference) => (
              <li key={reference.url}>
                <a href={reference.url} target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: 'var(--gold-foil)' }}>
                  {reference.title} ↗
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4">
            <Link href="/editorial-policy" className="hover:underline" style={{ color: 'var(--gold-foil)' }}>編集方針</Link>
          </p>
        </section>
      )}

      <div className="mt-12">
        <Link href="/" className="content-back-link">← トップへ戻る</Link>
      </div>
    </div>
  )
}
