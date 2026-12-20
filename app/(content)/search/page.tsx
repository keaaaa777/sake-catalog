import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { isProductionEnvironment } from '@/lib/is-production-environment'
import SearchClient from './SearchClient'
import BreadcrumbJsonLd from '@/components/BreadcrumbJsonLd'

export const revalidate = 86400

export const metadata: Metadata = {
  title: '銘柄から探す|日本酒を名前・蔵元から検索|雫 SAKE SELECT',
  description: '格付けや醸造元の名前から、日本酒の銘柄を直接検索できます。',
  alternates: { canonical: '/search' },
}

export default function SearchIndexPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <BreadcrumbJsonLd items={[{ name: 'トップ', path: '/' }, { name: '銘柄から探す' }]} />
      <nav className="content-breadcrumb">
        <Link href="/">トップ</Link>
        <span>/</span>
        <span style={{ color: 'var(--paper-white)' }}>銘柄から探す</span>
      </nav>

      <header className="mb-8">
        <p className="content-eyebrow mb-2">FAMOUS BRANDS</p>
        <h1 className="content-title text-3xl md:text-4xl">銘柄から探す</h1>
        <p className="mt-4 max-w-xl text-base" style={{ color: 'var(--mist)' }}>
          格付け、醸造元の名前から日本酒を直接探せます。
        </p>
      </header>

      <Suspense fallback={<section className="content-card text-center text-sm text-washi/50">検索画面を読み込んでいます...</section>}>
        <SearchClient production={isProductionEnvironment()} />
      </Suspense>

      <div className="mt-12">
        <Link href="/" className="content-back-link">← トップへ戻る</Link>
      </div>
    </div>
  )
}
