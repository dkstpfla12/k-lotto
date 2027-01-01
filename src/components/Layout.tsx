import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDataState } from '../data/DataContext'
import { notifyNav } from '../lib/embed'
import { useTheme } from '../lib/theme'

export const MENU = [
  { to: '/sum', label: '회차별 합계' },
  { to: '/freq', label: '번호별 빈도' },
  { to: '/gap', label: '미출현 분석' },
  { to: '/pattern', label: '패턴 분석' },
  { to: '/mine', label: '내 번호 분석' },
  { to: '/pick', label: '내 번호 추천' },
  { to: '/draw', label: '회차별 조회' },
]

function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

function SearchForm({ latestNo, open }: { latestNo: number | null; open: boolean }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [bad, setBad] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(q.trim())
    if (!Number.isInteger(n) || n < 1 || (latestNo !== null && n > latestNo)) {
      setBad(true)
      return
    }
    setQ('')
    navigate(`/draw?no=${n}`)
  }
  return (
    <form id="site-search" className={`search ${open ? 'open' : ''}`} role="search" onSubmit={submit}>
      <SearchIcon />
      <input
        ref={input}
        type="text"
        inputMode="numeric"
        placeholder={`회차 검색${latestNo ? ` (예: ${latestNo})` : ''}`}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setBad(false)
        }}
        aria-label="회차 검색"
        aria-invalid={bad}
        aria-describedby="search-hint"
      />
      <span id="search-hint" className={bad ? 'search-error' : 'sr-only'} role={bad ? 'alert' : undefined}>
        1부터 {latestNo ?? ''} 사이의 회차 번호를 입력하세요.
      </span>
    </form>
  )
}

export default function Layout() {
  const { state, retry } = useDataState()
  const { theme, toggle } = useTheme()
  const data = state.status === 'ready' ? state.data : null
  const latestNo = data ? data.draws[data.draws.length - 1].draw_no : null
  const [searchOpen, setSearchOpen] = useState(false)
  const nav = useRef<HTMLElement>(null)
  const loc = useLocation()
  const lastPath = useRef(loc.pathname)
  useEffect(() => {
    setSearchOpen(false)
  }, [loc.pathname, loc.search])
  // 화면을 옮기면 맨 위에서 시작하고, 가로로 스크롤되는 메뉴는 현재 항목이 보이게 한다
  useEffect(() => {
    window.scrollTo(0, 0)
    if (lastPath.current !== loc.pathname) notifyNav()
    lastPath.current = loc.pathname
    const box = nav.current
    const on = box?.querySelector<HTMLElement>('.active')
    if (box) box.scrollLeft = on ? on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2 : 0
  }, [loc.pathname])

  return (
    <div className="site">
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        본문으로 바로가기
      </a>
      <header className="header">
        <div className="header-in">
          <Link to="/" className="logo" aria-label="K 로또 통계 홈">
            <span className="logo-mark" aria-hidden="true">
              K
            </span>
            <span>K 로또 통계</span>
          </Link>
          <nav aria-label="주 메뉴" className="nav" ref={nav}>
            {MENU.map((m) => (
              <NavLink key={m.to} to={m.to}>
                {m.label}
              </NavLink>
            ))}
          </nav>
          <SearchForm latestNo={latestNo} open={searchOpen} />
          <button type="button" className="icon-btn search-btn" aria-label="회차 검색" aria-expanded={searchOpen} aria-controls="site-search" onClick={() => setSearchOpen((v) => !v)}>
            <SearchIcon size={20} />
          </button>
          <button type="button" className="icon-btn theme-btn" aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'} onClick={toggle}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {theme === 'dark' ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </>
              ) : (
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              )}
            </svg>
          </button>
        </div>
      </header>

      <main id="main" className="page" tabIndex={-1}>
        {state.status === 'loading' && (
          <div className="state" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p className="sub">데이터를 불러오는 중입니다.</p>
          </div>
        )}
        {state.status === 'error' && (
          <div className="state" role="alert">
            <h1 className="h2">데이터를 불러오지 못했습니다</h1>
            <p className="sub">{state.message}</p>
            <p className="sub">네트워크 상태를 확인한 뒤 다시 시도해 주세요.</p>
            <button type="button" className="btn primary" onClick={retry}>
              다시 시도
            </button>
          </div>
        )}
        {state.status === 'ready' && <Outlet />}
      </main>

      <footer className="footer">
        <div className="footer-in">
          <div>
            <p className="lead">과거 통계일 뿐, 다음 회차 당첨 확률과는 무관합니다. 매 회차 추첨은 서로 독립입니다.</p>
            <p>데이터: 동행복권 추첨 결과 · 오락·통계 목적이며 구매를 권유하지 않습니다.</p>
          </div>
          <span className="copy">© K 로또 통계</span>
        </div>
      </footer>
    </div>
  )
}
