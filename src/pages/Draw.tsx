import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../data/DataContext'
import { consecutivePairs, fmtEok, fmtInt, numberRecords, prizeRows, weekday } from '../data/calc'
import { Ball, Balls, Card, Pager, usePageTitle } from '../components/ui'
import { DrawRows } from './Home'

const PAGE = 10

export default function Draw() {
  usePageTitle('회차별 조회')
  const { draws, stats } = useData()
  const N = draws.length
  const latest = draws[N - 1].draw_no
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const q = Number(params.get('no'))
  const no = Number.isInteger(q) && q >= 1 && q <= latest ? q : latest
  const invalid = params.get('no') !== null && no !== q
  const draw = draws[no - 1]
  const st = stats[no - 1]
  const [input, setInput] = useState(String(no))
  const [err, setErr] = useState('')
  const pageOf = (d: number) => Math.floor((latest - d) / PAGE) + 1
  const [page, setPage] = useState(pageOf(no))
  useEffect(() => {
    setInput(String(no))
    setErr('')
  }, [no])
  const go = (n: number) => navigate(`/draw?no=${n}`)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(input.trim())
    if (Number.isInteger(n) && n >= 1 && n <= latest) go(n)
    else setErr(`1부터 ${latest} 사이의 회차를 입력하세요.`)
  }

  const records = useMemo(() => numberRecords(draws, no), [draws, no])
  const pairs = consecutivePairs(draw.nums)
  const prev = no > 1 ? draws[no - 2] : null
  const carried = prev ? draw.nums.filter((n) => prev.nums.includes(n)) : []
  const nearTop = Math.min(latest, Math.max(no + 1, 4))
  const near = draws.slice(Math.max(0, nearTop - 4), nearTop).reverse()
  const [y, m, d] = draw.draw_date.split('-').map(Number)
  const fixedPrize = draw.fourth_prize_each === 50000 && draw.fifth_prize_each === 5000
  const facts: [string, string][] = [
    ['번호 합계', String(draw.sum)],
    ['홀 : 짝', `${st.odd_cnt} : ${st.even_cnt}`],
    ['저 : 고', `${st.low_cnt} : ${st.high_cnt}`],
    ['연속번호', pairs.length ? `${pairs.length}쌍 (${pairs.map((p) => p.join('·')).join(', ')})` : '없음'],
    ['AC값', String(st.ac_value)],
    ['직전 회차와 겹친 번호', !prev ? '—' : carried.length ? `${carried.length}개 (${carried.join(', ')})` : '없음'],
  ]

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="h1">회차별 조회</h1>
          <p className="lead-text">
            회차 번호를 입력하거나 화살표로 이동하세요.
            <br />
            1회부터 {latest}회까지 볼 수 있습니다.
          </p>
        </div>
        <form className="stepper" onSubmit={submit} role="search" aria-label="회차 이동">
          <button type="button" className="icon-btn" disabled={no <= 1} aria-label={no > 1 ? `이전 회차 ${no - 1}회` : '이전 회차 없음'} onClick={() => go(no - 1)}>
            <Chevron d="M15 6l-6 6 6 6" />
          </button>
          <label>
            <input type="text" inputMode="numeric" value={input} onChange={(e) => setInput(e.target.value)} aria-label="회차 번호" aria-invalid={!!err} />회
          </label>
          <button type="button" className="icon-btn" disabled={no >= latest} aria-label={no < latest ? `다음 회차 ${no + 1}회` : '다음 회차 없음'} onClick={() => go(no + 1)}>
            <Chevron d="M9 6l6 6-6 6" />
          </button>
          {(err || invalid) && (
            <p className="error" role="alert">
              {err || `없는 회차라서 최신 ${latest}회를 보여 드립니다.`}
            </p>
          )}
        </form>
      </div>

      <section className="card draw-hero" aria-labelledby="draw-title">
        <div>
          <div className="draw-title">
            <h2 id="draw-title">{draw.draw_no}회</h2>
            <span className="desc">
              {y}년 {m}월 {d}일({weekday(draw.draw_date)}) 추첨
            </span>
          </div>
          <div className="hero-row">
            <Balls nums={draw.nums} bonus={draw.bonus} size={60} />
            <span className="desc wide-only" aria-hidden="true">
              보너스
            </span>
          </div>
        </div>
        <dl className="facts6">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Card id="prize-title" title="등수별 당첨 결과" side={<span className="desc">총판매액 {fmtInt(draw.total_sales)}원</span>}>
        <div role="table" aria-labelledby="prize-title" className="dt prizes">
          <div role="row" className="head">
            <span role="columnheader">등수</span>
            <span role="columnheader">당첨 조건</span>
            <span role="columnheader">당첨자 수</span>
            <span role="columnheader">1인당 당첨금</span>
            <span role="columnheader">등수별 총액</span>
          </div>
          {prizeRows(draw).map((r) => (
            <div role="row" key={r.rank}>
              <b role="cell">{r.rank}등</b>
              <span role="cell" className="sub">
                {r.rule}
              </span>
              <span role="cell">{r.winners !== null ? `${fmtInt(r.winners)}명` : '—'}</span>
              <b role="cell">{r.each !== null && r.winners ? `${fmtInt(r.each)}원` : '—'}</b>
              <span role="cell">{r.total !== null && r.winners ? `${fmtEok(r.total)} 원` : '—'}</span>
            </div>
          ))}
        </div>
        <p className="desc">
          {fixedPrize ? '4등 5만 원, 5등 5천 원은 고정 금액입니다. 1~3등은 회차마다 달라집니다.' : '이 회차는 지금과 당첨금 기준이 달랐습니다.'}
        </p>
      </Card>

      <div className="g11">
        <Card id="near-title" title="앞뒤 회차">
          <DrawRows draws={near} current={no} />
        </Card>
        <Card id="record-title" title="이 회차 번호의 이전 기록">
          <ul className="records">
            {records.map((r) => (
              <li key={r.number}>
                <Ball n={r.number} />
                <span>
                  {r.streak > 1 ? `${r.streak}회 연속 출현 (${no - 1}회에 이어)` : `이번이 ${fmtInt(r.total)}번째`}
                  {r.rank && no > 100 && ` · 전체 번호 중 가장 ${r.rank === 'least' ? '적게' : '많이'} 나온 번호`}
                </span>
                <small>누적 {fmtInt(r.total)}회</small>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card id="all-title" title="전체 회차" side={<span className="desc">총 {fmtInt(N)}회 · 최신순</span>}>
        <DrawRows draws={[...draws].reverse().slice((page - 1) * PAGE, page * PAGE)} current={no} detail />
        <Pager page={page} total={Math.ceil(N / PAGE)} onChange={setPage} />
      </Card>
    </>
  )
}

function Chevron({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
