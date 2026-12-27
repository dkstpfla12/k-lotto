import { useState } from 'react'
import { useData } from '../data/DataContext'
import { chanceRange, expectedCount, fmtInt, fmtSigned, freqRows, sortAsc, sortDesc, windowSize, withinChance, type FreqRow, type Period } from '../data/calc'
import { Ball, Card, PageHeader, Segment, usePageTitle } from '../components/ui'
import DeviationBars from '../components/charts/DeviationBars'

function TopTable({ id, title, rows }: { id: string; title: string; rows: FreqRow[] }) {
  return (
    <Card id={id} title={title}>
      <div role="table" aria-labelledby={id} className="dt top10">
        <div role="row" className="head">
          <span role="columnheader">순위</span>
          <span role="columnheader">번호</span>
          <span role="columnheader">출현</span>
          <span role="columnheader">기대 대비</span>
          <span role="columnheader">최근 20회</span>
        </div>
        {rows.map((r, i) => (
          <div role="row" key={r.number}>
            <span role="cell" className="sub">
              {i + 1}
            </span>
            <span role="cell">
              <Ball n={r.number} size={30} />
            </span>
            <b role="cell">{r.count}회</b>
            <b role="cell" className={r.deviation >= 0 ? 'up' : 'down'}>
              {fmtSigned(r.deviation)}
            </b>
            <span role="cell">{r.recent20}회</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

export default function Freq() {
  usePageTitle('번호별 빈도')
  const { draws, status } = useData()
  const N = draws.length
  const [period, setPeriod] = useState<Period>('all')
  const w = windowSize(period, N)
  const rows = freqRows(status, period, N)
  const exp = expectedCount(w)
  const chance = chanceRange(w)
  const inside = withinChance(rows, chance).length

  return (
    <>
      <PageHeader
        title="번호별 빈도"
        lead="번호마다 몇 번 나왔는지 셉니다."
        side={
          <Segment<Period>
            label="기간"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'all', label: '전체' },
              { value: 20, label: '최근 20회' },
              { value: 10, label: '최근 10회' },
              { value: 5, label: '최근 5회' },
            ]}
          />
        }
      >
        {' '}
        {period === 'all' ? '' : '최근 '}
        {fmtInt(w)}회 기준 기대 출현은 번호당 {exp.toFixed(1)}회입니다.
        <br />
        많이 나온 번호가 앞으로도 잘 나온다는 뜻은 아닙니다.
      </PageHeader>

      <Card
        id="dev-title"
        title={`45개 중 ${inside}개 번호가 우연 범위 안에 있습니다`}
        desc={
          <>
            막대는 기대값 {exp.toFixed(1)}회와의 차이입니다. 음영(±{chance}회)은 우연만으로도 약 95% 확률로 생기는 차이입니다.
          </>
        }
      >
        <DeviationBars rows={rows} chance={chance} />
        <div className="legend">
          <span>
            <i className="sw bar-up" />
            기대보다 많음
          </span>
          <span>
            <i className="sw bar-down" />
            기대보다 적음
          </span>
          <span>
            <i className="sw band2" />
            우연 범위 ±{chance}회
          </span>
        </div>
      </Card>

      <div className="g11">
        <TopTable id="top-title" title="많이 나온 번호 TOP 10" rows={sortDesc(rows).slice(0, 10)} />
        <TopTable id="low-title" title="적게 나온 번호 TOP 10" rows={sortAsc(rows).slice(0, 10)} />
      </div>
    </>
  )
}
