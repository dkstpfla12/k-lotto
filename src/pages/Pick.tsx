import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../data/DataContext'
import { fmtInt, type Period } from '../data/calc'
import {
  DEFAULT_CONFIG,
  describeSet,
  freqPool,
  gapPool,
  generateSets,
  MODE_LABEL,
  parseNumberList,
  PERIOD_LABEL,
  recordText,
  SUM_MAX,
  SUM_MIN,
  TOTAL_COMBOS,
  validateConfig,
  type Basis,
  type OddEven,
  type PickConfig,
  type PickMode,
} from '../data/pick'
import {
  backtestRecent,
  BASIS_LABEL,
  comboRatio,
  FIXED_MEAN,
  FIXED_SD,
  fixedRange,
  markerPct,
  pastRatio,
  pct1,
  RECENT_N,
  recentRange,
  WIDTH_LABEL,
  WIDTHS,
  type SumBasis,
  type SumRange,
  type SumWidth,
} from '../data/sumrange'
import { Ball, Balls, Card, PageHeader, Segment, usePageTitle } from '../components/ui'

const MODES: { value: PickMode; name: string; desc: string }[] = [
  { value: 'random', name: '무작위 선택', desc: '조건 없이 1~45에서 6개를 고르게 뽑습니다.' },
  { value: 'sum', name: '합계 기반', desc: '6개 합계가 정한 범위 안인 조합만 만듭니다. 기본 범위는 매주 바뀝니다.' },
  { value: 'freq', name: '빈도 기반', desc: '많이(또는 적게) 나온 번호 후보 안에서 뽑습니다.' },
  { value: 'gap', name: '미출현 기반', desc: '오래 쉰 번호를 정한 개수만큼 넣습니다.' },
]
const LABELS = ['A', 'B', 'C', 'D', 'E']

export default function Pick() {
  usePageTitle('내 번호 추천')
  const data = useData()
  const { draws, status } = data
  const N = draws.length
  const latest = draws[N - 1]
  // 합계 범위 (WEB_SPEC 8.2): 범위 기준 3가지 × 범위 폭 3가지. 기본은 최근 30회 · 보통
  const sums = useMemo(() => draws.map((d) => d.sum), [draws])
  const hasRecent = sums.length >= RECENT_N
  const rangeFor = (b: SumBasis, w: SumWidth): SumRange => (b === 'recent30' ? (recentRange(sums, w) ?? fixedRange(w)) : fixedRange(w))
  const initialBasis: SumBasis = hasRecent ? 'recent30' : 'fixed'
  const initialCfg = (): PickConfig => {
    const r = rangeFor(initialBasis, 'normal')
    return { ...DEFAULT_CONFIG, sumMin: r.lo, sumMax: r.hi }
  }
  const [cfg, setCfg] = useState<PickConfig>(initialCfg)
  const [basis, setBasis] = useState<SumBasis>(initialBasis)
  const [width, setWidth] = useState<SumWidth>('normal')
  const [includeText, setIncludeText] = useState('')
  const [excludeText, setExcludeText] = useState('')
  const [result, setResult] = useState<{ sets: number[][]; summary: string } | null>(null)
  const [genError, setGenError] = useState('')
  const [copied, setCopied] = useState<number | null>(null)
  const resultRef = useRef<HTMLHeadingElement>(null)

  const inc = parseNumberList(includeText)
  const exc = parseNumberList(excludeText)
  const full: PickConfig = { ...cfg, include: inc.nums, exclude: exc.nums }
  const problems = useMemo(() => {
    const m: string[] = []
    if (inc.bad.length) m.push(`꼭 넣을 번호는 1~45 사이 숫자만 입력하세요: ${inc.bad.join(', ')}`)
    if (exc.bad.length) m.push(`뺄 번호는 1~45 사이 숫자만 입력하세요: ${exc.bad.join(', ')}`)
    return [...m, ...validateConfig(full, data)]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeText, excludeText, cfg, data])

  const set = <K extends keyof PickConfig>(k: K, v: PickConfig[K]) => setCfg((c) => ({ ...c, [k]: v }))
  // 범위 기준·폭 버튼: 계산한 범위를 넣는다. 직접 입력은 값을 그대로 둔다
  const chooseBasis = (b: SumBasis) => {
    setBasis(b)
    if (b === 'custom') return
    const r = rangeFor(b, width)
    setCfg((c) => ({ ...c, sumMin: r.lo, sumMax: r.hi }))
  }
  const chooseWidth = (w: SumWidth) => {
    setWidth(w)
    const r = rangeFor(basis, w)
    setCfg((c) => ({ ...c, sumMin: r.lo, sumMax: r.hi }))
  }
  // 입력란이나 슬라이더를 건드리면 범위 기준이 "직접 입력"으로 바뀐다 (값은 유지)
  const onSumInput = (k: 'sumMin' | 'sumMax') => (e: ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value)
    if (e.target.value === '' || Number.isNaN(v)) return
    set(k, v)
    setBasis('custom')
  }
  const onRange = (k: 'sumMin' | 'sumMax') => (e: ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value)
    setCfg((c) => (k === 'sumMin' ? { ...c, sumMin: Math.min(v, c.sumMax) } : { ...c, sumMax: Math.max(v, c.sumMin) }))
    setBasis('custom')
  }

  const detail = (c: PickConfig) =>
    c.mode === 'sum'
      ? basis === 'custom'
        ? `${BASIS_LABEL.custom} ${c.sumMin}~${c.sumMax}`
        : `${BASIS_LABEL[basis]} · ${WIDTH_LABEL[width]} ${c.sumMin}~${c.sumMax}`
      : c.mode === 'freq'
        ? `${PERIOD_LABEL[String(c.freqPeriod)]} ${c.freqBasis === 'hot' ? '많이' : '적게'} 나온 ${c.freqPool}개 후보`
        : c.mode === 'gap'
          ? `공백 ${c.gapMin}회 이상 ${c.gapCount}개 포함`
          : ''
  const generate = () => {
    if (problems.length) return
    const r = generateSets(full, data)
    if (r.error) {
      setGenError(r.error)
      setResult(null)
      return
    }
    setGenError('')
    setResult({ sets: r.sets, summary: [MODE_LABEL[full.mode].replace(' 추천', ''), detail(full), `${full.sets}세트`].filter(Boolean).join(' · ') })
    setCopied(null)
    setTimeout(() => resultRef.current?.focus(), 0)
  }
  const reset = () => {
    setCfg(initialCfg())
    setBasis(initialBasis)
    setWidth('normal')
    setIncludeText('')
    setExcludeText('')
    setResult(null)
    setGenError('')
  }
  const copy = async (i: number, nums: number[]) => {
    try {
      await navigator.clipboard.writeText(nums.join(', '))
      setCopied(i)
    } catch {
      setCopied(null)
    }
  }
  useEffect(() => {
    if (copied === null) return
    const t = setTimeout(() => setCopied(null), 1500)
    return () => clearTimeout(t)
  }, [copied])

  const pct = (v: number) => `${Math.max(0, Math.min(100, markerPct(v)))}%`
  // 근거 수치 (8.5) — 모두 데이터에서 실시간 계산
  const recent = recentRange(sums, width)
  const rangeOk = Number.isInteger(cfg.sumMin) && Number.isInteger(cfg.sumMax) && cfg.sumMin <= cfg.sumMax
  const comboR = rangeOk ? comboRatio(cfg.sumMin, cfg.sumMax) : null
  const backR = useMemo(() => backtestRecent(sums, width), [sums, width])
  const pastR = rangeOk ? pastRatio(sums, cfg.sumMin, cfg.sumMax) : null
  const useRecent = basis === 'recent30' && recent !== null
  const meanPos = useRecent ? recent.mean : FIXED_MEAN
  const curFreqPool = cfg.mode === 'freq' ? freqPool(status, cfg.freqPeriod, cfg.freqBasis, cfg.freqPool) : []
  const curGapPool = cfg.mode === 'gap' ? gapPool(status, cfg.gapMin) : []

  return (
    <>
      <PageHeader title="내 번호 추천" lead="원하는 조건에 맞는 번호 조합을 무작위로 골라 드립니다.">
        <br />
        어떤 조건이든 모든 조합의 1등 당첨 확률은 1/{fmtInt(TOTAL_COMBOS)}으로 같습니다.
      </PageHeader>

      <fieldset className="modes">
        <legend>추천 방식</legend>
        {MODES.map((m) => (
          <label key={m.value} className="mode">
            <input type="radio" name="pick-mode" value={m.value} checked={cfg.mode === m.value} onChange={() => set('mode', m.value)} />
            <b>{m.name}</b>
            <span>{m.desc}</span>
          </label>
        ))}
      </fieldset>

      <div className="split">
        <Card id="cond-title" title="조건 설정">
          {cfg.mode === 'sum' && (
            <fieldset className="fs">
              <legend>합계 범위</legend>
              <Segment<SumBasis>
                label="범위 기준"
                value={basis}
                onChange={chooseBasis}
                className="full"
                options={(['recent30', 'fixed', 'custom'] as SumBasis[]).map((b) => ({ value: b, label: BASIS_LABEL[b], disabled: b === 'recent30' && !hasRecent }))}
              />
              {basis !== 'custom' && (
                <div role="group" aria-label="범위 폭" className="widths">
                  {WIDTHS.map((w) => {
                    const r = rangeFor(basis, w)
                    return (
                      <button key={w} type="button" aria-pressed={width === w} onClick={() => chooseWidth(w)}>
                        <span>{WIDTH_LABEL[w]}</span>
                        <b>
                          {r.lo}~{r.hi}
                        </b>
                      </button>
                    )
                  })}
                </div>
              )}
              <div>
                <div className="minmax">
                  <label className="field">
                    <span>최소</span>
                    <input type="text" inputMode="numeric" value={cfg.sumMin} onChange={onSumInput('sumMin')} aria-label="합계 최소" />
                  </label>
                  <span aria-hidden="true">~</span>
                  <label className="field">
                    <span>최대</span>
                    <input type="text" inputMode="numeric" value={cfg.sumMax} onChange={onSumInput('sumMax')} aria-label="합계 최대" />
                  </label>
                </div>
                <div className="dual-wrap" role="group" aria-label="합계 범위 슬라이더" aria-describedby="last-sum-desc">
                  <span id="last-sum-desc" className="sr-only">
                    직전 {latest.draw_no}회 합계 {latest.sum}
                  </span>
                  <span className="mark-label" aria-hidden="true" style={{ left: `clamp(46px, ${pct(latest.sum)}, calc(100% - 46px))` }}>
                    직전 회차 {latest.sum}
                  </span>
                  <span className="mark-tri" aria-hidden="true" style={{ left: pct(latest.sum) }} />
                  <div className="dual" style={{ ['--lo' as string]: pct(cfg.sumMin), ['--hi' as string]: pct(cfg.sumMax) }}>
                    <div className="dual-track" aria-hidden="true" />
                    <div className="dual-fill" aria-hidden="true" />
                    <div className="mark-line" aria-hidden="true" style={{ left: pct(latest.sum) }} />
                    <input type="range" min={SUM_MIN} max={SUM_MAX} value={cfg.sumMin} onChange={onRange('sumMin')} aria-label="합계 최소 슬라이더" />
                    <input type="range" min={SUM_MIN} max={SUM_MAX} value={cfg.sumMax} onChange={onRange('sumMax')} aria-label="합계 최대 슬라이더" />
                  </div>
                </div>
                <div className="scale">
                  <span style={{ left: 0 }}>{SUM_MIN}</span>
                  <span className="mid" style={{ left: pct(meanPos) }}>
                    {useRecent ? `최근 ${RECENT_N}회 평균 ${recent.mean.toFixed(1)}` : `전체 평균 ${FIXED_MEAN}`}
                  </span>
                  <span style={{ right: 0 }}>{SUM_MAX}</span>
                </div>
              </div>

              <div className="evi">
                <div className="evi-tile">
                  <span>전체 조합 중</span>
                  <b>{comboR ? pct1(comboR) : '—'}</b>
                </div>
                <div className="evi-tile">
                  {useRecent ? (
                    <>
                      <span>과거 {fmtInt(backR.total)}회에 적용하면</span>
                      <b>{pct1(backR)}</b>
                    </>
                  ) : (
                    <>
                      <span>과거 당첨번호 {fmtInt(N)}회 중</span>
                      <b>{pastR ? pct1(pastR) : '—'}</b>
                    </>
                  )}
                </div>
              </div>
              <p className="note">
                {useRecent && (
                  <>
                    최근 {RECENT_N}회({fmtInt(recent.from)}~{fmtInt(recent.to)}회) 합계로 계산했습니다. 평균은 {recent.mean.toFixed(1)}, 표준편차는 {recent.sd.toFixed(1)}이며 범위는 매주 바뀝니다.
                    <br />
                  </>
                )}
                {basis === 'fixed' && (
                  <>
                    1~45에서 6개를 뽑을 때의 이론값으로 계산한 고정 범위입니다. 평균은 {FIXED_MEAN}, 표준편차는 {FIXED_SD}입니다.
                    <br />
                  </>
                )}
                <b>합계가 이 범위에 들어온 비율이며, 당첨 확률과는 다릅니다.</b>
              </p>
            </fieldset>
          )}

          {cfg.mode === 'freq' && (
            <fieldset className="fs">
              <legend>빈도 조건</legend>
              <label className="fl">
                기간
                <select className="input" value={String(cfg.freqPeriod)} onChange={(e) => set('freqPeriod', (e.target.value === 'all' ? 'all' : Number(e.target.value)) as Period)}>
                  <option value="all">전체 {fmtInt(N)}회</option>
                  <option value="20">최근 20회</option>
                  <option value="10">최근 10회</option>
                  <option value="5">최근 5회</option>
                </select>
              </label>
              <Segment<Basis>
                label="기준"
                value={cfg.freqBasis}
                onChange={(v) => set('freqBasis', v)}
                className="full"
                options={[
                  { value: 'hot', label: '많이 나온 번호' },
                  { value: 'cold', label: '적게 나온 번호' },
                ]}
              />
              <label className="fl">
                <span>
                  후보 번호 수 <b>{cfg.freqPool}개</b> <small>(10~30)</small>
                </span>
                <input type="range" className="single" min={10} max={30} value={cfg.freqPool} onChange={(e) => set('freqPool', Number(e.target.value))} />
              </label>
              <Pool title="현재 후보" nums={curFreqPool} />
            </fieldset>
          )}

          {cfg.mode === 'gap' && (
            <fieldset className="fs">
              <legend>미출현 조건</legend>
              <label className="fl">
                최소 공백 (회 이상)
                <input type="number" className="input" min={1} max={99} value={cfg.gapMin || ''} onChange={(e) => set('gapMin', Number(e.target.value))} />
              </label>
              <Segment<1 | 2 | 3>
                label="포함 개수"
                value={cfg.gapCount}
                onChange={(v) => set('gapCount', v)}
                className="full"
                options={[
                  { value: 1, label: '1개 포함' },
                  { value: 2, label: '2개 포함' },
                  { value: 3, label: '3개 포함' },
                ]}
              />
              <Pool title={`${cfg.gapMin}회 이상 쉰 번호 ${curGapPool.length}개`} nums={curGapPool} />
            </fieldset>
          )}

          <fieldset className="fs common">
            <legend>공통 옵션</legend>
            <label className="fl">
              <span>
                꼭 넣을 번호 <small>(최대 5개)</small>
              </span>
              <input type="text" className="input" placeholder="예: 7, 23" value={includeText} onChange={(e) => setIncludeText(e.target.value)} />
            </label>
            <label className="fl">
              뺄 번호
              <input type="text" className="input" placeholder="예: 1, 45" value={excludeText} onChange={(e) => setExcludeText(e.target.value)} />
            </label>
            <div className="two-fields">
              <label className="fl">
                홀 : 짝
                <select className="input" value={cfg.oddEven} onChange={(e) => set('oddEven', e.target.value as OddEven)}>
                  <option value="any">제한 없음</option>
                  <option value="33">3 : 3</option>
                  <option value="24">2 : 4 ~ 4 : 2</option>
                </select>
              </label>
              <label className="fl">
                세트 수
                <select className="input" value={cfg.sets} onChange={(e) => set('sets', Number(e.target.value) as 1 | 3 | 5)}>
                  <option value={1}>1세트</option>
                  <option value={3}>3세트</option>
                  <option value={5}>5세트</option>
                </select>
              </label>
            </div>
          </fieldset>

          {problems.length > 0 && (
            <ul className="problems" role="alert" aria-label="조건 확인">
              {problems.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <div className="btns">
            <button type="button" className="btn tall" onClick={reset}>
              초기화
            </button>
            <button type="button" className="btn tall primary grow" onClick={generate} disabled={problems.length > 0}>
              번호 만들기
            </button>
          </div>
        </Card>

        <div className="col results">
          <div className="results-head">
            <div>
              <h2 className="h2" tabIndex={-1} ref={resultRef}>
                추천 결과
              </h2>
              {result && <span className="desc">{result.summary}</span>}
            </div>
            <button type="button" className="btn small" onClick={generate} disabled={!result || problems.length > 0}>
              다시 만들기
            </button>
          </div>
          {genError && (
            <p className="problems" role="alert">
              {genError}
            </p>
          )}
          {!result && !genError && (
            <div className="card empty">
              <p className="sub">조건을 정하고 &quot;번호 만들기&quot;를 누르면 여기에 결과가 나옵니다.</p>
            </div>
          )}
          {result?.sets.map((nums, i) => {
            const info = describeSet(nums, draws)
            return (
              <article key={i} className="card result" aria-label={`${LABELS[i]} 세트`}>
                <div className="result-top">
                  <span className="set-label" aria-hidden="true">
                    {LABELS[i]}
                  </span>
                  <Balls nums={info.nums} size={46} />
                  <div className="btns">
                    <button type="button" className="btn small" onClick={() => copy(i, info.nums)} aria-label={`${LABELS[i]} 세트 번호 복사`}>
                      {copied === i ? '복사됨' : '복사'}
                    </button>
                    <Link to={`/mine?nums=${info.nums.join(',')}`} className="btn small soft" aria-label={`${LABELS[i]} 세트로 내 번호 분석`}>
                      내 번호 분석 ›
                    </Link>
                  </div>
                </div>
                <div className="tags">
                  <span className="tag">합계 {info.sum}</span>
                  <span className="tag">
                    홀 : 짝 {info.odd} : {info.even}
                  </span>
                  <span className="tag">
                    저 : 고 {info.low} : {info.high}
                  </span>
                  <span className="tag">연속 {info.consecutive.length ? `${info.consecutive.length}쌍` : '없음'}</span>
                  <span className="record">
                    과거 {fmtInt(N)}회 성적 <b>{recordText(info.counts)}</b>
                    {info.firstMatch && ` · 과거 1등 조합과 겹침(${info.firstMatch}회)`}
                  </span>
                </div>
              </article>
            )
          })}
          <span className="sr-only" aria-live="polite">
            {copied !== null ? `${LABELS[copied]} 세트 번호를 복사했습니다` : ''}
          </span>
          <p className="note-box">
            조건에 맞는 조합을 무작위로 골라 주는 재미 기능입니다.
            <br />
            당첨을 보장하거나 당첨 확률을 높이지 않습니다. 모든 조합의 1등 당첨 확률은 1/{fmtInt(TOTAL_COMBOS)}으로 같습니다.
          </p>
        </div>
      </div>
    </>
  )
}

function Pool({ title, nums }: { title: string; nums: number[] }) {
  return (
    <div className="pool">
      <span className="desc">{title}</span>
      {nums.map((n) => (
        <Ball key={n} n={n} size={30} />
      ))}
    </div>
  )
}
