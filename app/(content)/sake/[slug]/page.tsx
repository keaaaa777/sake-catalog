import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getAllSakes, getSakeBySlug, getBreweryForSake, getSimilarSakes } from '@/lib/data'
import { FLAVOR_TYPES } from '@/lib/flavor'
import { PAIRING_CATEGORIES } from '@/lib/pairing'
import { SCENES } from '@/lib/scenes'
import { PREFECTURE_SLUGS } from '@/lib/types'
import { buildAffiliateLinks } from '@/lib/affiliate'
import { getOfferImageUrl, getOffersForSake, getOffersFetchedAt } from '@/lib/offers'
import { getEnSakeContent } from '@/lib/i18n/en-content'
import { isProductionEnvironment } from '@/lib/is-production-environment'
import { getGuidesLinkingTo } from '@/lib/guides'
import { getClassificationSlug } from '@/lib/classification'
import SakeThumb from '@/components/SakeThumb'
import FavoriteButton from '@/components/FavoriteButton'
import PurchaseButtons from '@/components/PurchaseButtons'
import ProductOfferCard from '@/components/ProductOfferCard'
import SourceInfo from '@/components/SourceInfo'
import RelatedGuides from '@/components/RelatedGuides'
import { isIndexableSake } from '@/lib/indexability'
import { getSakeBackground } from '@/lib/sake-backgrounds'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://sake-catalog-japan.sake-select.workers.dev'

export const revalidate = 86400

export function generateStaticParams() {
  return getAllSakes().map((sake) => ({ slug: sake.slug }))
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const sake = getSakeBySlug(params.slug)
  if (!sake) return {}

  const flavor = FLAVOR_TYPES[sake.flavorType]
  const description = `${sake.prefecture}の${sake.classification}「${sake.name}」。${flavor.label}(${flavor.eng})タイプの味わいと購入先を紹介。`.slice(0, 120)

  const hasEn = Boolean(getEnSakeContent(params.slug))
  const indexable = isIndexableSake(sake)

  return {
    title: `【${sake.name}】の味わい・スペック・購入先|雫 SAKE SELECT`,
    description,
    robots: indexable ? undefined : { index: false, follow: true },
    alternates: {
      canonical: `/sake/${params.slug}`,
      ...(hasEn ? { languages: { 'ja-JP': `/sake/${params.slug}`, 'en-US': `/en/sake/${params.slug}` } } : {}),
    },
    openGraph: {
      title: sake.name,
      description,
      type: 'website',
    },
  }
}

const SWEET_DRY_LABELS = ['大甘', '甘口', 'やや甘口', '中間', 'やや辛口', '辛口', '大辛口']
const LIGHT_RICH_LABELS = ['淡麗', 'やや淡麗', '中間', 'やや濃醇', '濃醇']

function scaleLabel(labels: string[], value: number, min: number, max: number) {
  const idx = Math.round(((value - min) / (max - min)) * (labels.length - 1))
  return labels[Math.max(0, Math.min(labels.length - 1, idx))]
}

export default async function SakeDetailPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const sake = getSakeBySlug(params.slug)
  if (!sake) notFound()

  const brewery = getBreweryForSake(sake)
  const flavor = FLAVOR_TYPES[sake.flavorType]
  const similar = getSimilarSakes(sake)
  const mallLinks = buildAffiliateLinks(sake)
  const offers = getOffersForSake(sake.slug)
  const offersFetchedAt = getOffersFetchedAt()
  const hasEn = Boolean(getEnSakeContent(sake.slug))
  const production = isProductionEnvironment()
  const background = getSakeBackground(sake)
  // 楽天は比較カードで表示するため、その他モールのボタンからは重複を避けて除外する
  const buttonMallLinks = offers.length > 0 ? mallLinks.filter((m) => m.mall !== 'rakuten') : mallLinks
  const topOffer = offers[0]
  const prefSlug = PREFECTURE_SLUGS[sake.prefecture]
  const relatedGuides = getGuidesLinkingTo(`/sake/${sake.slug}`)
  const classificationSlug = getClassificationSlug(sake.classification)
  const structuredImage = sake.imageRightsStatus === 'approved' && sake.imageUrl && sake.imageUrl !== '🍶'
    ? (sake.imageUrl.startsWith('http') ? sake.imageUrl : `${SITE_URL}${sake.imageUrl}`)
    : undefined
  // 自社画像が未承認の銘柄は、楽天オファーの商品画像を構造化データのimageとして代用する
  const productImage = structuredImage ?? topOffer?.imageUrl ?? getOfferImageUrl(sake.slug) ?? undefined
  // Googleの商品分類(google_product_category)に準拠した固定カテゴリ。
  // classification(純米吟醸などの特定名称)は分類として無効なため使用しない。
  const GOOGLE_PRODUCT_CATEGORY = 'Food, Beverages & Tobacco > Beverages > Alcoholic Beverages > Rice Wine & Sake'
  // 価格が判明している楽天オファーのみをOfferとして構造化データに含める
  // (価格不明のオファーを含めるとGoogleの「priceがない」エラーが再発するため)
  const structuredOffers = offers
    .filter((o) => o.itemPrice != null)
    .map((o) => ({
      '@type': 'Offer',
      url: o.affiliateUrl,
      price: o.itemPrice,
      priceCurrency: 'JPY',
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: o.shopName ?? '楽天市場' },
    }))

  const tasteAxes: { key: keyof typeof sake.taste; label: string }[] = [
    { key: 'sweetness', label: '甘み' },
    { key: 'acidity', label: '酸味' },
    { key: 'umami', label: '旨み' },
    { key: 'aroma', label: '香り' },
    { key: 'sharpness', label: 'キレ' },
  ]

  // GoogleはProductに offers / review / aggregateRating のいずれかを必須としており、
  // どれもない銘柄でProductを出すと「無効なアイテム」になる。その場合はProduct自体を出さない。
  // 楽天のレビュー評価はaggregateRatingに使わない(Googleは他サイトの評価の集約を禁止している)。
  const productJsonLd =
    structuredOffers.length > 0
      ? [
          {
            '@type': 'Product',
            name: sake.name,
            description: sake.description,
            image: productImage,
            brand: brewery ? { '@type': 'Brand', name: brewery.name } : undefined,
            category: GOOGLE_PRODUCT_CATEGORY,
            // 価格が判明しているオファーのみ含める(価格不明だと「priceがない」エラーになる)
            offers: structuredOffers,
          },
        ]
      : []

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...productJsonLd,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'トップ', item: SITE_URL },
          {
            '@type': 'ListItem',
            position: 2,
            name: sake.prefecture,
            item: prefSlug ? `${SITE_URL}/area/${prefSlug}` : undefined,
          },
          { '@type': 'ListItem', position: 3, name: sake.name },
        ],
      },
    ],
  }

  return (
    <div className="mx-auto max-w-3xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="content-breadcrumb">
        <Link href="/">トップ</Link>
        <span>/</span>
        {prefSlug ? (
          <Link href={`/area/${prefSlug}`}>{sake.prefecture}</Link>
        ) : (
          <span>{sake.prefecture}</span>
        )}
        <span>/</span>
        <span style={{ color: 'var(--paper-white)' }}>{sake.name}</span>
      </nav>

      {/* 1. 基本情報 */}
      <header className="mb-10 grid grid-cols-1 gap-6 sm:grid-cols-[160px_1fr] sm:items-center sm:gap-8">
        <div
          className="content-visual mx-auto w-40 sm:mx-0 sm:w-full"
          style={{ background: `linear-gradient(150deg, ${flavor.gradient[0]}, ${flavor.gradient[1]})` }}
        >
          <span
            className="content-visual__image"
            style={{ backgroundImage: `url(${JSON.stringify(background.url)})` }}
            aria-hidden="true"
          />
          <span className="content-visual__shine" aria-hidden="true" />
        </div>

        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {classificationSlug ? (
              <Link href={`/classification/${classificationSlug}`} className="content-pill content-pill--gold">
                {sake.classification}
              </Link>
            ) : (
              <span className="content-pill content-pill--gold">{sake.classification}</span>
            )}
            <Link href={`/type/${sake.flavorType}`} className="content-pill">
              {flavor.label}({flavor.kana})
            </Link>
          </div>
          <h1 className="content-title text-3xl md:text-4xl">{sake.name}</h1>
          <div className="mt-5"><FavoriteButton slug={sake.slug} name={sake.name} /></div>
          <p className="mt-3 text-base" style={{ color: 'var(--mist)', textShadow: '0 1px 8px rgba(0,0,0,0.8)' }}>
            {sake.prefecture}
            {brewery && (
              <>
                {' '}/{' '}
                <Link href={`/brewery/${brewery.slug}`} className="hover:underline" style={{ color: 'var(--gold-foil)' }}>
                  {brewery.name}
                </Link>
              </>
            )}
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-8">
        {/* 2. 味わいビジュアル */}
        <section className="content-card">
          <div className="panel-header">
            <h2 className="panel-header__title">味わいの特徴</h2>
            <span className="panel-header__sub">FLAVOR PROFILE</span>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="content-stat-tile">
              <div className="content-stat-tile__label">甘辛</div>
              <div className="content-stat-tile__value">{scaleLabel(SWEET_DRY_LABELS, sake.sweetDry, -3, 3)}</div>
            </div>
            <div className="content-stat-tile">
              <div className="content-stat-tile__label">淡麗濃醇</div>
              <div className="content-stat-tile__value">{scaleLabel(LIGHT_RICH_LABELS, sake.lightRich, -3, 3)}</div>
            </div>
          </div>

          {sake.specsEstimated && (
            <p className="mb-5 text-base leading-relaxed" style={{ color: 'var(--mist)' }}>
              この銘柄は日本酒度などを公式情報でまだ確認できていないため、甘辛・淡麗濃醇・香味は特定名称({sake.classification})からの目安です。
            </p>
          )}

          {sake.tasteClassificationEstimated && !sake.specsEstimated && (
            <p className="mb-5 text-base leading-relaxed" style={{ color: 'var(--mist)' }}>
              一部の商品の仕様は確認していますが、甘辛は商品固有の根拠をまだ確認できていないため特定名称からの目安です。
            </p>
          )}

          {sake.flavorProfileEstimated && (
            <p className="mb-5 text-base leading-relaxed" style={{ color: 'var(--mist)' }}>
              甘辛や香味のスコアは、出典の説明などをもとにした当サイトの目安であり、蔵元の実測値ではありません。
            </p>
          )}

          <div>
            <p className="mb-3 text-base" style={{ color: 'var(--mist)' }}>香味レーダー(5段階)</p>
            <div className="space-y-3">
              {tasteAxes.map((axis) => (
                <div key={axis.key} className="flex items-center gap-3">
                  <span className="w-12 shrink-0 text-base" style={{ color: 'var(--mist)' }}>{axis.label}</span>
                  <div className="h-2 flex-1 rounded-full bg-white/5">
                    <div
                      className="h-2 rounded-full"
                      style={{ width: `${(sake.taste[axis.key] / 5) * 100}%`, background: 'var(--gold-foil)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. スペック表 */}
        <section className="content-card">
          <div className="panel-header">
            <h2 className="panel-header__title">スペック</h2>
            <span className="panel-header__sub">SPECIFICATION</span>
          </div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 min-[420px]:grid-cols-2 sm:grid-cols-3">
            {sake.specs.polishing != null && (
              <div><dt className="text-base" style={{ color: 'var(--mist)' }}>精米歩合</dt><dd className="mt-1 text-xl font-semibold" style={{ color: 'var(--paper-white)' }}>{sake.specs.polishing}%</dd></div>
            )}
            {sake.specs.rice && (
              <div><dt className="text-base" style={{ color: 'var(--mist)' }}>使用米</dt><dd className="mt-1 text-xl font-semibold" style={{ color: 'var(--paper-white)' }}>{sake.specs.rice}</dd></div>
            )}
            {sake.specs.yeast && (
              <div><dt className="text-base" style={{ color: 'var(--mist)' }}>酵母</dt><dd className="mt-1 text-xl font-semibold" style={{ color: 'var(--paper-white)' }}>{sake.specs.yeast}</dd></div>
            )}
            {sake.specs.abv != null && (
              <div><dt className="text-base" style={{ color: 'var(--mist)' }}>アルコール度</dt><dd className="mt-1 text-xl font-semibold" style={{ color: 'var(--paper-white)' }}>{sake.specs.abv}%</dd></div>
            )}
            {sake.specs.smv != null && (
              <div><dt className="text-base" style={{ color: 'var(--mist)' }}>日本酒度</dt><dd className="mt-1 text-xl font-semibold" style={{ color: 'var(--paper-white)' }}>{sake.specs.smv}</dd></div>
            )}
            {sake.specs.acid != null && (
              <div><dt className="text-base" style={{ color: 'var(--mist)' }}>酸度</dt><dd className="mt-1 text-xl font-semibold" style={{ color: 'var(--paper-white)' }}>{sake.specs.acid}</dd></div>
            )}
          </dl>
          {sake.specsEstimated && (
            <p className="mt-5 text-base leading-relaxed" style={{ color: 'var(--mist)' }}>
              精米歩合・アルコール度・日本酒度・酸度は、蔵元の公式情報で確認できていないため掲載していません(確認中)。購入前にはラベルや販売ページの表示をご確認ください。
            </p>
          )}
        </section>

        {/* 4. おすすめの飲み方 & 5. ペアリング */}
        {(sake.servingTemp.length > 0 || sake.pairings.length > 0 || sake.scenes.length > 0) && (
          <section className="content-card">
            {sake.servingTemp.length > 0 && (
              <div className="mb-6">
                <div className="panel-header">
                  <h2 className="panel-header__title">おすすめの飲み方</h2>
                  <span className="panel-header__sub">SERVING TEMPERATURE</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sake.servingTemp.map((t) => (
                    <span key={t} className="content-pill content-pill--gold">{t}</span>
                  ))}
                </div>
              </div>
            )}

            {sake.pairings.length > 0 && (
              <div className={sake.scenes.length > 0 ? 'mb-6' : undefined}>
                <div className="panel-header">
                  <h2 className="panel-header__title">合う料理</h2>
                  <span className="panel-header__sub">FOOD PAIRING</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sake.pairings.map((p) => (
                    <Link key={p} href={`/pairing/${p}`} className="content-pill">
                      {PAIRING_CATEGORIES[p]?.label ?? p}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {sake.scenes.length > 0 && (
              <div>
                <div className="panel-header">
                  <h2 className="panel-header__title">おすすめの場面</h2>
                  <span className="panel-header__sub">OCCASION</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sake.scenes.map((scene) => (
                    <Link key={scene} href={`/scene/${scene}`} className="content-pill">
                      {SCENES[scene]?.label ?? scene}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* 6. 紹介文 */}
        <section className="content-card content-card--story">
          <span
            className="content-card__story-image"
            style={{ backgroundImage: `url(${JSON.stringify(background.url)})` }}
            role="img"
            aria-label={background.alt}
          />
          <div className="content-card__story-content">
            <div className="panel-header">
              <h2 className="panel-header__title">紹介</h2>
              <span className="panel-header__sub">ABOUT THIS SAKE</span>
            </div>
            <p
              className="text-lg leading-relaxed"
              style={{ color: 'var(--paper-white)', borderLeft: '2px solid var(--line-gold)', paddingLeft: '16px' }}
            >
              {sake.description}
            </p>
            <p className="content-card__image-note">※イメージ画像</p>
          </div>
        </section>

        {/* 7. 購入セクション */}
        <section id="purchase" className="content-card" style={{ borderColor: 'rgba(201, 176, 106, 0.4)' }}>
          <div className="panel-header">
            <h2 className="panel-header__title">この日本酒を購入する</h2>
            <span className="panel-header__sub">WHERE TO BUY</span>
          </div>
          <p className="mb-4 text-sm" style={{ color: 'var(--mist)' }}>※本サイトはアフィリエイト広告を利用しています</p>
          {sake.isPremium && (
            <p
              className="mb-4 text-sm leading-relaxed"
              style={{ color: 'var(--kurenai, #c94a4a)', border: '1px solid rgba(201, 74, 74, 0.4)', borderRadius: '8px', padding: '10px 14px' }}
            >
              ※こちらは正規価格での入手が難しい銘柄です。表示価格が参考小売価格を大きく上回る場合があります。
            </p>
          )}
          <ProductOfferCard sakeId={sake.id} slug={sake.slug} offers={offers} fetchedAt={offersFetchedAt} production={production} />
          <PurchaseButtons sakeId={sake.id} slug={sake.slug} mallLinks={buttonMallLinks} production={production} sourceFlow="detail" />
          <Link href={`/compare?slugs=${sake.slug}`} className="mt-4 inline-block text-sm hover:underline" style={{ color: 'var(--gold-foil)' }}>
            他の銘柄と比較する →
          </Link>
        </section>

        {/* 8. 類似銘柄 */}
        {similar.length > 0 && (
          <section className="content-card">
            <div className="panel-header">
              <h2 className="panel-header__title">この銘柄が好きなら</h2>
              <span className="panel-header__sub">SIMILAR SAKE</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {similar.map((s) => (
                <Link key={s.id} href={`/sake/${s.slug}`} className="content-mini-card">
                  <SakeThumb sake={s} size={40} />
                  <div>
                    <div className="content-mini-card__name">{s.name}</div>
                    <div className="content-mini-card__meta">{s.prefecture} / {s.classification}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 9. 酒蔵情報 */}
        {brewery && (
          <section className="content-card">
            <div className="panel-header">
              <h2 className="panel-header__title">酒蔵について</h2>
              <span className="panel-header__sub">THE BREWERY</span>
            </div>
            <p className="text-lg leading-relaxed" style={{ color: 'var(--paper-white)' }}>
              {brewery.description}
            </p>
            <Link href={`/brewery/${brewery.slug}`} className="mt-3 inline-block text-base hover:underline" style={{ color: 'var(--gold-foil)' }}>
              {brewery.name}の詳細を見る →
            </Link>
          </section>
        )}

        <RelatedGuides guides={relatedGuides} />

        <SourceInfo
          sources={sake.sources}
          status={sake.verificationStatus}
          lastReviewedAt={sake.lastReviewedAt}
        />
      </div>

      <div className="mt-12 flex flex-wrap gap-4">
        {hasEn && (
          <Link href={`/en/sake/${sake.slug}`} lang="en" className="content-back-link">Read in English</Link>
        )}
        <Link href="/" className="content-back-link">← トップへ戻る</Link>
      </div>
    </div>
  )
}
