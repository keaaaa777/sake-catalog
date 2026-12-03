import type { MetadataRoute } from 'next'
import { isProductionEnvironment } from '@/lib/is-production-environment'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://sake-catalog-japan.sake-select.workers.dev'

// 本番以外(Cloudflareのpreview、Vercelのpreview、ローカル)はクロールさせず、
// 本番と同じ内容が別URLで重複登録されるのを防ぐ
export default function robots(): MetadataRoute.Robots {
  if (!isProductionEnvironment()) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    }
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
