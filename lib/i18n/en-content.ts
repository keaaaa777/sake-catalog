import sakesEnData from '@/data/sakes-en.json'
import guidesEnData from '@/data/guides-en.json'

// Codexが生成する data/sakes-en.json / data/guides-en.json を読み込む。
// 翻訳がまだ無い銘柄・記事も多いため、該当キーが無い場合は呼び出し側で
// 英語ページを生成しないフォールバックにする。
// Cloudflare Workersでは実行時にファイルを読めないため、fsではなく
// ビルド時に取り込む静的importを使う。

export interface EnSakeContent {
  descriptionEn: string
}

export interface EnGuideArticle {
  slug: string
  title: string
  description: string
  bodyHtml: string
}

const sakesEn = sakesEnData as Record<string, EnSakeContent>
const guidesEn = guidesEnData as EnGuideArticle[]

export function getEnSakeContent(slug: string): EnSakeContent | undefined {
  return sakesEn[slug]
}

export function getAllEnSakeSlugs(): string[] {
  return Object.keys(sakesEn)
}

function loadGuides(): EnGuideArticle[] {
  return guidesEn
}

export function getAllEnGuideArticles(): EnGuideArticle[] {
  return loadGuides()
}

export function getEnGuideArticleBySlug(slug: string): EnGuideArticle | undefined {
  return loadGuides().find((a) => a.slug === slug)
}
