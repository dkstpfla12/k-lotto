import { Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BAND1, BAND2, sumBand, SUM_MEAN } from '../../data/calc'
import type { DrawStats } from '../../data/types'
import ChartTip from './ChartTip'

const TICK = { fontSize: 12, fill: 'var(--ink-4)' }
const BAND_TEXT = { in: '정상 범위 안', wide: '넓은 범위 안', out: '범위 밖' }

interface MarkProps {
  cx?: number
  cy?: number
  text: string
  color: string
  r: number
  below?: boolean
  anchor: 'start' | 'middle' | 'end'
}
function Mark({ cx = 0, cy = 0, text, color, r, below, anchor }: MarkProps) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={color} stroke="var(--surface)" strokeWidth={2} />
      <text className="halo" x={cx} y={below ? cy + 22 : cy - 12} textAnchor={anchor} fontSize={12} fontWeight={700} fill={color}>
        {text}
      </text>
    </g>
  )
}

/** 회차별 합계 추이: 정상·넓은 범위 띠, 평균 점선, 기간 내 최고·최저와 최신 회차 주석 */
export default function SumTrend({ stats, label }: { stats: DrawStats[]; label: string }) {
  const n = stats.length
  const first = stats[0]
  const last = stats[n - 1]
  const hi = stats.reduce((a, b) => (b.sum > a.sum ? b : a))
  const lo = stats.reduce((a, b) => (b.sum < a.sum ? b : a))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => stats[Math.round(f * (n - 1))].draw_no)
  const yMin = Math.min(60, Math.floor(lo.sum / 20) * 20 - 20)
  const yMax = Math.max(240, Math.ceil(hi.sum / 20) * 20 + 20)
  const anchor = (s: DrawStats) => {
    const f = (s.draw_no - first.draw_no) / Math.max(1, last.draw_no - first.draw_no)
    return f < 0.08 ? 'start' : f > 0.92 ? 'end' : 'middle'
  }
  const mark = (s: DrawStats, color: string, r: number, below: boolean) => (
    <ReferenceDot
      x={s.draw_no}
      y={s.sum}
      shape={(p: { cx?: number; cy?: number }) => <Mark cx={p.cx} cy={p.cy} text={`${s.sum} · ${s.draw_no}회`} color={color} r={r} below={below} anchor={anchor(s)} />}
    />
  )
  return (
    <div className="chart" role="img" aria-label={`${label}. 최고 ${hi.sum}(${hi.draw_no}회), 최저 ${lo.sum}(${lo.draw_no}회), 최신 ${last.sum}(${last.draw_no}회)`}>
      <ResponsiveContainer width="100%" height={340}>
        <LineChart data={stats} margin={{ top: 12, right: 14, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <ReferenceArea y1={BAND2.lo} y2={BAND2.hi} fill="var(--band-2)" fillOpacity={1} />
          <ReferenceArea y1={BAND1.lo} y2={BAND1.hi} fill="var(--band-1)" fillOpacity={1} />
          <ReferenceLine y={SUM_MEAN} stroke="var(--axis)" strokeDasharray="4 4" />
          <XAxis dataKey="draw_no" type="number" domain={[first.draw_no, last.draw_no]} ticks={[...new Set(ticks)]} tickFormatter={(v: number) => `${v}회`} tick={TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" height={28} padding={{ left: 12, right: 12 }} />
          <YAxis domain={[yMin, yMax]} ticks={[80, 120, 160, 200]} tick={TICK} axisLine={false} tickLine={false} width={36} />
          <Tooltip
            cursor={{ stroke: 'var(--axis)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const s = payload?.[0]?.payload as DrawStats | undefined
              if (!active || !s) return null
              const prev = stats.find((x) => x.draw_no === s.draw_no - 1)
              const d = prev ? s.sum - prev.sum : 0
              return (
                <ChartTip title={`${s.draw_no}회 · ${s.sum}`}>
                  {prev && (
                    <>
                      {d === 0 ? '직전과 같음' : `직전보다 ${Math.abs(d)} ${d > 0 ? '높음' : '낮음'}`}
                      <br />
                    </>
                  )}
                  {BAND_TEXT[sumBand(s.sum)]}
                </ChartTip>
              )
            }}
          />
          <Line type="linear" dataKey="sum" stroke="var(--ink)" strokeWidth={n > 200 ? 1 : 2} dot={n > 60 ? false : { r: 2.5, fill: 'var(--ink)', strokeWidth: 0 }} activeDot={{ r: 4, fill: 'var(--ink)' }} isAnimationActive={false} />
          {hi !== last && mark(hi, 'var(--up)', 5, false)}
          {lo !== last && mark(lo, 'var(--down)', 5, true)}
          {mark(last, last === hi ? 'var(--up)' : last === lo ? 'var(--down)' : 'var(--ink)', 6, last.sum < SUM_MEAN)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
