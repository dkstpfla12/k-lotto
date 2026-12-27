import { useState } from 'react'
import { useData } from '../data/DataContext'
import { BAND1, BAND2, bandCounts, fmtInt, fmtPct, sumHistogram, SUM_MEAN, type Band } from '../data/calc'
import { comboRatio } from '../data/sumrange'
import { Card, deltaText, deltaTone, Kpi, PageHeader, Segment, usePageTitle } from '../components/ui'
import SumTrend from '../components/charts/SumTrend'
import SumHist from '../components/charts/SumHist'

type Win = 13 | 26 | 52 | 'all'

export default function Sum() {
  usePageTitle('회차별 합계')
  const { stats } = useData()
  const [win, setWin] = useState<Win>(52)
  const N = stats.length
  const last = stats[N - 1]
  const prev = N > 1 ? stats[N - 2] : null
  const slice = win === 'all' ? stats : stats.slice(-win)
  const r52 = stats.slice(-52)
  const all = bandCounts(stats)
  const c52 = bandCounts(r52)
  const hist = sumHistogram(stats)
  const peak = hist.reduce((a, b) => (b.count > a.count ? b : a))
  const inTheory = comboRatio(BAND1.lo, BAND1.hi).ratio
  const wideTheory = comboRatio(BAND2.lo, BAND2.hi).ratio - inTheory
  const zones: { key: Band; name: string; range: string; theory: number }[] = [
    { key: 'in', name: '정상 범위', range: `${BAND1.lo}~${BAND1.hi}`, theory: inTheory },
    { key: 'wide', name: '넓은 범위', range: `${BAND2.lo}~${BAND1.lo - 1} · ${BAND1.hi + 1}~${BAND2.hi}`, theory: wideTheory },
    { key: 'out', name: '범위 밖', range: `${BAND2.lo - 1} 이하 · ${BAND2.hi + 1} 이상`, theory: 1 - inTheory - wideTheory },
  ]
  const gap = c52.in / r52.length - all.in / N
  const winName = win === 'all' ? `전체 ${fmtInt(N)}회` : `최근 ${slice.length}회`

  return (
    <>
      <PageHeader title="회차별 합계" lead="당첨번호 6개를 더한 값입니다.">
        {' '}
        대부분 {BAND1.lo}~{BAND1.hi} 사이에 모입니다.
        <br />매 회차는 독립이라, 지난 합계로 다음 합계를 맞힐 수는 없습니다.
      </PageHeader>

      <div className="kpis">
        <Kpi label="이번 회차 합계" value={last.sum} delta={prev ? deltaText(last.sum - prev.sum) : undefined} tone={deltaTone(prev ? last.sum - prev.sum : 0)} note={`${last.draw_no}회${prev ? ` · 직전 ${prev.sum}` : ''}`} />
        <Kpi label="이론 평균" value={SUM_MEAN} note="표준편차 약 30" />
        <Kpi label="정상 범위 안 (전체)" value={fmtPct(all.in / N)} note={`${fmtInt(all.in)} / ${fmtInt(N)}회 · 이론 ${fmtPct(inTheory)}`} />
        <Kpi label="정상 범위 안 (최근 52회)" value={fmtPct(c52.in / r52.length)} note={`${c52.in} / ${r52.length}회`} />
      </div>

      <Card
        id="trend-title"
        title={`${winName} 중 ${fmtInt(bandCounts(slice).in)}회가 정상 범위 안이었습니다`}
        desc={`정상 범위는 평균 ${SUM_MEAN} ± 표준편차 30(${BAND1.lo}~${BAND1.hi})입니다.`}
        side={
          <Segment<Win>
            label="표시 기간"
            value={win}
            onChange={setWin}
            options={[
              { value: 13, label: '13회' },
              { value: 26, label: '26회' },
              { value: 52, label: '52회' },
              { value: 'all', label: '전체' },
            ]}
          />
        }
      >
        <SumTrend stats={slice} label={`${winName} 번호 합계 추이`} />
        <div className="legend">
          <span>
            <i className="sw line" />
            회차별 합계
          </span>
          <span>
            <i className="sw dash" />
            평균 {SUM_MEAN}
          </span>
          <span>
            <i className="sw band1" />
            정상 범위 {BAND1.lo}~{BAND1.hi}
          </span>
          <span>
            <i className="sw band2" />
            넓은 범위 {BAND2.lo}~{BAND2.hi}
          </span>
        </div>
      </Card>

      <div className="g75">
        <Card id="dist-title" title="합계는 종 모양으로 모입니다" desc={`${fmtInt(N)}회 전체 분포입니다. 선은 이론상 기대 분포입니다.`}>
          <SumHist bins={hist} label={`합계 구간별 회차 수 막대그래프와 이론 분포 곡선. ${peak.lo}~${peak.hi} 구간이 ${peak.count}회로 가장 많음`} />
          <div className="legend">
            <span>
              <i className="sw ink" />
              정상 범위 안
            </span>
            <span>
              <i className="sw soft" />
              범위 밖
            </span>
            <span>
              <i className="sw line red" />
              이론 분포
            </span>
          </div>
        </Card>
        <Card id="zone-title" title="구간별 비율">
          <div role="table" aria-labelledby="zone-title" className="dt zones">
            <div role="row" className="head">
              <span role="columnheader">구간</span>
              <span role="columnheader">전체</span>
              <span role="columnheader">최근 52회</span>
              <span role="columnheader">이론</span>
            </div>
            {zones.map((z) => (
              <div role="row" key={z.key}>
                <span role="cell">
                  <b>{z.name}</b>
                  <small>{z.range}</small>
                </span>
                <span role="cell">
                  <b>{fmtPct(all[z.key] / N)}</b>
                  <small>{fmtInt(all[z.key])}회</small>
                </span>
                <span role="cell">
                  <b>{fmtPct(c52[z.key] / r52.length)}</b>
                  <small>{c52[z.key]}회</small>
                </span>
                <span role="cell">약 {Math.round(z.theory * 100)}%</span>
              </div>
            ))}
          </div>
          <p className="note">
            {Math.abs(gap) < 0.02 ? '최근 52회 비율이 전체와 비슷합니다.' : `최근 52회 비율이 전체보다 ${gap > 0 ? '높습니다' : '낮습니다'}.`}
            <br />
            {Math.abs(gap) < 0.02 ? '합계가 모이는 구간은 오래 지나도 크게 바뀌지 않습니다.' : '표본이 작아서 생기는 흔들림일 가능성이 큽니다.'}
          </p>
        </Card>
      </div>
    </>
  )
}
