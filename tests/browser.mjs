// 화면 점검 공통 준비: 빌드 결과(dist)를 띄우고, 게시 CSV 요청에는 1~1,256회 고정 데이터로 응답한다.
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright'

const FILES = { 1953774850: 'draw', 1009708128: 'draw_stats', 1037086401: 'number_status' }

export async function start(port) {
  const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' })
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
  return {
    base: `http://localhost:${port}/k-lotto/`,
    async open(options) {
      const ctx = await browser.newContext({ locale: 'ko-KR', colorScheme: 'light', ...options })
      await ctx.route('https://docs.google.com/**', (route) => {
        const name = FILES[new URL(route.request().url()).searchParams.get('gid')]
        const body = readFileSync(new URL(`./fixtures/1256/${name}.csv`, import.meta.url), 'utf8')
        return route.fulfill({ body, contentType: 'text/csv; charset=utf-8', headers: { 'access-control-allow-origin': '*' } })
      })
      return ctx
    },
    async close() {
      await browser.close()
      await server.close()
    },
  }
}
