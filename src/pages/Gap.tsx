import { useData } from '../data/DataContext'
import { sortByGap } from '../data/calc'
import { Ball, Bar, Card, Kpi, PageHeader, usePageTitle } from '../components/ui'
import HeatGrid from '../components/HeatGrid'

const tone = (r: number) => (r >= 3 ? 'g4' : r >= 2 ? 'g3' : r >= 1 ? 'g2' : 'g1')

export default function Gap() {
  usePageTitle('미출현 분석')
  const { draws, status } = useData()
  const latest = draws[draws.length - 1]
  const sorted = sortByGap(status)
  const longest = sorted[0]
  const rested = status.filter((s) => s.gap_now >= 10).map((s) => s.number)

  return (
    <>
      <PageHeader title="미출현 분석" lead="마지막으로 나온 뒤 몇 회째 쉬고 있는지 봅니다.">
        <br />
        오래 쉰 번호라고 다음 회차에 나올 확률이 높아지지는 않습니다.
      </PageHeader>

      <div className="kpis">
        <Kpi label="가장 오래 쉰 번호" value={`${longest.number}번 · ${longest.gap_now}회째`} note={`역대 최장 ${longest.max_gap}회`} />
        <Kpi label="10회 이상 쉰 번호" value={`${rested.length}개`} note={rested.join(' · ') || '해당 번호가 없습니다'} />
        <Kpi label="이론 평균 공백" value="7.5회" note="45개 중 6개씩 뽑을 때" />
        <Kpi label="이번 회차에 나온 번호" value="6개" note={latest.nums.join(' · ')} />
      </div>

      <div className="g75 top">
        <Card
          id="grid-title"
          title="번호별 현재 공백"
          desc="진할수록 평균 공백(약 7.5회)보다 오래 쉬고 있습니다."
          side={
            <div className="scale-key labels">
              {['평균 이하', '1~2배', '2~3배', '3배 이상'].map((t, i) => (
                <span key={t}>
                  <i className={`g${i + 1}`} aria-hidden="true" />
                  {t}
                </span>
              ))}
            </div>
          }
        >
          <HeatGrid
            label="번호별 현재 공백"
            cells={status.map((s) => ({
              n: s.number,
              tone: tone(s.gap_now / s.avg_gap),
              text: s.gap_now === 0 ? '이번 회차' : `${s.gap_now}회째`,
              short: s.gap_now === 0 ? '0' : String(s.gap_now),
              aria: `${s.number}번, ${s.gap_now === 0 ? '이번 회차에 나옴' : `${s.gap_now}회째 미출현`}, 평균 ${s.avg_gap.toFixed(1)}회`,
              tip: (
                <>
                  <b>
                    {s.number}번 · {s.gap_now === 0 ? '이번 회차' : `${s.gap_now}회째`}
                  </b>
                  마지막 출현 {s.last_seen_draw}회
                  <br />
                  평균 {s.avg_gap.toFixed(1)}회 · 최장 {s.max_gap}회
                </>
              ),
            }))}
          />
        </Card>
        <Card id="rank-title" title="오래 쉰 번호 TOP 10" desc="막대 끝은 그 번호의 역대 최장 공백입니다.">
          <ol className="ranks longest">
            {sorted.slice(0, 10).map((r) => (
              <li key={r.number}>
                <Ball n={r.number} />
                <div>
                  <p>
                    <b>{r.gap_now}회째</b>
                    <small>
                      평균 {r.avg_gap.toFixed(1)}회 · 최장 {r.max_gap}회
                    </small>
                  </p>
                  <Bar value={r.gap_now / Math.max(1, r.max_gap)} mark={r.avg_gap / Math.max(1, r.max_gap)} tone="gray mark-ink" />
                </div>
              </li>
            ))}
          </ol>
          <p className="desc">세로 눈금은 평균 공백 위치입니다.</p>
        </Card>
      </div>
    </>
  )
}
