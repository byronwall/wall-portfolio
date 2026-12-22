'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import './soccer-journey.css'

const mapUrl = '/tools/soccer-journey.html'

export function SoccerJourney({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => guide(ref.current!), [])
  return (
    <section id="walkthrough" className="not-prose" ref={ref}>
      <figure id="journey">
        <figcaption>
          <span id="cue">Coach Companion · Full map</span>
          <button id="focus" type="button">
            Explore
          </button>
          <a href={mapUrl} target="_blank" rel="noopener">
            Open full size ↗
          </a>
        </figcaption>
        <div className="viewport">
          <iframe title="srcly Journeys — Coach Companion" src={mapUrl} />
          <div id="mark" hidden />
          <aside id="inset" inert aria-hidden="true">
            <span />
            <div>
              <iframe title="Map overview" tabIndex={-1} src={mapUrl} />
              <i className="bounds" />
            </div>
          </aside>
        </div>
      </figure>
      <div className="story">{children}</div>
    </section>
  )
}

function guide(root: HTMLElement) {
  const controller = new AbortController()
  const { signal } = controller
  const frame = root.querySelector('#journey iframe') as HTMLIFrameElement
  const viewport = frame.parentElement!
  const links = Array.from(
    root.querySelectorAll<HTMLAnchorElement>('.story a[data-mode]'),
  )
  const stacked = matchMedia('(max-width:1050px)')
  const mark = root.querySelector('#mark') as HTMLElement
  const toggle = root.querySelector('#focus') as HTMLButtonElement
  const cue = root.querySelector('#cue') as HTMLElement
  const labels: Record<string, string> = {
    fall: 'Reuse the fall file',
    active: 'Who drops out?',
    player: 'Add a player',
    game: 'Fall and winter together',
    generate: 'Fall minutes count',
    estimate: 'Why 70%?',
    wrong: 'The wrong result',
    name: 'No way to rename it',
    season: 'Start a new season',
    returning: 'Keep returning players',
    empty: 'No games yet',
    winter: 'Zero minutes',
    compare: 'Compare both paths',
    build: '5 new screens, 9 changes',
  }
  function spotlight() {
    const { mode, path, step, cue: key } = current!.dataset
    const doc = frame.contentDocument!
    const detail = '[data-journey-detail="' + path + ':' + step + '"] '
    let selector = detail + '.jr-sd-do, ' + detail + '.jr-sd-see'
    if (mode === 'graph') selector = '[data-journey-path="' + path + '"]'
    if (mode === 'build')
      selector = '[data-journey-build-view="all"] [data-journey-build-head]'
    if (key === 'estimate' || key === 'wrong')
      selector = detail + '.jr-sd-rows dd:first-of-type'
    if (key === 'name')
      selector = detail + '[data-journey-step-break] p:first-child'
    if (key === 'compare')
      selector = '[data-journey-lane-name], .jr-lane .jr-odds'
    const targets = Array.from(doc.querySelectorAll(selector))
    if (!targets.length) return null
    const boxes = targets.map((el) => {
      if (!el.matches('p,dd')) return el.getBoundingClientRect()
      const range = doc.createRange()
      range.selectNodeContents(el)
      return range.getBoundingClientRect()
    })
    const x = Math.min(...boxes.map((r) => r.left)) - 6
    const y = Math.min(...boxes.map((r) => r.top)) - 6
    const w = Math.max(...boxes.map((r) => r.right)) - x + 6
    const h = Math.max(...boxes.map((r) => r.bottom)) - y + 6
    const W = viewport.clientWidth,
      H = viewport.clientHeight
    const room = inset.offsetHeight + 48
    const scale = Math.min(
      1.65,
      (W - 30) / w,
      Math.max(H * 0.42, H - 2 * room) / h,
    )
    const pan = (size, full, mid) =>
      Math.min(12, Math.max(size - full * scale - 12, size / 2 - mid * scale))
    const dx = pan(W, frame.offsetWidth, x + w / 2)
    const dy = pan(H, frame.offsetHeight, y + h / 2)
    return { x, y, w, h, dx, dy, scale }
  }
  const inset = root.querySelector('#inset') as HTMLElement
  const miniature = inset.querySelector('iframe') as HTMLIFrameElement
  const bounds = inset.querySelector('.bounds') as HTMLElement
  const viewTitle = inset.querySelector('span') as HTMLElement
  const viewNames: Record<string, string> = {
    graph: 'Graph',
    steps: 'Scenarios',
    build: 'Build',
  }

  // Render the same srcly view at the same layout width, then scale it down.
  function sizeInset() {
    const w = frame.offsetWidth,
      h = frame.offsetHeight
    inset.style.width = ''
    const factor = Math.min(
      inset.clientWidth / w,
      (viewport.clientHeight * 0.21) / h,
    )
    inset.style.width = w * factor + 'px'
    inset.style.height = h * factor + 'px'
    Object.assign(miniature.style, {
      width: w + 'px',
      height: h + 'px',
      transform: 'scale(' + factor + ')',
    })
  }
  function locate(dx, dy, scale, w, h, W, H) {
    // Invert the main view's transform and clip away its outer margins.
    const left = Math.max(0, -dx / (scale * w))
    const top = Math.max(0, -dy / (scale * h))
    const right = Math.min(1, (W - dx) / (scale * w))
    const bottom = Math.min(1, (H - dy) / (scale * h))
    Object.assign(bounds.style, {
      left: left * 100 + '%',
      top: top * 100 + '%',
      width: (right - left) * 100 + '%',
      height: (bottom - top) * 100 + '%',
    })
    const cropped = 1 - (right - left) * (bottom - top)
    inset.style.opacity = String(Math.min(1, cropped * 5))
    const low =
      target &&
      target.y * scale + dy + target.h * scale > H - inset.offsetHeight - 32
    inset.classList.toggle('above', Boolean(low))
  }
  function sendSelection(surface: HTMLIFrameElement, data: DOMStringMap) {
    const doc = surface.contentDocument
    if (!doc || !surface.contentWindow) return
    if (
      !doc.querySelector(
        '[data-journey-detail="' + data.path + ':' + data.step + '"]',
      )
    ) {
      doc.querySelector('.jr-lanes')?.scrollTo(0, 0)
      doc.querySelector('.jr-band')?.scrollTo(0, 0)
    }
    surface.contentWindow.dispatchEvent(
      new CustomEvent('article-step', { detail: { ...data } }),
    )
  }
  miniature.onload = () =>
    sendSelection(miniature, (current || links[0]).dataset)

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ease = (t) => t * t * (3 - 2 * t)
  let current: HTMLAnchorElement | null | undefined,
    target: ReturnType<typeof spotlight> = null,
    pending = 0,
    guided = true
  let blend = 0,
    betweenSteps = false

  // Both sides of a view change meet at the same full-frame transform.
  // Within Scenarios, pull back only as far as the two lanes.
  function paint() {
    const W = viewport.clientWidth,
      H = viewport.clientHeight
    const w = frame.offsetWidth,
      h = frame.offsetHeight
    const fit = Math.min(W / w, H / h)
    const wide = betweenSteps
      ? Math.max(fit, Math.min(1.18, W / 690, H / 565))
      : fit
    const mix = (a, b) => (target ? a + (b - a) * blend : a)
    const scale = mix(wide, target?.scale ?? wide)
    const dx = mix((W - w * wide) / 2, target?.dx ?? 0)
    const dy = mix((H - h * wide) / 2, target?.dy ?? 0)
    frame.style.transform =
      'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')'
    locate(dx, dy, scale, w, h, W, H)
    mark.hidden = !target || blend <= 0.55
    if (!target || mark.hidden) return
    Object.assign(mark.style, {
      left: target.x * scale + dx + 'px',
      top: target.y * scale + dy + 'px',
      width: target.w * scale + 'px',
      height: target.h * scale + 'px',
      opacity: ease((blend - 0.55) / 0.45),
    })
  }
  function select(link: HTMLAnchorElement | null) {
    cancelAnimationFrame(pending)
    current?.removeAttribute('aria-current')
    current = link
    target = null
    if (link) link.setAttribute('aria-current', 'step')
    toggle.textContent = link ? 'Zoom out' : 'Explore'
    cue.textContent = link
      ? labels[link.dataset.cue!]
      : 'Coach Companion · Full map'
    const data = (link || links[0]).dataset
    viewTitle.textContent = viewNames[data.mode!]
    sendSelection(frame, data)
    sendSelection(miniature, data)
    if (!link) return
    function measure(tries) {
      target = spotlight()
      if (target) paint()
      else if (tries) pending = requestAnimationFrame(() => measure(tries - 1))
    }
    measure(30)
    if (target) pending = requestAnimationFrame(() => measure(2))
  }
  function follow() {
    if (!guided) return
    const line = innerHeight * (stacked.matches ? 0.72 : 0.41)
    const offsets = links.map((a) => a.getBoundingClientRect().top - line)
    const index = offsets.findIndex((y) => y > 0)
    const next = links[index]
    const prev = index < 0 ? links.at(-1) : links[index - 1]
    // Finish at the reading line. Leave long paragraphs still until the next cue approaches.
    const distance = Math.min(
      innerHeight * (stacked.matches ? 0.28 : 0.42),
      index > 0 ? (offsets[index] - offsets[index - 1]) * 0.76 : Infinity,
    )
    // Keep the overview at the article anchor, even on tall screens.
    const span =
      index === 0
        ? Math.max(
            1,
            Math.min(
              distance,
              offsets[0] - root.getBoundingClientRect().top - 24,
            ),
          )
        : distance
    const t = next ? Math.max(0, 1 - offsets[index] / span) : 1
    let link: HTMLAnchorElement | null = prev || null
    betweenSteps = false
    blend = 1
    if (reduced.matches) {
      blend = prev ? 1 : 0
    } else if (!prev) {
      link = t > 0 ? next : null
      blend = ease(t)
    } else if (next) {
      link = t < 0.5 ? prev : next
      betweenSteps =
        prev.dataset.mode === 'steps' && next.dataset.mode === 'steps'
      blend = ease(Math.abs(2 * t - 1))
    }
    if (current !== link) select(link)
    paint()
  }
  function layout() {
    cancelAnimationFrame(pending)
    viewport.classList.toggle('guided', guided)
    frame.style.setProperty(
      'zoom',
      guided
        ? '1'
        : String(Math.max(0.75, Math.min(1, viewport.clientWidth / 982))),
    )
    if (!guided) {
      frame.style.transform = ''
      mark.hidden = true
      toggle.textContent = 'Follow story'
      cue.textContent = 'Explore the map'
      return
    }
    viewport.scrollTo(0, 0)
    sizeInset()
    current?.removeAttribute('aria-current')
    current = undefined
    follow()
  }
  toggle.onclick = () => {
    guided = !guided
    layout()
  }
  for (const link of links)
    link.addEventListener(
      'click',
      (event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
          return
        event.preventDefault()
        window.scrollBy(
          0,
          link.getBoundingClientRect().top -
            innerHeight * (stacked.matches ? 0.72 : 0.41) +
            1,
        )
        guided = true
        layout()
      },
      { signal },
    )
  function connect() {
    function clearHighlight() {
      cancelAnimationFrame(pending)
      target = null
      inset.style.opacity = '0'
      mark.hidden = true
      current?.removeAttribute('aria-current')
      current = undefined
    }
    frame.contentDocument?.addEventListener('pointerdown', clearHighlight, {
      signal,
    })
    frame.contentDocument?.addEventListener('keydown', clearHighlight, {
      signal,
    })
    layout()
  }
  const header = document.querySelector('.site-header')
  const observer = new ResizeObserver(() => {
    root.style.setProperty(
      '--journey-top',
      (header?.clientHeight ?? 62) + 6 + 'px',
    )
    layout()
  })
  if (header) observer.observe(header)
  frame.onload = connect
  window.addEventListener('resize', layout, { signal })
  reduced.addEventListener('change', layout, { signal })
  window.addEventListener('scroll', follow, { passive: true, signal })
  connect()

  return () => {
    observer.disconnect()
    controller.abort()
    cancelAnimationFrame(pending)
    frame.onload = null
    miniature.onload = null
    toggle.onclick = null
  }
}
