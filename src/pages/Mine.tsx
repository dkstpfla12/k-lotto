import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useData } from '../data/DataContext'
import { checkMine, expectedRank, fmtDate, fmtInt, type MineHit, type Rank } from '../data/calc'
import { cryptoRng, sample } from '../data/pick'
import { ballColor, Balls, Card, PageHeader, usePageTitle } from '../components/ui'
import { shareBase } from '../lib/embed'

const ALL = Array.from({ length: 45 }, (_, i) => i + 1)
const RANKS: Rank[] = [1, 2, 3, 4, 5]
const fmtExp = (v: number) => (v >= 1 ? v.toFixed(1) : v >= 0.01 ? v.toFixed(2) : v >= 0.001 ? v.toFixed(3) : v.toFixed(4))
const asc = (a: number, b: number) => a - b

/** ?nums=3,11,19,27,34,42 → 번호 6개. 올바르지 않으면 null */
function parseNums(text: string | null): number[] | null {
  if (!text) return null
  const nums = [...new Set(text.split(',').map((t) => Number(t.trim())))].filter((n) => Number.isInteger(n) && n >= 1 && n <= 45).sort(asc)
  return nums.length === 6 ? nums : null
}

function HitRow({ hit, mine }: { hit: MineHit; mine: Set<number> }) {
  return (
    <li>
      <span className="no">
        <b>{hit.draw.draw_no}회</b>
        <small>{fmtDate(hit.draw.draw_date)}</small>
      </span>
      <Balls nums={hit.draw.nums} bonus={hit.draw.bonus} matched={mine} />
      <b>{hit.rank}등</b>
    </li>
  )
}

export default function Mine() {
  usePageTitle('내 번호 분석')
  const { draws } = useData()
  const N = draws.length
  const [params, setParams] = useSearchParams()
  const param = params.get('nums')
  const [picked, setPicked] = useState<number[]>(() => parseNums(param) ?? [])
  const [shown, setShown] = useState<number[] | null>(() => parseNums(param))
  const [msg, setMsg] = useState('')
  const [all, setAll] = useState(false)
  const [copied, setCopied] = useState('')
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!param) return
    const nums = parseNums(param)
    if (nums) {
      setPicked(nums)
      setShown(nums)
      setMsg('')
    } else setMsg('주소의 번호가 올바르지 않습니다. 1~45 사이의 서로 다른 번호 6개가 필요합니다.')
  }, [param])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(''), 2000)
    return () => clearTimeout(t)
  }, [copied])

  // 6개가 되는 순간 결과를 바꾸고 주소에도 남긴다 (새로고침·링크 공유)
  const choose = (nums: number[]) => {
    setPicked(nums)
    setMsg('')
    if (nums.length === 6) {
      setShown(nums)
      setAll(false)
      setParams({ nums: nums.join(',') }, { replace: true })
    }
  }
  const toggle = (n: number) => {
    if (picked.includes(n)) choose(picked.filter((x) => x !== n))
    else if (picked.length < 6) choose([...picked, n].sort(asc))
    else setMsg('6개를 모두 골랐습니다. 바꾸려면 고른 번호를 먼저 눌러 빼 주세요.')
  }
  const reset = () => {
    setPicked([])
    setShown(null)
    setMsg('')
    setParams({}, { replace: true })
  }
  const analyze = () => {
    if (picked.length < 6) setMsg(`번호를 ${6 - picked.length}개 더 골라 주세요.`)
    else {
      setShown(picked)
      resultRef.current?.focus()
      resultRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${shareBase()}#/mine?nums=${shown!.join(',')}`)
      setCopied('복사됨')
    } catch {
      setCopied('복사하지 못했습니다')
    }
  }

  const result = shown ? checkMine(draws, shown) : null
  const mine = new Set(shown ?? [])
  // 등수가 높은 순, 같은 등수는 최근 회차 먼저
  const hits = result ? [...result.hits].sort((a, b) => a.rank - b.rank || b.draw.draw_no - a.draw.draw_no) : []
  const best = hits.filter((h) => h.rank === hits[0].rank).slice(0, 3)
  const exp5 = expectedRank(5, N)
  const diff5 = result ? (result.counts[5] - exp5) / Math.sqrt(exp5) : 0
  const firsts = result ? result.hits.filter((h) => h.rank === 1) : []

  return (
    <>
      <PageHeader title="내 번호 분석" lead="고른 번호 6개를 1회부터 매번 샀다면 몇 등에 몇 번 당첨됐을지 계산합니다.">
        <br />
        과거 성적일 뿐, 앞으로의 당첨 가능성과는 관계없습니다.
      </PageHeader>

      <div className="split">
        <Card
          id="pick-title"
          title="번호 고르기"
          side={
            <span className="count" aria-live="polite">
              <b>{picked.length}</b> / 6
            </span>
          }
        >
          <div role="group" aria-label="1부터 45까지 번호" className="board">
            {ALL.map((n) => {
              const on = picked.includes(n)
              return (
                <button key={n} type="button" aria-pressed={on} aria-label={`${n}번`} style={on ? { background: ballColor(n), borderColor: ballColor(n) } : undefined} onClick={() => toggle(n)}>
                  {n}
                </button>
              )
            })}
          </div>
          {msg && (
            <p className="error" role="alert">
              {msg}
            </p>
          )}
          <div className="btns">
            <button type="button" className="btn" onClick={reset}>
              초기화
            </button>
            <button type="button" className="btn" onClick={() => choose(sample(ALL, 6, cryptoRng).sort(asc))}>
              무작위
            </button>
            <button type="button" className="btn primary grow" onClick={analyze}>
              분석하기
            </button>
          </div>
          <p className="desc">번호 6개를 모두 고르면 결과가 바로 바뀝니다.</p>
        </Card>

        <div className="col" ref={resultRef} tabIndex={-1}>
          {!result && (
            <div className="card empty">
              <p className="sub">번호 6개를 고르면 여기에 결과가 나옵니다.</p>
            </div>
          )}
          {result && shown && (
            <>
              <Card
                id="res-title"
                title={`${fmtInt(N)}회 동안 샀다면`}
                side={
                  <button type="button" className="btn small" onClick={copyLink}>
                    <span aria-live="polite">{copied || '링크 복사'}</span>
                  </button>
                }
              >
                <Balls nums={shown} size={40} />
                <dl className="rank-cells">
                  {RANKS.map((r) => (
                    <div key={r} className={result.counts[r] ? '' : 'zero'}>
                      <dt>{r}등</dt>
                      <dd>
                        <b>{result.counts[r]}회</b>
                        <small>기대 {fmtExp(expectedRank(r, N))}회</small>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="note">
                  {Math.abs(diff5) < 2 ? '무작위 조합을 같은 기간 샀을 때의 기대값과 비슷한 수준입니다.' : `5등 횟수가 기대값보다 ${diff5 > 0 ? '많은' : '적은'} 편이지만, 우연으로도 생기는 차이입니다.`}
                  <br />
                  {firsts.length ? `과거 1등 조합과 겹칩니다(${firsts.map((h) => `${h.draw.draw_no}회`).join(', ')}).` : '과거 1등 조합과 겹친 적은 없습니다.'}
                </p>
              </Card>
              <Card
                id="best-title"
                title={all ? `당첨 회차 ${hits.length}회` : '가장 좋았던 회차'}
                side={
                  hits.length > best.length && (
                    <button type="button" className="more" aria-expanded={all} onClick={() => setAll((v) => !v)}>
                      {all ? '접기' : `${hits.length}회 모두 보기 ›`}
                    </button>
                  )
                }
              >
                {hits.length === 0 ? (
                  <p className="sub">번호 3개 이상이 일치한 회차가 없습니다.</p>
                ) : (
                  <>
                    <ul className="hits">
                      {(all ? hits : best).map((h) => (
                        <HitRow key={h.draw.draw_no} hit={h} mine={mine} />
                      ))}
                    </ul>
                    <p className="desc">색이 채워진 번호가 내 번호와 일치한 번호입니다.</p>
                  </>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  )
}
