// 키보드 조작 점검(WEB_SPEC 7.3 · 8.7 · 9.11): 마우스 없이 주요 기능을 쓰고, 이동한 요소마다 포커스 표시가 있는지 확인한다.
// 실행: npm run build && npm run keys
import { start } from './browser.mjs'

const site = await start(4175)
let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` → ${detail}`}`)
}
try {
  const ctx = await site.open({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => check('화면 오류', false, e.message))
  const press = (key) => page.keyboard.press(key)
  const go = async (path) => {
    await page.goto(`${site.base}#/${path}`)
    await page.waitForSelector('main h1')
  }
  const pressed = (group) => page.locator(`[aria-label="${group}"] [aria-pressed="true"]`).allInnerTexts().then((t) => t.join('|').replace(/\s+/g, ' '))
  const value = (label) => page.getByLabel(label, { exact: true }).inputValue()
  const range = async () => `${await value('합계 최소')}~${await value('합계 최대')}`

  // 포커스 표시: 8개 화면을 Tab으로 끝까지 이동
  for (const p of ['', 'sum', 'freq', 'gap', 'pattern', 'mine', 'pick', 'draw']) {
    await go(p)
    await page.evaluate(() => document.activeElement.blur())
    const hidden = []
    let count = 0
    for (; count < 120; count++) {
      await press('Tab')
      const r = await page.evaluate(() => {
        const e = document.activeElement
        if (e === document.body) return null
        const marked = (x) => x && (getComputedStyle(x).outlineStyle !== 'none' || getComputedStyle(x).boxShadow.includes('0px 0px 0px 2px'))
        const shown = marked(e) || marked(e.closest('label, form')) || e.type === 'range'
        return { shown, text: `${e.tagName} ${e.getAttribute('aria-label') ?? e.textContent.trim().slice(0, 20)}` }
      })
      if (!r) break
      if (!r.shown) hidden.push(r.text)
    }
    check(`포커스 표시 /${p || 'home'}`, count > 10 && !hidden.length, `${count}개 요소${hidden.length ? `, 표시 없음: ${hidden.join(', ')}` : ''}`)
  }

  // 테마 전환과 저장
  await go('')
  await page.locator('.theme-btn').focus()
  await press('Enter')
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? 'light')
  check('테마 전환', (await theme()) === 'dark')
  await page.reload()
  await page.waitForSelector('main h1')
  check('새로고침 뒤 테마 유지', (await theme()) === 'dark')
  await page.locator('.theme-btn').focus()
  await press('Space')
  check('라이트로 복귀', (await theme()) === 'light')

  // 회차 검색
  await page.getByLabel('회차 검색', { exact: true }).and(page.locator('input')).focus()
  await page.keyboard.type('306')
  await press('Enter')
  await page.waitForURL(/no=306/)
  check('회차 검색', (await page.locator('#draw-title').innerText()) === '306회')

  // 기간 선택
  for (const [path, last] of [['sum', '전체'], ['freq', '최근 5회']]) {
    await go(path)
    const button = page.locator('.seg button', { hasText: last })
    await button.focus()
    await press('Enter')
    check(`기간 선택 /${path}`, (await button.getAttribute('aria-pressed')) === 'true', last)
  }

  // 번호판
  await go('mine')
  for (const n of [7, 13, 18, 23, 34, 41]) {
    await page.locator('.board button').nth(n - 1).focus()
    await press('Space')
  }
  check('번호판 6개 선택', (await page.locator('.board [aria-pressed="true"]').count()) === 6)
  await page.waitForSelector('.rank-cells')
  check('당첨 이력 계산', true, (await page.locator('.rank-cells').innerText()).replace(/\s+/g, ' '))

  // 추천 방식 → 범위 기준 → 범위 폭 → 슬라이더
  await go('pick')
  const mode = page.locator('input[name="pick-mode"]:checked')
  const first = await mode.inputValue()
  await mode.focus()
  await press('ArrowRight')
  const second = await mode.inputValue()
  await press('ArrowLeft')
  check('추천 방식 화살표', first !== second && (await mode.inputValue()) === first, `${first} → ${second} → ${first}`)
  const initial = await range()
  await press('Tab')
  await press('Tab')
  await press('Enter')
  check('범위 기준', (await pressed('범위 기준')) === '전체 평균', await range())
  await press('Tab')
  await press('Tab')
  await press('Space')
  check('범위 폭', (await pressed('범위 폭')).startsWith('좁게'), await range())
  const lo = Number(await value('합계 최소'))
  await page.getByLabel('합계 최소 슬라이더').focus()
  await press('ArrowRight')
  await press('ArrowRight')
  check('슬라이더 화살표', Number(await value('합계 최소')) === lo + 2 && (await pressed('범위 기준')) === '직접 입력', await range())
  check('직접 입력이면 범위 폭 숨김', (await page.locator('[aria-label="범위 폭"]').count()) === 0)
  await page.getByRole('button', { name: '초기화' }).focus()
  await press('Enter')
  check('초기화', (await range()) === initial, await range())

  // 모순된 조건 → 안내, 올바른 조건 → 생성 → 복사 → 분석
  await page.getByPlaceholder('예: 7, 23').fill('7, 23')
  await page.getByPlaceholder('예: 1, 45').fill('7')
  const make = page.getByRole('button', { name: '번호 만들기' })
  check('모순 조건 안내', await make.isDisabled(), await page.locator('.problems').first().innerText())
  await page.getByPlaceholder('예: 1, 45').fill('1, 45')
  await make.focus()
  await press('Enter')
  await page.waitForSelector('.result')
  const [min, max] = initial.split('~').map(Number)
  const sets = await page.locator('.result').evaluateAll((els) => els.map((e) => [...e.querySelectorAll('.ball')].map((b) => Number(b.textContent))))
  const valid = sets.every((s) => s.length === 6 && s.includes(7) && s.includes(23) && !s.includes(1) && !s.includes(45) && s.reduce((a, b) => a + b) >= min && s.reduce((a, b) => a + b) <= max)
  check('번호 만들기', sets.length === 3 && valid, JSON.stringify(sets))
  await page.locator('.result').first().getByRole('button', { name: '복사' }).focus()
  await press('Enter')
  await page.waitForTimeout(200)
  check('복사', (await page.evaluate(() => navigator.clipboard.readText())).includes(sets[0].join(', ')))
  await page.locator('.result').first().getByRole('link', { name: '내 번호 분석' }).focus()
  await press('Enter')
  await page.waitForURL(/#\/mine\?nums=/)
  check('내 번호 분석으로 이동', decodeURIComponent(page.url()).endsWith(sets[0].join(',')))
} finally {
  await site.close()
}
console.log(failed ? `실패 ${failed}건` : '문제 없음')
process.exit(failed ? 1 : 0)
