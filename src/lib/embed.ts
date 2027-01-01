/**
 * 블로그 글 안의 iframe으로 열렸을 때만 동작하는 연결 코드.
 * 바깥 글과 주고받는 메시지: klotto:height(내용 높이), klotto:nav(화면 이동), klotto:host(글 주소, 바깥 → 안)
 */
const embedded = window.parent !== window
let hostUrl: string | null = null

const post = (msg: object) => window.parent.postMessage(msg, '*')

/** 공유 링크의 기준 주소. 블로그 안에서는 글 주소, 단독으로 열면 이 사이트 주소 */
export const shareBase = () => hostUrl ?? `${location.origin}${location.pathname}`

export function notifyNav() {
  if (embedded) post({ type: 'klotto:nav' })
}

export function startEmbed() {
  if (!embedded) return
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.data?.type !== 'klotto:host' || typeof e.data.url !== 'string') return
    // 글이 높이를 맞춰 주고 있다는 뜻이므로 스크롤바를 숨긴다(app.css). 스크롤바 폭 때문에 높이가 모자라게 계산되는 것을 막는다
    document.documentElement.dataset.embed = 'sized'
    // 보낸 페이지 자신의 주소만 받는다
    if (e.data.url.startsWith(`${e.origin}/`)) hostUrl = e.data.url.split('#')[0]
  })
  const root = document.getElementById('root')!
  const send = () => post({ type: 'klotto:height', height: Math.ceil(root.getBoundingClientRect().height) })
  new ResizeObserver(send).observe(root)
  send()
}
