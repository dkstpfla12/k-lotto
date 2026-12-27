import { useCallback, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'klotto-theme'

/** index.html의 인라인 스크립트가 첫 렌더 전에 정한 값을 읽고, 버튼으로 바꾼 값은 저장한다 */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'))
  const toggle = useCallback(() => {
    const next: Theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#16181d' : '#ffffff')
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // 저장이 막혀 있어도 이번 방문 동안은 전환된 상태로 동작한다
    }
    setTheme(next)
  }, [])
  return { theme, toggle }
}
