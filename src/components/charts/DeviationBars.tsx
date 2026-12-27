import { Bar, BarChart, Cell, LabelList, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtSigned, type FreqRow } from '../../data/calc'
import ChartTip from './ChartTip'

/** 기대값 대비 차이 막대 45개 + 우연 범위 띠. 최다·최소 번호에만 값을 적는다 */
export default function DeviationBars({ rows, chance }: { rows: FreqRow[]; chance: number }) {
  const top = rows.reduce((a, b) => (b.deviation > a.deviation ? b : a))
  const low = rows.reduce((a, b) => (b.deviation < a.deviation ? b : a))
  const lim = Math.max(chance, top.deviation, -low.deviation) * 1.25
  const isEdge = (n: number) => n === top.number || n === low.number
  const Tick = (props: unknown) => {
    const { x = 0, y = 0, payload } = props as { x?: number; y?: number; payload?: { value: number } }
    const n = payload?.value ?? 0
    return (
      <text x={x} y={y + 10} textAnchor="middle" fontSize={12} fontWeight={isEdge(n) ? 700 : 400} fill={isEdge(n) ? 'var(--ink)' : 'var(--ink-4)'}>
        {n}
      </text>
    )
  }
  const EdgeLabel = (props: unknown) => {
    const { x = 0, y = 0, width = 0, height = 0, index = 0 } = props as { x?: number; y?: number; width?: number; height?: number; index?: number }
    const r = rows[index]
    if (!r || !isEdge(r.number)) return null
    const up = r.deviation >= 0
    // 음수 막대는 height가 음수로 올 수 있어 위·아래 끝을 직접 구한다
    const edge = up ? Math.min(y, y + height) - 8 : Math.max(y, y + height) + 16
    return (
      <text className="halo" x={x + width / 2} y={edge} textAnchor="middle" fontSize={12} fontWeight={700} fill={up ? 'var(--up)' : 'var(--down)'}>
        {fmtSigned(r.deviation)}
      </text>
    )
  }
  return (
    <div className="chart-scroll" tabIndex={0} role="group" aria-label="번호별 차이 차트. 좁은 화면에서는 좌우로 움직여 볼 수 있습니다">
      <div className="chart dev" role="img" aria-label={`번호별 출현 횟수와 기대값의 차이. 최다 ${top.number}번 ${fmtSigned(top.deviation)}회, 최소 ${low.number}번 ${fmtSigned(low.deviation)}회`}>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="17%" accessibilityLayer={false}>
            <ReferenceArea y1={-chance} y2={chance} fill="var(--band-2)" fillOpacity={1} />
            <XAxis dataKey="number" interval={0} tick={Tick} axisLine={false} tickLine={false} height={24} />
            <YAxis domain={[-lim, lim]} ticks={[-chance, 0, chance]} tick={{ fontSize: 12, fill: 'var(--ink-4)' }} axisLine={false} tickLine={false} width={34} tickFormatter={(v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0')} />
            <ReferenceLine y={0} stroke="var(--axis)" />
            <Tooltip
              cursor={{ fill: 'var(--fill)' }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const r = payload?.[0]?.payload as FreqRow | undefined
                if (!active || !r) return null
                return (
                  <ChartTip title={`${r.number}번 · ${r.count}회`}>
                    기대 대비 {fmtSigned(r.deviation)}회
                    <br />
                    최근 20회 {r.recent20}회
                  </ChartTip>
                )
              }}
            />
            <Bar dataKey="deviation" isAnimationActive={false} radius={3}>
              {rows.map((r) => (
                <Cell key={r.number} fill={r.deviation >= 0 ? 'var(--bar-up)' : 'var(--bar-down)'} />
              ))}
              <LabelList dataKey="deviation" content={EdgeLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
