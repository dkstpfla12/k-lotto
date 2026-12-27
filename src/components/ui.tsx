import { useEffect, type ReactNode } from 'react'

// ── 번호 공 (동행복권 공식 색, 글자는 항상 #191f28) ─────
const BALL: [number, string][] = [
  [10, '#fbc400'],
  [20, '#69c8f2'],
  [30, '#ff7272'],
  [40, '#aaaaaa'],
  [45, '#b0d840'],
]
export function ballColor(n: number): string {
  return BALL.find(([hi]) => n <= hi)?.[1] ?? '#aaaaaa'
}
export type BallSize = 60 | 56 | 46 | 40 | 32 | 30

/** hit === false → 일치하지 않은 번호(빈 공) */
export function Ball({ n, size = 32, hit }: { n: number; size?: BallSize; hit?: boolean }) {
  return (
    <span className={`ball b${size} ${hit === false ? 'miss' : ''}`} style={hit === false ? undefined : { background: ballColor(n) }}>
      {n}
    </span>
  )
}

export function Balls({ nums, bonus, size = 32, matched, className = '' }: { nums: number[]; bonus?: number; size?: BallSize; matched?: Set<number>; className?: string }) {
  return (
    <span className={`balls ${size >= 56 ? 'hero' : ''} ${className}`}>
      {nums.map((n) => (
        <Ball key={n} n={n} size={size} hit={matched ? matched.has(n) : undefined} />
      ))}
      {bonus !== undefined && (
        <>
          <span className="plus" aria-hidden="true">
            +
          </span>
          <span className="sr-only">보너스</span>
          <Ball n={bonus} size={size} hit={matched ? matched.has(bonus) : undefined} />
        </>
      )}
    </span>
  )
}

// ── 세그먼트 버튼 ───────────────────────────────────────
export function Segment<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className = '',
}: {
  label: string
  options: { value: T; label: string; disabled?: boolean }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={`seg ${className}`}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} disabled={o.disabled} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ── 페이지네이션 ────────────────────────────────────────
export function Pager({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  if (total <= 1) return null
  const start = Math.max(1, Math.min(page - 1, total - 2))
  const items = [1, start, start + 1, start + 2, total].filter((p, i, a) => p >= 1 && p <= total && a.indexOf(p) === i).sort((a, b) => a - b)
  return (
    <nav aria-label="페이지 이동" className="pager">
      <button type="button" aria-label="이전 페이지" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹
      </button>
      {items.map((it, i) => (
        <span key={it}>
          {i > 0 && it - items[i - 1] > 1 && (
            <span className="dots" aria-hidden="true">
              …
            </span>
          )}
          <button type="button" aria-current={it === page ? 'page' : undefined} aria-label={`${it}페이지`} onClick={() => onChange(it)}>
            {it}
          </button>
        </span>
      ))}
      <button type="button" aria-label="다음 페이지" disabled={page >= total} onClick={() => onChange(page + 1)}>
        ›
      </button>
    </nav>
  )
}

// ── 카드 · 제목 · 안내 ──────────────────────────────────
export function Card({ id, title, desc, side, children, className = '' }: { id: string; title: string; desc?: ReactNode; side?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`} aria-labelledby={id}>
      <div className="card-head">
        <div>
          <h2 id={id} className="h2">
            {title}
          </h2>
          {desc !== undefined && <p className="desc">{desc}</p>}
        </div>
        {side}
      </div>
      {children}
    </section>
  )
}

/** 화면 제목 + 안내 (WEB_SPEC 9.5): 첫 문장은 굵게, 다음 문장은 줄을 바꿔 보통 굵기 */
export function PageHeader({ title, lead, children, side }: { title: string; lead: string; children?: ReactNode; side?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="h1">{title}</h1>
        <div role="note" aria-label="안내" className="info-note">
          <span aria-hidden="true" className="info-icon">
            !
          </span>
          <p>
            <b>{lead}</b>
            {children}
          </p>
        </div>
      </div>
      {side}
    </div>
  )
}

/** 최근 값의 흐름만 보여 주는 작은 선 그래프 */
export function Sparkline({ values }: { values: number[] }) {
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const pts = values.map((v, i) => `${((i * 240) / Math.max(1, values.length - 1)).toFixed(1)},${(40 - ((v - min) / range) * 32).toFixed(1)}`).join(' ')
  return (
    <svg className="spark" viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,44 ${pts} 240,44`} fill="var(--fill)" />
      <polyline points={pts} fill="none" stroke="var(--ink-4)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Kpi({ label, value, delta, tone, note, spark }: { label: string; value: ReactNode; delta?: string; tone?: 'up' | 'down'; note?: ReactNode; spark?: number[] }) {
  return (
    <section className="card kpi">
      <h2 className="kpi-label">{label}</h2>
      <p className="kpi-value">
        <b>{value}</b>
        {delta && <span className={tone ?? ''}>{delta}</span>}
      </p>
      {spark && <Sparkline values={spark} />}
      {note !== undefined && <p className="kpi-note">{note}</p>}
    </section>
  )
}

/** 가로 막대. mark는 기대값·평균 위치(0~1) */
export function Bar({ value, mark, tone = '' }: { value: number; mark?: number; tone?: string }) {
  const pct = (v: number) => `${(Math.max(0, Math.min(1, v)) * 100).toFixed(1)}%`
  return (
    <span className={`bar ${tone}`} aria-hidden="true">
      <span className="bar-fill" style={{ width: pct(value) }} />
      {mark !== undefined && <span className="bar-mark" style={{ left: pct(mark) }} />}
    </span>
  )
}

export function Delta({ value, digits = 0, unit = '' }: { value: number; digits?: number; unit?: string }) {
  if (value === 0) return <span className="delta">변동 없음</span>
  return (
    <span className={`delta ${value > 0 ? 'up' : 'down'}`}>
      {deltaText(value, digits, unit)}
    </span>
  )
}
export const deltaText = (v: number, digits = 0, unit = '') => (Number(v.toFixed(digits)) === 0 ? '변동 없음' : `${v > 0 ? '▲' : '▼'}${Math.abs(v).toFixed(digits)}${unit}`)
export const deltaTone = (v: number): 'up' | 'down' | undefined => (v > 0 ? 'up' : v < 0 ? 'down' : undefined)

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · K 로또 통계` : 'K 로또 통계'
  }, [title])
}
