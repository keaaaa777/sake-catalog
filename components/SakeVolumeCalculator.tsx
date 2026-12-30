'use client'

import { useState, type FormEvent } from 'react'
import { convertSakeVolume, type SakeVolumeUnit } from '@/lib/sakeVolume'

const format = (n: number, digits = 2) => new Intl.NumberFormat('ja-JP', { maximumFractionDigits: digits }).format(n)

export default function SakeVolumeCalculator() {
  const [amount, setAmount] = useState('720')
  const [unit, setUnit] = useState<SakeVolumeUnit>('ml')
  const [price, setPrice] = useState('')
  const [result, setResult] = useState<ReturnType<typeof convertSakeVolume>>(convertSakeVolume(720, 'ml'))
  const inputClass = 'w-full rounded-lg border border-gold/25 bg-[#030914]/80 px-3 py-2.5 text-sm text-washi focus:border-gold focus:outline-none'

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResult(convertSakeVolume(amount.trim() ? Number(amount) : NaN, unit, price.trim() ? Number(price) : undefined))
  }

  return (
    <section className="content-card mb-8" aria-labelledby="volume-tool-heading">
      <div className="panel-header">
        <h2 id="volume-tool-heading" className="panel-header__title">日本酒の容量換算・単価計算ツール</h2>
        <span className="panel-header__sub">CALCULATOR</span>
      </div>
      <p className="mb-4 text-sm leading-relaxed" style={{ color: 'var(--mist)' }}>容量を入力すると、ml・合・升に換算します。金額を入力すると、容量が違う瓶同士の単価も比較できます。</p>
      <form onSubmit={calculate} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">容量
          <input type="number" min="0.000001" max="1000000" step="any" value={amount} onChange={e => setAmount(e.target.value)} required className={inputClass} />
        </label>
        <label className="text-sm">容量の単位
          <select value={unit} onChange={e => setUnit(e.target.value as SakeVolumeUnit)} className={inputClass}>
            <option value="ml">ml（ミリリットル）</option><option value="go">合</option><option value="sho">升</option>
          </select>
        </label>
        <label className="text-sm sm:col-span-2">金額（円・任意）
          <input type="number" min="0" max="100000000" step="any" value={price} onChange={e => setPrice(e.target.value)} placeholder="例：1800" className={inputClass} />
        </label>
        <button type="submit" className="content-mall-btn sm:col-span-2">計算する</button>
      </form>
      <div aria-live="polite" className="mt-5">
        {result ? (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[['ミリリットル', `${format(result.ml, 6)} ml`], ['合', `${format(result.go, 6)} 合`], ['升', `${format(result.sho, 6)} 升`],
              ...(result.pricePerGo !== null && result.pricePer100ml !== null
                ? [['1合あたり', `${format(result.pricePerGo)} 円`], ['100mlあたり', `${format(result.pricePer100ml)} 円`]] : [])
            ].map(([label, value]) => (
              <div className="content-stat-tile" key={label}><dt className="content-stat-tile__label">{label}</dt><dd className="content-stat-tile__value text-lg">{value}</dd></div>
            ))}
          </dl>
        ) : <p role="alert" className="text-sm">容量・金額を確認してください（容量は0より大きい、100万ml以下）。</p>}
      </div>
      <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--mist)' }}>1合＝180ml、1升＝1,800mlとして計算。金額は入力値を換算した目安です。送料等は含めるかどうかを揃えて比較してください。飲酒量を推奨するものではありません。</p>
    </section>
  )
}
