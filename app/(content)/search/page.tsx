import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { isProductionEnvironment } from '@/lib/is-production-environment'
import SearchClient from './SearchClient'
import { getAllSakes } from '@/lib/data'
import BreadcrumbJsonLd from '@/components/BreadcrumbJsonLd'

export const revalidate = 86400

export const metadata: Metadata = {
  title: '日本酒の銘柄検索・一覧｜名前・酒蔵・産地から探す｜雫 SAKE SELECT',
  description: '全国の日本酒を銘柄名、酒蔵、都道府県、甘口・辛口、特定名称、料理との相性などで絞り込める日本酒銘柄検索。気になる銘柄の特徴や飲み方を比較できます。',
  alternates: { canonical: '/search' },
}

export default function SearchIndexPage() {
  const count = getAllSakes().length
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
        <h1 className="content-title text-3xl md:text-4xl">日本酒の銘柄検索・一覧</h1>
        <p className="mt-4 max-w-xl text-base" style={{ color: 'var(--mist)' }}>
          掲載{count}銘柄から、日本酒を銘柄名・酒蔵・都道府県・甘口辛口・特定名称などで検索できます。名前がわからなくても、味わいや料理に合わせて絞り込めます。
        </p>
      </header>

      <Suspense fallback={<section className="content-card text-center text-sm text-washi/50">検索画面を読み込んでいます...</section>}>
        <SearchClient production={isProductionEnvironment()} />
      </Suspense>

      <section className="content-card mt-8" aria-labelledby="search-by-theme">
        <div className="panel-header">
          <h2 id="search-by-theme" className="panel-header__title">名前がわからないときの探し方</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link href="/area" className="content-mini-card">都道府県・産地から探す</Link>
          <Link href="/classification" className="content-mini-card">純米酒・吟醸酒など特定名称から探す</Link>
          <Link href="/type" className="content-mini-card">香り・味わいから探す</Link>
          <Link href="/pairing/sashimi" className="content-mini-card">刺身・寿司に合う日本酒を探す</Link>
          <Link href="/scene/beginner" className="content-mini-card">初心者向けの日本酒を探す</Link>
          <Link href="/diagnosis" className="content-mini-card">好みがわかる日本酒診断</Link>
        </div>
        <p className="mt-4 text-sm leading-relaxed" style={{ color: 'var(--mist)' }}>
          ラベルに書かれた用語がわからないときは、<Link href="/guide/how-to-read-sake-label" className="underline">日本酒ラベルの見方</Link>も参考にしてください。
        </p>
      </section>

      <div className="mt-12">
        <Link href="/" className="content-back-link">← トップへ戻る</Link>
      </div>
    </div>
  )
}
