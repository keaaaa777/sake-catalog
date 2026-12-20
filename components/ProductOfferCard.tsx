'use client'

import { getRakutenOfferKey } from '@/lib/rakuten-offer-key.js'
import Image from 'next/image'
import type { SakeOffer } from '@/lib/offers'
import { isRakutenAffiliateUrl } from '@/lib/affiliate'
import { trackPurchaseLinkClick, trackAffiliateClickAttempt } from '@/lib/gtag'

import { formatOfferCapacity, getComparableLowestPriceIndices } from '@/lib/rakuten-offer-capacity.js'

interface ProductOfferCardProps {
  sakeId: string
  slug: string
  offers: SakeOffer[]
  fetchedAt: string | null
  // VERCEL_ENV は NEXT_PUBLIC_ 接頭辞が無いサーバー専用の環境変数のため、
  // クライアントコンポーネント内で直接 process.env.VERCEL_ENV を読むと
  // ブラウザ側では常に undefined になり判定が壊れる。呼び出し元の
  // サーバーコンポーネント(page.tsx)で isProductionDomain() を評価し、
  // 結果をpropとして渡すこと。
  production: boolean
  locale?: 'ja' | 'en'
}

const STALE_DAYS = 30

function formatFetchedAt(fetchedAt: string | null, locale: 'ja' | 'en') {
  if (!fetchedAt) return null
  const date = new Date(fetchedAt)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(locale === 'en' ? 'en-US' : 'ja-JP')
}

function isStale(fetchedAt: string | null) {
  if (!fetchedAt) return false
  const date = new Date(fetchedAt)
  if (Number.isNaN(date.getTime())) return false
  return (Date.now() - date.getTime()) / 86_400_000 > STALE_DAYS
}

export default function ProductOfferCard({ sakeId, slug, offers, fetchedAt, production, locale = 'ja' }: ProductOfferCardProps) {
  offers = offers.filter((offer) => getRakutenOfferKey(offer.affiliateUrl) !== null)
  const fetchedAtLabel = formatFetchedAt(fetchedAt, locale)

  if (offers.length === 0) return null
  const comparableLowest = getComparableLowestPriceIndices(offers)

  return (
    <div className="content-offer-list">
      {offers.map((offer, idx) => (
        <div key={idx} className="content-offer-card">
          {offer.imageUrl && (
            <div className="content-offer-card__thumb">
              <Image src={offer.imageUrl} alt={offer.itemName} width={72} height={72} unoptimized />
            </div>
          )}
          <div className="content-offer-card__body">
            <div className="content-offer-card__head">
              {comparableLowest.has(idx) && (
                <span className="content-offer-card__badge">{locale === 'en' ? 'Lowest listed for this size' : '掲載中・同容量の最安値'}</span>
              )}
              {offer.itemPrice != null && (
                <span className="content-offer-card__price">
                  ¥{offer.itemPrice.toLocaleString()}{locale === 'en' ? ' (tax incl.)' : ' (税込)'} / {formatOfferCapacity(offer.itemName, locale)}
                </span>
              )}
            </div>
            <p className="content-offer-card__name">{offer.itemName}</p>
            {offer.shopName && <p className="content-offer-card__shop">{offer.shopName}</p>}
            {offer.reviewCount != null && offer.reviewCount > 0 && offer.reviewAverage != null && (
              <p className="content-offer-card__review">
                ★{offer.reviewAverage.toFixed(1)} {offer.reviewCount}{locale === 'en' ? ' reviews' : '件'}
              </p>
            )}
            <a
              href={production ? `/api/out/${slug}/rakuten?${new URLSearchParams({ item: getRakutenOfferKey(offer.affiliateUrl) ?? '', source: 'offercard', lang: locale })}` : '#'}
              target={production ? '_blank' : undefined}
              rel="sponsored nofollow noopener"
              onClick={(e) => {
                if (!production) {
                  e.preventDefault()
                  trackAffiliateClickAttempt({
                    sake_id: sakeId,
                    mall: 'rakuten',
                    source_flow: 'offercard',
                    environment: 'nonproduction',
                  })
                  return
                }
                trackPurchaseLinkClick({ sake_id: sakeId, mall: 'rakuten', source_flow: 'offercard' }, isRakutenAffiliateUrl(offer.affiliateUrl))
              }}
              className="content-mall-btn content-offer-card__btn"
            >
              {locale === 'en' ? 'View this shop' : 'このお店で見る'}
            </a>
          </div>
        </div>
      ))}

      <p className="content-offer-note">
        {locale === 'en'
          ? fetchedAtLabel
            ? `Prices and stock as of ${fetchedAtLabel}.`
            : 'Price data timestamp unavailable.'
          : fetchedAtLabel
            ? `${fetchedAtLabel}時点の価格・在庫情報です。`
            : '価格取得日時は不明です。'}
        {isStale(fetchedAt) && (locale === 'en' ? ' Prices may have changed since.' : ' 価格が変動している場合があります。')}
        {locale === 'en'
          ? ' Some listings have been checked more recently. Prices exclude shipping; confirm bottle size, stock and delivery conditions with the shop.'
          : ' 一部商品は個別に再確認しています。表示価格は送料を含みません。容量・在庫・配送条件は販売店でご確認ください。'}
      </p>
      {!production && (
        <p className="content-offer-note">
          {locale === 'en'
            ? 'Purchase links are disabled in preview environments.'
            : 'プレビュー環境のため購入リンクは無効化されています。'}
        </p>
      )}
    </div>
  )
}
