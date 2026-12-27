import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as c from '../src/data/calc'
import { parseDraws, parseStats, parseStatus } from '../src/data/parse'
import * as S from '../src/data/sumrange'

// WEB_SPEC 9.11: 1~1,256회 고정 데이터
const fx = (name: string) => readFileSync(new URL(`./fixtures/1256/${name}`, import.meta.url), 'utf8')
const draws = parseDraws(fx('draw.csv'))
const stats = parseStats(fx('draw_stats.csv'))
const status = parseStatus(fx('number_status.csv'))
const pct = (r: number) => Number((r * 100).toFixed(1))

describe('9.11 기대값 (1~1,256회)', () => {
  it('구간별 회차 수: 표기 범위 그대로, 양끝 포함', () => {
    expect(draws.length).toBe(1256)
    const all = c.bandCounts(stats)
    expect(all).toEqual({ in: 845, wide: 353, out: 58 })
    expect([all.in, all.wide, all.out].map((n) => pct(n / 1256))).toEqual([67.3, 28.1, 4.6])
    const r52 = c.bandCounts(stats.slice(-52))
    expect(r52).toEqual({ in: 40, wide: 11, out: 1 })
    expect([r52.in, r52.wide, r52.out].map((n) => pct(n / 52))).toEqual([76.9, 21.2, 1.9])
    expect([77, 78, 107, 108, 168, 169, 198, 199].map(c.sumBand)).toEqual(['out', 'wide', 'wide', 'in', 'in', 'wide', 'wide', 'out'])
  })
  it('우연 범위 ±24회, 그 안의 번호 44개, 밖은 9번(−28.5)', () => {
    const rows = c.freqRows(status, 'all', 1256)
    expect(c.chanceRange(1256)).toBe(24)
    expect(c.withinChance(rows, 24).length).toBe(44)
    const out = rows.filter((r) => Math.abs(r.deviation) > 24)
    expect(out.map((r) => [r.number, c.fmtSigned(r.deviation)])).toEqual([[9, '−28.5']])
  })
  it('10회 이상 쉰 번호 7개', () => {
    expect(status.filter((s) => s.gap_now >= 10).map((s) => s.number)).toEqual([3, 7, 13, 17, 26, 30, 37])
  })
  it('판매액 +4.2%, 1등 1인 당첨금 −1.3%', () => {
    const L = c.latestSummary(draws, stats, status)
    expect(L.salesChangePct!.toFixed(1)).toBe('4.2')
    expect(((L.latest.first_prize_each / L.prev!.first_prize_each - 1) * 100).toFixed(1)).toBe('-1.3')
  })
  it('연속번호 1쌍 이상 51.8%, 번호대별 비율', () => {
    expect(pct(c.consecGe1Ratio(stats))).toBe(51.8)
    const shares = c.bandShares(status, 1256)
    expect(shares.map((s) => pct(s.actual))).toEqual([21.5, 23.3, 21.5, 22.7, 11.0])
    expect(shares.map((s) => pct(s.theory))).toEqual([22.2, 22.2, 22.2, 22.2, 11.1])
  })
  it('내 번호 7·13·18·23·34·41: 4등 1회(306회), 5등 35회와 기대 횟수', () => {
    const r = c.checkMine(draws, [7, 13, 18, 23, 34, 41])
    expect(r.counts).toEqual({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 35 })
    expect(r.hits.find((h) => h.rank === 4)!.draw.draw_no).toBe(306)
    expect(c.expectedRank(4, 1256).toFixed(1)).toBe('1.7')
    expect(c.expectedRank(5, 1256).toFixed(1)).toBe('28.2')
  })
  it('최근 30회 기준 범위와 비율 (1257회용)', () => {
    const sums = draws.map((d) => d.sum)
    expect(S.WIDTHS.map((w) => S.recentRange(sums, w)!).map((r) => [r.lo, r.hi])).toEqual([
      [125, 161],
      [117, 169],
      [109, 177],
    ])
    expect(S.pct1(S.comboRatio(117, 169))).toBe('60.8%')
    const back = S.backtestRecent(sums, 'normal')
    expect(back.total).toBe(1226)
    expect(S.pct1(back)).toBe('67.5%')
  })
})

describe('회차·번호 기록', () => {
  it('번호별 공백 흐름: 17번은 최신 회차에서 30회째', () => {
    expect(c.gapHistory(draws, 17, 3)).toEqual([28, 29, 30])
    for (const s of status) expect(c.gapHistory(draws, s.number, 1)).toEqual([s.gap_now])
  })
  it('1256회 번호의 이전 기록: 9번 139번째(최소), 23번 2회 연속', () => {
    const r = c.numberRecords(draws, 1256)
    expect(r.map((x) => [x.number, x.total])).toEqual([[9, 139], [10, 164], [15, 171], [21, 169], [23, 154], [40, 176]])
    expect(r[0].rank).toBe('least')
    expect(r.map((x) => x.streak)).toEqual([1, 1, 1, 1, 2, 1])
  })
  it('1회차는 모두 첫 출현', () => {
    expect(c.numberRecords(draws, 1).every((r) => r.total === 1 && r.streak === 1)).toBe(true)
  })
})

describe('9.10 문구 규칙', () => {
  it('모든 화면에 "적중", "확률 상승"이 없고, "예측"은 부정문에만 있다', () => {
    for (const p of ['Home', 'Sum', 'Freq', 'Gap', 'Pattern', 'Mine', 'Pick', 'Draw']) {
      const src = readFileSync(new URL(`../src/pages/${p}.tsx`, import.meta.url), 'utf8')
      expect(src).not.toMatch(/적중|확률 상승/)
      expect(src.replace('예측이 아닌 기록입니다', '')).not.toContain('예측')
    }
  })
})
