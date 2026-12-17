'use client'

import { isRakutenAffiliateUrl, type MallLink } from '@/lib/affiliate'
import { trackPurchaseLinkClick, trackAffiliateClickAttempt } from '@/lib/gtag'

interface PurchaseButtonsProps {
  sakeId: string
  slug: string
  mallLinks: MallLink[]
  production: boolean
  sourceFlow?: string
  locale?: 'ja' | 'en'
}

const EN_LABEL: Record<string, string> = {
  '楽天市場': 'Rakuten',
  'ふるさと納税でもらう': 'Get via Furusato Nozei (JP residents)',
}

export default function PurchaseButtons({ sakeId, slug, mallLinks, production, sourceFlow = 'detail', locale = 'ja' }: PurchaseButtonsProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      {mallLinks.map((m) => (
        <a
          key={m.mall}
          href={`/api/out/${slug}/${m.mall}?source=${sourceFlow}`}
          target="_blank"
          rel="sponsored nofollow noopener"
          onClick={() => {
            const event = { sake_id: sakeId, mall: m.mall, source_flow: sourceFlow }
            if (production) trackPurchaseLinkClick(event, m.mall === 'rakuten' && isRakutenAffiliateUrl(m.url))
            else trackAffiliateClickAttempt({ ...event, environment: 'nonproduction' })
          }}
          className={`content-mall-btn ${m.mall === 'furusato' ? 'content-mall-btn--furusato' : ''}`}
        >
          {m.mall === 'rakuten' && !m.isDirect
            ? locale === 'en' ? 'Search on Rakuten' : '楽天市場で探す'
            : locale === 'en' ? `View on ${EN_LABEL[m.label] || m.label}` : `${m.label}で見る`}
        </a>
      ))}
    </div>
  )
}
