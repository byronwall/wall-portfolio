// Middle truncation engine for the TASK-0137 post: measure with canvas, cut with a rule.
//
// A rule splits a value into parts. Each part says when it gives up width (`give`, 1 first,
// 0 never), how many characters it holds on to (`keep`), and how it shrinks (`at`):
//   middle / end / start  cut characters there and put one `…` in their place
//   collapse              all or nothing: the whole part becomes one `…`
//   drop                  all or nothing: the part disappears without a mark
//   initial               all or nothing: the part keeps its first character (fish shell style)
//   word                  like end, but backs up to a space
// The fit squeezes parts in `give` order. Each one shrinks only as far as it must. If every
// part is at its floor and the text is still too wide, the whole string gets a plain middle cut.

export const MARK = '…'

export type Measure = (text: string) => number
type At = 'middle' | 'end' | 'start' | 'collapse' | 'drop' | 'initial' | 'word'
type Part = { text: string; give: number; keep: number; at: At }

const part = (text: string, give = 0, keep = 0, at: At = 'middle'): Part => ({ text, give, keep, at })

/** The part with `left` of its characters still visible. */
function cut({ text, at }: Part, left: number): string {
  if (left >= text.length) return text
  if (at === 'drop') return ''
  if (at === 'collapse') return MARK
  if (at === 'initial') return text.slice(0, 1)
  if (at === 'end') return text.slice(0, left) + MARK
  if (at === 'start') return MARK + text.slice(text.length - left)
  if (at === 'word') {
    const space = text.lastIndexOf(' ', left)
    return text.slice(0, space > left / 2 ? space : left).trimEnd() + MARK
  }
  const head = Math.ceil(left / 2)
  return text.slice(0, head) + MARK + text.slice(text.length - (left - head))
}

// Two marks with only a slash or nothing between them read as one gap.
const join = (parts: Part[], left: number[]) =>
  parts
    .map((p, i) => cut(p, left[i]))
    .join('')
    .replace(/…(\/…)+/g, MARK)
    .replace(/……+/g, MARK)

const allOrNothing = (at: At) => at === 'collapse' || at === 'drop' || at === 'initial'

/** Plain middle cut by width: the most characters that fit, split evenly around one `…`. */
export function fitMiddle(text: string, max: number, measure: Measure): string {
  if (measure(text) <= max) return text
  let lo = 0
  let hi = text.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (measure(cut(part(text), mid)) <= max) lo = mid
    else hi = mid - 1
  }
  return cut(part(text), lo)
}

export function fitParts(parts: Part[], max: number, measure: Measure): string {
  const left = parts.map(p => p.text.length)
  const fits = () => measure(join(parts, left)) <= max
  if (fits()) return join(parts, left)
  const order = parts
    .map((_, i) => i)
    .filter(i => parts[i].give)
    .sort((a, b) => parts[a].give - parts[b].give)
  for (const i of order) {
    const p = parts[i]
    const floor = allOrNothing(p.at) ? 0 : Math.min(p.keep, p.text.length)
    left[i] = floor
    if (!fits()) continue // at its floor and still too wide: the next part gives
    // Give back as many characters as still fit.
    let lo = floor
    let hi = allOrNothing(p.at) ? floor : p.text.length - 1
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      left[i] = mid
      if (fits()) lo = mid
      else hi = mid - 1
    }
    left[i] = lo
    return join(parts, left)
  }
  // Every part is at its floor. A cut that lands next to an existing mark merges with it.
  return fitMiddle(join(parts, left), max, measure).replace(/……+/g, MARK)
}

// ---------- rules ----------

export type Kind = 'path' | 'versions' | 'hash' | 'branch' | 'url' | 'email' | 'prose'
export type RuleId = 'end' | 'start' | 'middle' | 'type' | 'folders' | 'initials' | 'folderMiddle'

const lastSlash = (s: string) => s.lastIndexOf('/') + 1

/** The file name: the stem gives from its middle; the extension and 3 characters before it stay. */
function nameParts(name: string, give: number): Part[] {
  const dot = name.lastIndexOf('.')
  const tail = dot > 0 ? name.length - dot + 3 : 4
  if (name.length <= tail + 4) return [part(name)]
  return [part(name.slice(0, -tail), give, 4), part(name.slice(-tail))]
}

/** Folders give first, then the file name. `style` says how a folder shrinks. */
function pathParts(s: string, style: 'collapse' | 'initial' | 'middle'): Part[] {
  const dirs = s.slice(0, lastSlash(s)).split('/').filter(Boolean)
  const name = s.slice(lastSlash(s))
  if (style === 'middle') {
    const dir = s.slice(0, lastSlash(s))
    return [part(dir.slice(0, -1), 1, 0), part(dir ? '/' : ''), ...nameParts(name, 2)]
  }
  // Whole folders: the inner ones go first, so the root and the nearest folder stay longest.
  // Initials: left to right, the way fish shortens a path.
  const order = dirs.map((_, i) => i)
  if (style === 'collapse') order.sort((a, b) => dist(a, dirs.length) - dist(b, dirs.length))
  const give = new Map(order.map((d, rank) => [d, rank + 1]))
  return [
    ...dirs.flatMap((d, i) => [part(d, give.get(i), 0, style), part('/')]),
    ...nameParts(name, dirs.length + 1),
  ]
}
// Distance from the edges: folder 0 and the last folder are farthest from the middle.
const dist = (i: number, n: number) => -Math.min(i, n - 1 - i) * 100 + i

const typeRules: Record<Kind, (s: string) => Part[]> = {
  path: s => pathParts(s, 'collapse'),
  // The name before the version gives first, from its end, then the note after the version.
  // The version and the extension never give.
  versions: s => {
    const m = s.match(/^(.*?)(-v\d+)(.*?)(\.[^.]*)?$/)
    if (!m) return [part(s, 1, 4)]
    const [, base, version, note, ext = ''] = m
    return [part(base.slice(0, 6), 3, 2, 'end'), part(base.slice(6), 1, 0, 'end'), part(version), part(note, 2, 0), part(ext)]
  },
  // All or 7…4. A hash with 19 characters tells you nothing that 11 do not.
  hash: s => [part(s.slice(0, 7)), part(s.slice(7, -4), 1, 0, 'collapse'), part(s.slice(-4))],
  // The agent or user prefix goes first, silently; then the middle of the topic.
  branch: s => {
    const i = s.indexOf('/') + 1
    return [part(s.slice(0, i), 1, 0, 'drop'), part(s.slice(i), 2, 8)]
  },
  url: s => {
    let u: URL
    try {
      u = new URL(s)
    } catch {
      return [part(s, 1, 4)]
    }
    const path = u.pathname
    const seg = path.slice(Math.max(lastSlash(path) - 1, 0))
    // The scheme goes, then the folders, then the end of the host, then the last segment.
    return [
      part(u.protocol + '//', 1, 0, 'drop'),
      part(u.host.replace(/^www\./, ''), 3, 4, 'end'),
      part(path.slice(0, path.length - seg.length), 2, 0, 'middle'),
      part(seg + u.search + u.hash, 4, 8, 'middle'),
    ]
  },
  // The name gives from its middle; the domain is cut last, from its end.
  email: s => {
    const i = s.indexOf('@')
    return i < 0 ? [part(s, 1, 4)] : [part(s.slice(0, i), 1, 3), part(s.slice(i), 2, 4, 'end')]
  },
  prose: s => [part(s, 1, 0, 'word')],
}

export function fit(value: string, kind: Kind, rule: RuleId, max: number, measure: Measure): string {
  if (rule === 'middle') return fitMiddle(value, max, measure)
  if (rule === 'end') return fitParts([part(value, 1, 0, 'end')], max, measure)
  if (rule === 'start') return fitParts([part(value, 1, 0, 'start')], max, measure)
  if (rule === 'folders') return fitParts(pathParts(value, 'collapse'), max, measure)
  if (rule === 'initials') return fitParts(pathParts(value, 'initial'), max, measure)
  if (rule === 'folderMiddle') return fitParts(pathParts(value, 'middle'), max, measure)
  return fitParts(typeRules[kind](value), max, measure)
}

// ---------- canvas measure ----------

let ctx: CanvasRenderingContext2D | null = null
const widths = new Map<string, number>()

/** A measure for one CSS font string. Widths are cached, since a fit measures the same text often. */
export function canvasMeasure(font: string): Measure {
  ctx ??= document.createElement('canvas').getContext('2d')
  return text => {
    const key = font + '\u0000' + text
    let w = widths.get(key)
    if (w === undefined) {
      if (widths.size > 50_000) widths.clear()
      ctx!.font = font
      w = ctx!.measureText(text).width
      widths.set(key, w)
    }
    return w
  }
}
