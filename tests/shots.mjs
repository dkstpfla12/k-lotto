// 화면 점검(WEB_SPEC 9.11): 8개 화면 × 7개 폭 × 라이트·다크에서 가로 스크롤, 콘솔 오류, 글자 명암비(4.5:1)를 확인한다.
// 실행: npm run build && npm run shots   → tests/shots/*.png
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { start } from './browser.mjs'

const PAGES = ['', 'sum', 'freq', 'gap', 'pattern', 'mine?nums=7,13,18,23,34,41', 'pick', 'draw']
const WIDTHS = [360, 390, 768, 783, 1024, 1280, 1440]
const out = new URL('./shots/', import.meta.url)
mkdirSync(out, { recursive: true })

/** 화면에 보이는 글자의 색과 실제 바탕색으로 명암비를 계산해 4.5 미만인 것을 돌려준다 */
function lowContrast() {
  const rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number)
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const background = (e) => {
    for (; e; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor)
      if (c.length === 3 || c[3] === 1) return c
    }
    return [255, 255, 255]
  }
  const bad = new Set()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const e = walker.currentNode.parentElement
    const text = walker.currentNode.textContent.trim()
    if (!text || !e.checkVisibility({ visibilityProperty: true }) || e.closest('script, .sr-only, .skip-link, :disabled')) continue
    const style = getComputedStyle(e)
    const [a, b] = [lum(rgb(e instanceof SVGElement ? style.fill : style.color)), lum(background(e))].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    if (ratio < 4.5) bad.add(`${ratio.toFixed(2)} "${text.slice(0, 20)}" ${e.className?.baseVal ?? e.className}`)
  }
  return [...bad]
}

const site = await start(4173)
let problems = 0
const report = (msg) => {
  problems++
  console.error(msg)
}
try {
  for (const colorScheme of ['light', 'dark']) {
    for (const width of WIDTHS) {
      const ctx = await site.open({ viewport: { width, height: 900 }, colorScheme })
      const page = await ctx.newPage()
      page.on('console', (m) => m.type() === 'error' && report(`[console ${colorScheme} ${width}] ${m.text().slice(0, 300)}`))
      page.on('pageerror', (e) => report(`[pageerror ${colorScheme} ${width}] ${e.message}`))
      for (const p of PAGES) {
        const name = p.split('?')[0] || 'home'
        await page.goto(`${site.base}#/${p}`)
        await page.waitForSelector('main h1')
        if (name === 'pick') {
          await page.getByRole('button', { name: '번호 만들기' }).click()
          await page.waitForSelector('.result')
        }
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(250)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        if (over > 0) report(`[가로 스크롤 ${colorScheme} ${width}] /${name}: ${over}px`)
        for (const c of await page.evaluate(lowContrast)) report(`[명암비 ${colorScheme} ${width}] /${name}: ${c}`)
        await page.screenshot({ path: fileURLToPath(new URL(`${name}-${width}-${colorScheme}.png`, out)), fullPage: true })
      }
      await ctx.close()
    }
  }
} finally {
  await site.close()
}
console.log(problems ? `문제 ${problems}건` : `문제 없음 (${PAGES.length}개 화면 × ${WIDTHS.length}개 폭 × 라이트·다크)`)
process.exit(problems ? 1 : 0)
