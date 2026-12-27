import type { ReactNode } from 'react'

/** 모든 차트가 같이 쓰는 툴팁 상자 (바탕 --ink, 글자 --surface) */
export default function ChartTip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="chart-tip">
      <b>{title}</b>
      {children}
    </div>
  )
}
