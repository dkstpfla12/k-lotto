import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../data/DataContext'
import { expectedCount, fmtDate, fmtEok, fmtInt, fmtSigned, gapHistory, latestSummary, mostCommon, oddDist, sortByGap, sortByRecent20, SUM_MEAN } from '../data/calc'
import { fixedRange, recentRange } from '../data/sumrange'
import { Ball, Balls, Bar, Card, Delta, deltaText, deltaTone, Kpi, usePageTitle } from '../components/ui'
import HeatGrid from '../components/HeatGrid'

const heatTone = (d: number) => (d <= -15 ? 't1' : d <= -5 ? 't2' : d < 5 ? 't3' : d < 15 ? 't4' : 't5')

/** 최근 30회 합계 흐름: 기준 범위 띠 + 평균 점선 + 최신 회차 점 */
function Flow({ sums, lo, hi, mean }: { sums: number[]; lo: number; hi: number; mean: number }) {
  const W = 440
  const H = 126
  const min = Math.min(lo, ...sums) - 10
  const max = Math.max(hi, ...sums) + 10
  const y = (v: number) => H - ((v - min) / (max - min)) * H
  const x = (i: number) => 5 + (i * (W - 14)) / Math.max(1, sums.length - 1)
  const last = sums.length - 1
  return (
    <svg className="flow" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`최근 ${sums.length}회 번호 합계 추이. 기준 범위 ${lo}에서 ${hi}`}>
      <rect x="0" y={y(hi)} width={W} height={y(lo) - y(hi)} fill="var(--band-1)" />
      <line x1="0" x2={W} y1={y(mean)} y2={y(mean)} stroke="var(--axis)" strokeDasharray="3 4" />
      <polyline points={sums.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(last)} cy={y(sums[last])} r="5" fill="var(--down)" stroke="var(--surface)" strokeWidth="2" />
    </svg>
  )
}

export default function Home() {
  usePageTitle()
  const { draws, stats, status } = useData()
  const N = draws.length
  const L = latestSummary(draws, stats, status)
  const { latest, prev } = L
  const last12 = draws.slice(-12)
  const sums = draws.slice(-30).map((d) => d.sum)
  const recent = recentRange(draws.map((d) => d.sum), 'normal')
  const range = recent ?? { ...fixedRange('normal'), mean: SUM_MEAN }
  const oddMode = mostCommon(oddDist(stats)).k
  const hot = sortByRecent20(status).slice(0, 5)
  const exp20 = expectedCount(20)
  const hotMax = Math.max(1, hot[0].recent20_count)
  const gaps = sortByGap(status).slice(0, 5)
  const exp = expectedCount(N)
  const gapLine = useMemo(() => gapHistory(draws, L.gap.number, 12), [draws, L.gap.number])
  const prizeDiff = prev && prev.first_prize_each > 0 && latest.first_prize_each > 0 ? (latest.first_prize_each / prev.first_prize_each - 1) * 100 : null
  const winnerDiff = prev ? latest.first_winners - prev.first_winners : 0
  const at = latest.collected_at
  const collected = at ? `${fmtDate(at.slice(0, 10), 'mmddDay')} ${at.slice(11, 16)} 수집` : null

  return (
    <>
      <div className="page-head home">
        <div>
          <h1 className="h1">이번 주 로또 통계</h1>
          <p className="lead-text wide-only">매주 추첨 결과를 모아 숫자로 보여 드립니다. 예측이 아닌 기록입니다.</p>
        </div>
        <p className="desc">
          {latest.draw_no}회까지 반영{collected && ` · ${collected}`}
        </p>
      </div>

      <div className="g75">
        <Card
          id="latest-title"
          title={`${latest.draw_no}회 당첨번호`}
          desc={fmtDate(latest.draw_date, 'withDay')}
          className="inline-desc"
          side={
            <Link to={`/draw?no=${latest.draw_no}`} className="more">
              회차 상세 ›
            </Link>
          }
        >
          <div className="hero-row">
            <Balls nums={latest.nums} bonus={latest.bonus} size={56} />
            <span className="desc wide-only" aria-hidden="true">
              보너스
            </span>
          </div>
          <dl className="facts4">
            <div>
              <dt>번호 합계</dt>
              <dd>
                <b>{latest.sum}</b> {prev && <Delta value={L.sumDiff} />}
              </dd>
              <dd className="sub">
                {prev && `직전 ${prev.sum} · `}평균 {SUM_MEAN}
              </dd>
            </div>
            <div>
              <dt>1등 당첨금</dt>
              <dd>
                <b>{latest.first_winners > 0 ? fmtEok(latest.first_prize_each) : '이월'}</b>
              </dd>
              <dd className="sub">{latest.first_winners > 0 ? `${latest.first_winners}명 · 1인 기준` : '1등 당첨자 없음'}</dd>
            </div>
            <div>
              <dt>홀 : 짝</dt>
              <dd>
                <b>
                  {L.stats.odd_cnt} : {L.stats.even_cnt}
                </b>
              </dd>
              <dd className="sub">
                가장 흔한 조합은 {oddMode} : {6 - oddMode}
              </dd>
            </div>
            <div>
              <dt>연속번호</dt>
              <dd>
                <b>{L.consecutive.length ? `${L.consecutive.length}쌍` : '없음'}</b>
              </dd>
              <dd className="sub">{L.consecutive.map((p) => p.join(' · ')).join(', ') || '붙은 번호가 없습니다'}</dd>
            </div>
          </dl>
        </Card>

        <Card
          id="flow-title"
          title="합계 흐름"
          side={
            <Link to="/sum" className="more">
              자세히 ›
            </Link>
          }
        >
          <p className="flow-head">
            <b>{latest.sum}</b>
            <span className="sub">
              최근 {sums.length}회 평균 {range.mean.toFixed(1)}
            </span>
          </p>
          <Flow sums={sums} lo={range.lo} hi={range.hi} mean={range.mean} />
          <div className="legend between">
            <span>
              <i className="sw band1" />
              {recent ? '최근 30회' : '전체 평균'} 기준 범위 {range.lo}~{range.hi}
            </span>
            <span>
              {draws[N - sums.length].draw_no} → {latest.draw_no}회
            </span>
          </div>
          <Link to="/pick" className="btn soft push">
            이 범위로 번호 만들기 ›
          </Link>
        </Card>
      </div>

      <div className="kpis">
        <Kpi label="총판매액" value={fmtEok(latest.total_sales, 0)} delta={L.salesChangePct === null ? undefined : deltaText(L.salesChangePct, 1, '%')} tone={deltaTone(L.salesChangePct ?? 0)} spark={last12.map((d) => d.total_sales)} note="최근 12회" />
        <Kpi label="1등 당첨금 (1인)" value={latest.first_winners > 0 ? fmtEok(latest.first_prize_each) : '—'} delta={prizeDiff === null ? undefined : deltaText(prizeDiff, 1, '%')} tone={deltaTone(prizeDiff ?? 0)} spark={last12.map((d) => d.first_prize_each)} note="최근 12회" />
        <Kpi label="1등 당첨자" value={`${latest.first_winners}명`} delta={prev ? deltaText(winnerDiff, 0, '명') : undefined} tone={deltaTone(winnerDiff)} spark={last12.map((d) => d.first_winners)} note="최근 12회" />
        <Kpi label="최장 미출현" value={`${L.gap.number}번`} delta={`${L.gap.gap_now}회째`} spark={gapLine} note={`평균 공백 ${L.gap.avg_gap.toFixed(1)}회 · 역대 최장 ${L.gap.max_gap}회`} />
      </div>

      <div className="g11">
        <Card
          id="hot-title"
          title="최근 20회 많이 나온 번호"
          desc={`번호마다 기대 출현 횟수는 ${exp20.toFixed(1)}회입니다.`}
          side={
            <Link to="/freq" className="more" aria-label="번호별 빈도 전체 보기">
              전체 ›
            </Link>
          }
        >
          <ol className="ranks hot">
            {hot.map((h) => (
              <li key={h.number}>
                <Ball n={h.number} />
                <Bar value={h.recent20_count / hotMax} mark={exp20 / hotMax} tone="on-ink" />
                <b>{h.recent20_count}회</b>
                <span className="up">{fmtSigned(h.recent20_count - exp20)}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card
          id="gap-title"
          title="오래 안 나온 번호"
          desc="막대는 역대 최장 공백 대비 현재 공백입니다."
          side={
            <Link to="/gap" className="more" aria-label="미출현 분석 전체 보기">
              전체 ›
            </Link>
          }
        >
          <ol className="ranks gaps">
            {gaps.map((g) => (
              <li key={g.number}>
                <Ball n={g.number} />
                <b>{g.gap_now}회째</b>
                <Bar value={g.gap_now / Math.max(1, g.max_gap)} tone="gray" />
                <span className="sub">평균의 {(g.gap_now / g.avg_gap).toFixed(1)}배</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="g75">
        <Card
          id="heat-title"
          title="번호별 누적 출현"
          desc={`${fmtInt(N)}회 동안의 출현 횟수입니다. 번호마다 기대값은 ${exp.toFixed(1)}회입니다.`}
          side={
            <div className="scale-key" aria-hidden="true">
              적게
              {['t1', 't2', 't3', 't4', 't5'].map((c) => (
                <i key={c} className={c} />
              ))}
              많이
            </div>
          }
        >
          <HeatGrid
            label="번호별 누적 출현 횟수"
            cells={status.map((s) => {
              const d = s.total_count - exp
              return {
                n: s.number,
                tone: heatTone(d),
                text: `${s.total_count}회`,
                aria: `${s.number}번 ${s.total_count}회, 기대 대비 ${fmtSigned(d)}회, 최근 20회 ${s.recent20_count}회`,
                tip: (
                  <>
                    <b>
                      {s.number}번 · {s.total_count}회
                    </b>
                    기대보다 {Math.abs(d).toFixed(1)}회 {d >= 0 ? '많음' : '적음'}
                    <br />
                    최근 20회 {s.recent20_count}회
                  </>
                ),
              }
            })}
          />
          <p className="desc narrow-only">번호를 누르면 횟수가 보입니다.</p>
        </Card>
        <Card
          id="recent-title"
          title="최근 회차"
          side={
            <Link to="/draw" className="more" aria-label="회차별 조회 전체 보기">
              전체 ›
            </Link>
          }
        >
          <DrawRows draws={draws.slice(-6).reverse()} />
        </Card>
      </div>
    </>
  )
}

/** 회차 · 공 6개 · 합계 한 줄 목록 (홈, 회차별 조회에서 사용). detail이면 연도와 1등 당첨 정보도 보인다 */
export function DrawRows({ draws, current, detail }: { draws: ReturnType<typeof useData>['draws']; current?: number; detail?: boolean }) {
  return (
    <ul className={detail ? 'draw-rows detail' : 'draw-rows'}>
      {draws.map((r) => (
        <li key={r.draw_no}>
          <Link to={`/draw?no=${r.draw_no}`} aria-current={r.draw_no === current ? 'true' : undefined}>
            <span className="no">
              <b>{r.draw_no}회</b>
              <small>{fmtDate(r.draw_date, detail ? 'full' : 'mmdd')}</small>
            </span>
            <Balls nums={r.nums} size={30} />
            {detail && (
              <span className="first wide-only">{r.first_winners > 0 ? `1등 ${r.first_winners}명 · ${fmtEok(r.first_prize_each)} 원` : '1등 당첨자 없음'}</span>
            )}
            <span className="sum">
              <span className={detail ? undefined : 'narrow-only'}>합계 </span>
              <b>{r.sum}</b>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
