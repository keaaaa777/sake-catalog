import type { Metadata } from 'next'
import HomeClient from '@/components/HomeClient'
import HomeSakeIndex from '@/components/HomeSakeIndex'

export const metadata: Metadata = {
  title: '日本酒の銘柄検索・一覧・好み診断｜雫 SAKE SELECT',
  description: '全国の日本酒を銘柄名・酒蔵・都道府県・甘口辛口・料理との相性から探せるカタログ。日本酒の基礎知識や、1分で好みのタイプがわかる診断も。',
}

export default function Home() {
  return (
    <HomeClient>
      <HomeSakeIndex />
    </HomeClient>
  )
}
