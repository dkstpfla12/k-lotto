import { Bar, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import type { HistBin } from '../../data/calc'
import ChartTip from './ChartTip'

/** 합계 분포: 10 단위 실제 회차 수(막대) + 이론 정규분포(선). 정상 범위 구간은 잉크색 */
export default function SumHist({ bins, label }: { bins: HistBin[]; label: string }) {
  return (
    <div className="chart" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={bins} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="10%" accessibilityLayer={false}>
          <XAxis dataKey="lo" ticks={[60, 100, 140, 180, 220]} tick={{ fontSize: 12, fill: 'var(--ink-4)' }} axisLine={{ stroke: 'var(--line)' }} tickLine={false} interval={0} />
          <Tooltip
            cursor={{ fill: 'var(--fill)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const b = payload?.[0]?.payload as HistBin | undefined
              if (!active || !b) return null
              return (
                <ChartTip title={`합계 ${b.lo}~${b.hi}`}>
                  실제 {b.count}회
                  <br />
                  이론 {b.theory.toFixed(1)}회
                </ChartTip>
              )
            }}
          />
          <Bar dataKey="count" radius={3} isAnimationActive={false}>
            {bins.map((b) => (
              <Cell key={b.lo} fill={b.lo >= 110 && b.lo < 170 ? 'var(--ink)' : 'var(--bar-soft)'} />
            ))}
          </Bar>
          <Line type="monotone" dataKey="theory" stroke="var(--up)" strokeWidth={1.5} dot={false} activeDot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
