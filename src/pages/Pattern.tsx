import { useData } from '../data/DataContext'
import { bandShares, carryDist, consecDist, consecGe1Ratio, consecutivePairs, fmtInt, fmtPct, hyper, lowDist, mostCommon, oddDist, type DistRow } from '../data/calc'
import { ballColor, Bar, Card, Kpi, PageHeader, usePageTitle } from '../components/ui'

function Dist({ id, title, desc, rows, prefix, current, drawNo }: { id: string; title: string; desc: string; rows: DistRow[]; prefix: string; current: number | null; drawNo: number }) {
  const max = Math.max(...rows.map((r) => Math.max(r.actual, r.theory ?? 0))) * 1.05
  return (
    <Card id={id} title={title} desc={desc}>
      <ul className="dist">
        {rows.map((r) => (
          <li key={r.k} className={r.k === current ? 'now' : ''}>
            <span>
              {prefix} {r.k}
              {r.k === current && <span className="sr-only"> (이번 회차)</span>}
            </span>
            <span className="pair" aria-hidden="true">
              <i style={{ width: `${(r.actual / max) * 100}%` }} />
              <i style={{ width: `${((r.theory ?? 0) / max) * 100}%` }} />
            </span>
            <span className="val">
              <b>{fmtPct(r.actual)}</b> / {fmtPct(r.theory ?? 0)}
            </span>
          </li>
        ))}
      </ul>
      <div className="legend line-top">
        <span>
          <i className="sw pill" />
          실제
        </span>
        <span>
          <i className="sw pill soft" />
          이론
        </span>
        <span className="end">굵은 글씨: {drawNo}회 결과</span>
      </div>
    </Card>
  )
}

export default function Pattern() {
  usePageTitle('패턴 분석')
  const { draws, stats, status } = useData()
  const N = stats.length
  const draw = draws[N - 1]
  const st = stats[N - 1]
  const odd = oddDist(stats)
  const oddMode = mostCommon(odd)
  const pairs = consecutivePairs(draw.nums)
  const cons = consecDist(stats)
  const ge1 = consecGe1Ratio(stats)
  const shares = bandShares(status, N)
  const carry0 = hyper(0, 6)

  return (
    <>
      <PageHeader title="패턴 분석" lead="홀짝, 높고 낮음, 연속번호가 어떻게 섞여 나왔는지 봅니다.">
        <br />
        실제 비율이 이론값과 거의 같다면, 추첨이 무작위답게 이뤄지고 있다는 뜻입니다.
      </PageHeader>

      <div className="kpis">
        <Kpi label="이번 회차 홀 : 짝" value={`${st.odd_cnt} : ${st.even_cnt}`} note={`가장 흔한 조합은 ${oddMode.k}\u00a0:\u00a0${6 - oddMode.k} (${fmtPct(oddMode.actual)})`} />
        <Kpi label="이번 회차 저 : 고" value={`${st.low_cnt} : ${st.high_cnt}`} note="저번호 1~22 · 고번호 23~45" />
        <Kpi label="이번 회차 연속번호" value={pairs.length ? `${pairs.length}쌍` : '없음'} note={pairs.map((p) => p.join(' · ')).join(', ') || '붙은 번호가 없습니다'} />
        <Kpi label="이번 회차 번호대" value={[st.band_01_10, st.band_11_20, st.band_21_30, st.band_31_40, st.band_41_45].join(' · ')} note="1~10 · 11~20 · 21~30 · 31~40 · 41~45" />
      </div>

      <div className="g11">
        <Dist id="odd-title" title="홀수 개수별 비율" desc={`6개 중 홀수가 몇 개였는지 셉니다. ${oddMode.k}개가 가장 흔합니다.`} rows={odd} prefix="홀" current={st.odd_cnt} drawNo={draw.draw_no} />
        <Dist id="low-title" title="저번호 개수별 비율" desc="6개 중 1~22 번호가 몇 개였는지 셉니다." rows={lowDist(stats)} prefix="저" current={st.low_cnt} drawNo={draw.draw_no} />
      </div>

      <div className="g11">
        <Card id="cons-title" title={`${ge1 > 0.5 ? '절반 이상' : '절반 가까이'}(${fmtPct(ge1)})는 연속번호가 섞여 나옵니다`} desc="9 · 10처럼 붙은 번호 쌍의 개수입니다.">
          <div className="stack-bar" aria-hidden="true">
            {cons.map((c) => (
              <span key={c.k} className={`c${c.k}`} style={{ width: `${c.actual * 100}%` }}>
                {c.actual >= 0.08 && (
                  <>
                    {c.k ? `${c.k}쌍` : '없음'}
                    {c.actual >= 0.15 && <span className="wide-only">&nbsp;{fmtPct(c.actual)}</span>}
                  </>
                )}
              </span>
            ))}
          </div>
          <dl className="cons-key">
            {cons.map((c) => (
              <div key={c.k}>
                <dt>
                  <i className={`c${c.k}`} aria-hidden="true" />
                  {c.k ? `${c.k}쌍` : '없음'}
                </dt>
                <dd>{fmtPct(c.actual)}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card id="band-title" title="번호대별 출현 비율" desc={`전체 출현 ${fmtInt(N * 6)}개를 번호대로 나눈 비율입니다.`}>
          <ul className="shares">
            {shares.map((b) => (
              <li key={b.lo}>
                <span>
                  <i style={{ background: ballColor(b.lo) }} aria-hidden="true" />
                  {b.lo}~{b.hi}
                </span>
                <Bar value={b.actual / 0.3} mark={b.theory / 0.3} tone="mark-red" />
                <span className="val">
                  <b>{fmtPct(b.actual)}</b> / 이론 {fmtPct(b.theory)}
                </span>
              </li>
            ))}
          </ul>
          <p className="desc">
            빨간 눈금은 이론 비율 위치입니다.
            <br />
            41~45는 번호가 5개라 비율이 절반입니다.
          </p>
        </Card>
      </div>

      <Dist
        id="carry-title"
        title="직전 회차 번호가 다시 나온 개수"
        desc={`6개 중 바로 앞 회차에도 나온 번호가 몇 개였는지 셉니다. 이론상 ${fmtPct(1 - carry0)}는 1개 이상 겹칩니다.`}
        rows={carryDist(stats)}
        prefix="겹침"
        current={st.carryover_cnt}
        drawNo={draw.draw_no}
      />
    </>
  )
}
