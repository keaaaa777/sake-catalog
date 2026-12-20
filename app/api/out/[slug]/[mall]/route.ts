import { NextRequest, NextResponse } from 'next/server'
import { getSakeBySlug } from '@/lib/data'
import { buildAffiliateLinks } from '@/lib/affiliate'
import { getOffersForSake } from '@/lib/offers'
import { isProductionEnvironment } from '@/lib/is-production-environment'

import { resolveRakutenOfferUrl } from '@/lib/rakuten-offer-key.js'

export const dynamic = 'force-dynamic'
const REDIRECT_HEADERS = { 'Cache-Control': 'no-store' }

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ slug: string; mall: string }> }
) {
  const params = await props.params;
  const sake = getSakeBySlug(params.slug)
  if (!sake) {
    return NextResponse.redirect(new URL('/', request.url), { status: 302, headers: REDIRECT_HEADERS })
  }

  const query = request.nextUrl.searchParams
  const localePrefix = query.get('lang') === 'en' ? '/en' : ''
  const purchasePage = new URL(`${localePrefix}/sake/${sake.slug}#purchase`, request.url)
  const itemKey = query.get('item')
  let targetUrl: string | undefined

  if (params.mall === 'rakuten' && (itemKey !== null || query.has('offer'))) {
    // Never reinterpret a stale index or a removed listing as a different shop.
    targetUrl = itemKey ? resolveRakutenOfferUrl(getOffersForSake(sake.slug), itemKey) : undefined
    if (!targetUrl) return NextResponse.redirect(purchasePage, { status: 302, headers: REDIRECT_HEADERS })
  } else {
    // Untargeted buttons still lead to the configured shop or marketplace search.
    targetUrl = buildAffiliateLinks(sake).find((m) => m.mall === params.mall)?.url
  }
  if (!targetUrl) return NextResponse.redirect(purchasePage, { status: 302, headers: REDIRECT_HEADERS })

  // 楽天アフィリエイトは申請時に登録した本番ドメインでのみ掲載が認められているため、
  // preview環境(本番以外のVercelデプロイ)では実リンクへ転送しない
  if (!isProductionEnvironment()) {
    return NextResponse.redirect(purchasePage, { status: 302, headers: REDIRECT_HEADERS })
  }

  // クリック計測はクライアント側のGA4イベント(affiliate_click)に一本化している
  return NextResponse.redirect(targetUrl, {
    status: 302,
    headers: { 'Cache-Control': 'no-store' },
  })
}
