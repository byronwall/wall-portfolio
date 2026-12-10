'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { MARK, canvasMeasure, fit, type Kind, type RuleId } from './middle-truncation'
import styles from './middle-truncation-explorer.module.css'

type Sample = { kind: Kind; label: string; value: string }

const SAMPLES: Sample[] = [
  { kind: 'path', label: 'File path', value: 'client/src/components/CodeModal/CodeModalHeader.tsx' },
  { kind: 'versions', label: 'Versioned file', value: 'Q4-board-deck-final-v4-notes.pdf' },
  { kind: 'hash', label: 'Commit hash', value: '2eeea84d004d63b7cfe820af8230e84215641f75' },
  { kind: 'branch', label: 'Git branch', value: 'claude/intent-settings-reference-98fefa' },
  { kind: 'url', label: 'URL', value: 'https://github.com/byronwall/plan-viewer/blob/main/public/activity.js' },
  { kind: 'email', label: 'Email', value: 'release-notifications-bot@example.com' },
  {
    kind: 'prose',
    label: 'Prose',
    value: 'Middle truncation nearly always looks nicer. Probably need to get some durable/repeatable ways to implement this.',
  },
]

const PATHS: Sample[] = [
  'client/src/viz/treemap/components/TreemapTooltip.tsx',
  'client/src/viz/treemap/components/TreemapTooltip.test.ts',
  'client/src/viz/treemap/hooks/useTreemapTooltip.ts',
  'client/src/components/CodeModal/CodeModalHeader.tsx',
  'client/src/changelens/panel/ReviewBuckets.tsx',
  '.github/workflows/pages.yml',
].map(value => ({ kind: 'path', label: value.startsWith('.github') ? 'plan-viewer' : 'srcly', value }))

const RULE_NAMES: Record<RuleId, string> = {
  end: 'End',
  start: 'Start',
  middle: 'Middle',
  type: 'Rule for the type',
  folders: 'Whole folders',
  initials: 'Folder initials',
  folderMiddle: 'Folders, then name',
}

const TABS: Record<View, RuleId[]> = {
  rules: ['end', 'start', 'middle', 'type'],
  compare: [],
  paths: ['folders', 'initials', 'folderMiddle', 'middle', 'end'],
}

type View = 'rules' | 'compare' | 'paths'
type Row = { key: string; tag: string; group?: string; value: string; kind: Kind; rule: RuleId }

function rowsFor(view: View, rule: RuleId): Row[] {
  if (view === 'paths') return PATHS.map(s => ({ key: s.value, tag: s.label, value: s.value, kind: 'path', rule }))
  if (view === 'rules') return SAMPLES.map(s => ({ key: s.kind, tag: s.label, value: s.value, kind: s.kind, rule }))
  return SAMPLES.flatMap(s =>
    (['end', 'middle', 'type'] as RuleId[]).map((r, i) => ({
      key: s.kind + r,
      tag: r === 'type' ? 'rule' : RULE_NAMES[r].toLowerCase(),
      group: i === 0 ? s.label : undefined,
      value: s.value,
      kind: s.kind,
      rule: r,
    })),
  )
}

/** The computed font as a canvas font string. */
function fontOf(el: Element) {
  const cs = getComputedStyle(el)
  return cs.font || `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} / ${cs.lineHeight} ${cs.fontFamily}`
}

/**
 * One label. It measures its own box, so it works wherever the parent sets the width.
 * The full value stays in the DOM for screen readers, the tooltip and the copy handler.
 */
export function TruncLabel({ value, kind, rule, fontKey }: { value: string; kind: Kind; rule: RuleId; fontKey?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number | null>(null)
  const [shown, setShown] = useState<string | null>(null)

  useLayoutEffect(() => {
    const el = ref.current!
    // The observer runs after layout and before paint, so no uncut frame shows.
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (width === null) return
    setShown(fit(value, kind, rule, width, canvasMeasure(fontOf(ref.current!))))
  }, [value, kind, rule, width, fontKey])

  const pieces = (shown ?? value).split(MARK)
  return (
    <span ref={ref} className={styles.label} data-full={value} data-pending={shown === null || undefined} title={value}>
      <span className={styles.sr}>{value}</span>
      <span className={styles.vis} aria-hidden="true">
        {pieces.map((p, i) => (
          <span key={i}>
            {i > 0 && <span className={styles.mark}>{MARK}</span>}
            {p}
          </span>
        ))}
      </span>
    </span>
  )
}

/**
 * Copy returns whole values. A selection inside one label copies that label's full value; a selection
 * across rows copies each label it touches in full, with the rest of the selected text around them.
 */
function wholeText(range: Range): string {
  const labelOf = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest('[data-full]')
  const one = labelOf(range.commonAncestorContainer)
  if (one) return one.getAttribute('data-full') ?? ''
  const frag = range.cloneContents()
  frag.querySelectorAll('[data-full]').forEach(el => (el.textContent = el.getAttribute('data-full')))
  frag.querySelectorAll('[data-copy-skip]').forEach(el => el.remove())
  // innerText needs layout to turn rows into lines, so lay the copy out off screen.
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:-99999px;top:0;width:2000px'
  box.className = styles.copyBox
  box.append(frag)
  document.body.append(box)
  const text = box.innerText
  box.remove()
  return text.trim()
}

const BENCH_ROWS = 1000

// MDX passes props as strings (it strips `{...}` expressions), so the width comes in as text.
export function TruncationExplorer({ view = 'rules', initialWidth = '250' }: { view?: View; initialWidth?: string }) {
  const [rule, setRule] = useState<RuleId>(view === 'paths' ? 'folders' : 'type')
  const [width, setWidth] = useState(Number(initialWidth) || 250)
  const [maxWidth, setMaxWidth] = useState(640)
  const [colored, setColored] = useState(true)
  const [mono, setMono] = useState(true)
  const [copied, setCopied] = useState<string | null>(null)
  const [bench, setBench] = useState<string | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const MIN = 48

  // The frame can be as wide as the stage allows.
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const stage = stageRef.current!
      const frame = frameRef.current!
      const room = stage.getBoundingClientRect().right - frame.getBoundingClientRect().left - 14
      setMaxWidth(Math.max(MIN, Math.floor(room)))
    })
    ro.observe(stageRef.current!)
    return () => ro.disconnect()
  }, [])
  const shownWidth = Math.min(width, maxWidth)

  const drag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const left = frameRef.current!.getBoundingClientRect().left
    const move = (ev: PointerEvent) => setWidth(Math.max(MIN, Math.round(ev.clientX - left)))
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }, [])

  const onCopy = (e: ReactClipboardEvent<HTMLDivElement>) => {
    const sel = getSelection()
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return
    const text = wholeText(sel.getRangeAt(0))
    e.clipboardData.setData('text/plain', text)
    e.preventDefault()
    setCopied(text)
  }

  const runBench = () => {
    const measure = canvasMeasure(fontOf(frameRef.current!.querySelector('[data-full]')!))
    // Each value is unique, so the width cache does not help.
    const values = Array.from({ length: BENCH_ROWS }, (_, i) => {
      const s = SAMPLES[i % SAMPLES.length]
      return { ...s, value: s.value.replace(/(.{6})/, `$1${i}`) }
    })
    const t0 = performance.now()
    for (const s of values) fit(s.value, s.kind, rule, shownWidth, measure)
    setBench(`${BENCH_ROWS.toLocaleString()} values fit in ${(performance.now() - t0).toFixed(1)} ms`)
  }

  const rows = rowsFor(view, rule)
  const tabs = TABS[view]
  const fontKey = mono ? 'mono' : 'sans'

  return (
    <div className={styles.shell} data-colored={colored || undefined} data-font={fontKey} onCopy={onCopy}>
      <div className={styles.controls}>
        {tabs.length > 0 && (
          <div className={styles.tabs} role="radiogroup" aria-label="Cut rule">
            {tabs.map(r => (
              <button key={r} type="button" role="radio" aria-checked={rule === r} className={styles.tab} onClick={() => setRule(r)}>
                {RULE_NAMES[r]}
              </button>
            ))}
          </div>
        )}
        <label className={styles.width}>
          <span>Width</span>
          <input
            type="range"
            min={MIN}
            max={maxWidth}
            value={shownWidth}
            onChange={e => setWidth(Number(e.target.value))}
            aria-label="Label width in pixels"
          />
          <output>{shownWidth} px</output>
        </label>
        <div className={styles.toggles}>
          <label>
            <input type="checkbox" checked={colored} onChange={e => setColored(e.target.checked)} /> Color the …
          </label>
          <label>
            <input type="checkbox" checked={mono} onChange={e => setMono(e.target.checked)} /> Mono
          </label>
        </div>
      </div>

      <div className={styles.stage} ref={stageRef}>
        <div className={styles.tags} data-copy-skip aria-hidden="true">
          {rows.map(r => (
            <div key={r.key} className={styles.tagRow} data-group={r.group ? '' : undefined}>
              {r.group && <b>{r.group}</b>}
              <span>{r.tag}</span>
            </div>
          ))}
        </div>
        <div className={styles.frame} ref={frameRef} style={{ width: shownWidth }}>
          {rows.map(r => (
            <div key={r.key} className={styles.row} data-group={r.group ? '' : undefined}>
              <TruncLabel value={r.value} kind={r.kind} rule={r.rule} fontKey={fontKey} />
            </div>
          ))}
          <div
            className={styles.handle}
            data-copy-skip
            role="slider"
            tabIndex={0}
            aria-label="Drag to change the width"
            aria-valuemin={MIN}
            aria-valuemax={maxWidth}
            aria-valuenow={shownWidth}
            onPointerDown={drag}
            onKeyDown={e => {
              const step = e.shiftKey ? 32 : 8
              if (e.key === 'ArrowLeft') setWidth(Math.max(MIN, shownWidth - step))
              else if (e.key === 'ArrowRight') setWidth(Math.min(maxWidth, shownWidth + step))
              else return
              e.preventDefault()
            }}
          />
        </div>
      </div>

      <div className={styles.foot}>
        <span className={styles.copyOut}>
          {copied === null ? (
            'Select some rows and copy: what lands on the clipboard shows here.'
          ) : (
            <>
              Copied <code>{copied}</code>
            </>
          )}
        </span>
        {view === 'rules' && (
          <span className={styles.bench}>
            <button type="button" className={styles.tab} onClick={runBench}>
              Fit {BENCH_ROWS.toLocaleString()} values
            </button>
            {bench && <span>{bench}</span>}
          </span>
        )}
      </div>
    </div>
  )
}

/** CSS `direction: rtl` cuts at the start, but it also moves the leading dot to the other end. */
export function RtlPitfall() {
  const path = '.github/workflows/pages.yml'
  return (
    <div className={styles.shell}>
      <div className={styles.rtlGrid}>
        <span className={styles.rtlTag}>direction: rtl</span>
        <span className={styles.rtl}>{path}</span>
        <span className={styles.rtlTag}>rtl + &lt;bdi&gt;</span>
        <span className={styles.rtl}>
          <bdi>{path}</bdi>
        </span>
        <span className={styles.rtlTag}>rtl, wide box</span>
        <span className={`${styles.rtl} ${styles.rtlWide}`}>{path}</span>
      </div>
    </div>
  )
}
