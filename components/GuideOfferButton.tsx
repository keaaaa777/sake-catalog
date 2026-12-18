'use client'

import { trackPurchaseLinkClick, trackAffiliateClickAttempt } from '@/lib/gtag'

interface GuideOfferButtonProps {
  sakeId: string
  slug: string
  // 楽天の商品パス。未指定なら銘柄の楽天リンク(またはモール内検索)へ
  offerKey?: string
  isAffiliate: boolean
  production: boolean
  label: string
}

const SOURCE_FLOW = 'guidecard'

export default function GuideOfferButton({ sakeId, slug, offerKey, isAffiliate, production, label }: GuideOfferButtonProps) {
  const query = new URLSearchParams({ source: SOURCE_FLOW })
  if (offerKey) query.set('item', offerKey)

  return (
    <a
      href={production ? `/api/out/${slug}/rakuten?${query}` : '#'}
      target={production ? '_blank' : undefined}
      rel="sponsored nofollow noopener"
      onClick={(e) => {
        const event = { sake_id: sakeId, mall: 'rakuten', source_flow: SOURCE_FLOW }
        if (!production) {
          e.preventDefault()
          trackAffiliateClickAttempt({ ...event, environment: 'nonproduction' })
          return
        }
        trackPurchaseLinkClick(event, isAffiliate)
      }}
      className="content-mall-btn guide-sake-card__btn"
    >
      {label}
    </a>
  )
}
