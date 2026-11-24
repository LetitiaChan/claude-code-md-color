// Pure markdown splitting for md-color: no engine calls, so tests can hit it directly.

export type Span = { text: string; bold: boolean; code: boolean }

export type ListItem = { indent: number; marker: string; lines: string[] }

export type Block =
  | { kind: 'md'; text: string }
  | { kind: 'para'; lines: string[] }
  | { kind: 'list'; items: ListItem[] }

const FENCE = /^\s*(`{3,}|~{3,})/
const HEADING = /^\s{0,3}#{1,6}\s/
const QUOTE = /^\s{0,3}>/
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/
const TABLE = /^\s*\|/
const LIST = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/
const LINK = /\]\(|<https?:|<\/?[a-zA-Z][^>]*>/

/**
 * Whether a line carries markup this plugin does not draw (links, html,
 * italics, strikethrough, bare urls, entities): such a block goes back to
 * the engine's renderer whole. Code spans, escapes and `**` are taken out
 * first, so what is inside code never counts.
 */
export function needsNative(s: string): boolean {
  const bare = s
    .replace(/(`+)[\s\S]*?\1/g, '')
    .replace(/\\./g, '')
    .replace(/\*\*/g, '')

  return (
    LINK.test(bare) ||
    /\*[^\s*][^*]*\*/.test(bare) ||
    /(^|[^\w])_[^_\s][^_]*_(?!\w)/.test(bare) ||
    /~~/.test(bare) ||
    /https?:\/\//.test(bare) ||
    /&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(bare)
  )
}

/** Whether a line has inline markup this plugin colors. */
export function hasMarks(s: string): boolean {
  return s.includes('`') || /\*\*[^*]/.test(s)
}

/**
 * Splits a reply into blocks. Only paragraphs and lists that carry bold or
 * inline code come back as `para` / `list`; everything else (fences, tables,
 * headings, quotes, rules, links, plain prose) is kept as raw markdown for
 * the engine's own renderer, consecutive pieces merged into one `md` block.
 */
export function splitBlocks(text: string): Block[] {
  const lines = text.split('\n')
  const out: Block[] = []
  let md: string[] = []

  const flushMd = () => {
    if (md.length) {
      // trim leading/trailing blank lines; spacing comes from our layout
      while (md.length && md[0]!.trim() === '') md.shift()
      while (md.length && md[md.length - 1]!.trim() === '') md.pop()
      if (md.length) out.push({ kind: 'md', text: md.join('\n') })
      md = []
    }
  }

  let i = 0
  while (i < lines.length) {
    const line = lines[i]!

    // fenced code: copy through untouched until its closing fence
    const fence = FENCE.exec(line)
    if (fence) {
      const mark = fence[1]!
      md.push(line)
      i++
      while (i < lines.length) {
        const l = lines[i]!
        md.push(l)
        i++
        if (l.trim().startsWith(mark[0]!.repeat(mark.length))) break
      }
      continue
    }

    if (line.trim() === '') {
      md.push(line)
      i++
      continue
    }

    if (HEADING.test(line) || QUOTE.test(line) || RULE.test(line) || TABLE.test(line)) {
      md.push(line)
      i++
      continue
    }

    // a run of list lines (plus indented continuation lines)
    if (LIST.test(line)) {
      const start = i
      const items: ListItem[] = []
      while (i < lines.length) {
        const l = lines[i]!
        const m = LIST.exec(l)
        if (m && !RULE.test(l)) {
          items.push({ indent: m[1]!.replace(/\t/g, '  ').length, marker: m[2]!, lines: [m[3]!] })
          i++
          continue
        }
        if (items.length && /^\s+\S/.test(l) && !FENCE.test(l) && !TABLE.test(l)) {
          items[items.length - 1]!.lines.push(l.trim())
          i++
          continue
        }
        break
      }
      const raw = lines.slice(start, i)
      if (raw.some(hasMarks) && !raw.some(needsNative)) {
        flushMd()
        out.push({ kind: 'list', items })
      } else {
        md.push(...raw)
      }
      continue
    }

    // a paragraph: lines until a blank line or another block starts
    const start = i
    while (i < lines.length) {
      const l = lines[i]!
      if (l.trim() === '' || FENCE.test(l) || HEADING.test(l) || QUOTE.test(l) || TABLE.test(l) || LIST.test(l)) break
      i++
    }
    const raw = lines.slice(start, i)
    if (raw.some(hasMarks) && !raw.some(needsNative)) {
      flushMd()
      out.push({ kind: 'para', lines: raw })
    } else {
      md.push(...raw)
    }
  }
  flushMd()

  return out
}

/** Splits one line into plain, bold, code and bold-code runs. */
export function parseInline(s: string): Span[] {
  const out: Span[] = []
  let buf = ''
  let bold = false
  const flush = () => {
    if (buf) {
      out.push({ text: buf, bold, code: false })
      buf = ''
    }
  }

  let i = 0
  while (i < s.length) {
    const c = s[i]!
    if (c === '\\' && i + 1 < s.length && '\\`*_'.includes(s[i + 1]!)) {
      buf += s[i + 1]
      i += 2
      continue
    }
    if (c === '`') {
      let n = 1
      while (s[i + n] === '`') n++
      const tick = '`'.repeat(n)
      const end = s.indexOf(tick, i + n)
      if (end >= 0) {
        flush()
        let code = s.slice(i + n, end)
        if (n > 1 && code.startsWith(' ') && code.endsWith(' ') && code.trim()) code = code.slice(1, -1)
        out.push({ text: code, bold, code: true })
        i = end + n
        continue
      }
      buf += tick
      i += n
      continue
    }
    if (c === '*' && s[i + 1] === '*') {
      // open only when a closing ** follows; close whenever open
      if (bold || s.indexOf('**', i + 2) > i + 2) {
        flush()
        bold = !bold
        i += 2
        continue
      }
    }
    buf += c
    i++
  }
  flush()

  return out
}
