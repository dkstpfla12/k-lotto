import type { ReactNode } from 'react'

export interface HeatCell {
  n: number
  tone: string // CSS 클래스: t1~t5(적게↔많이), g1~g4(공백)
  text: string // 칸 안 두 번째 줄
  short?: string // 좁은 화면용. 빈 문자열이면 번호만 보인다
  aria: string
  tip: ReactNode
}

/** 1~45 격자. 마우스를 올리거나 포커스(모바일은 누르기)하면 상세 툴팁이 뜬다 */
export default function HeatGrid({ cells, label }: { cells: HeatCell[]; label: string }) {
  return (
    <div className="heat" role="group" aria-label={label}>
      {cells.map((c, i) => (
        <button key={c.n} type="button" className={`heat-cell ${c.tone} ${i % 9 < 2 ? 'at-left' : i % 9 > 6 ? 'at-right' : ''}`} aria-label={c.aria}>
          <b>{c.n}</b>
          <span className="wide-only">{c.text}</span>
          {c.short && <span className="narrow-only">{c.short}</span>}
          <span className="tip" aria-hidden="true">
            {c.tip}
          </span>
        </button>
      ))}
    </div>
  )
}
