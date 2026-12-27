import { isMap, isScalar, type Document, type Pair } from "yaml"
import { YAML_STYLE, parseFrontmatter } from "../core/fs.ts"

export const STATUSES = ["accepted", "undecided", "superseded", "deprecated"] as const
export type RecordStatus = (typeof STATUSES)[number]

/** Frontmatter keys in canonical serialization order. */
export const FRONTMATTER_KEYS = [
  "status",
  "date",
  "tags",
  "scope",
  "exemplars",
  "supersedes",
  "superseded-by",
] as const

export interface Section {
  name: string
  body: string
}

export interface Exemplar {
  path: string
  symbol?: string
}

/** Strips HTML guidance comments from a section body. */
export function sectionContent(body: string): string {
  return body.replace(/<!--[\s\S]*?-->/g, "").trim()
}

/** Longest summary line before it is cut at a word boundary with "…". */
export const SUMMARY_MAX = 300

/** Longest Decision/Context body included in hook briefings before cutting at a word boundary with "…". */
export const BRIEFING_DECISION_MAX = 1200

/**
 * Inline code spans as `[start, end)` ranges, CommonMark-style: a run of N backticks closes at the next run of
 * exactly N; a run with no closer is literal text.
 */
function codeSpans(text: string): Array<[number, number]> {
  const runs: Array<[number, number]> = []
  for (const m of text.matchAll(/`+/g)) runs.push([m.index, m[0].length])
  const spans: Array<[number, number]> = []
  for (let i = 0; i < runs.length; i++) {
    const [start, len] = runs[i]
    const close = runs.findIndex(([, l], j) => j > i && l === len)
    if (close === -1) continue
    spans.push([start, runs[close][0] + len])
    i = close
  }
  return spans
}

function truncateLine(line: string, max: number, spans: Array<[number, number]>): string {
  if (line.length <= max) return line
  const spanAt = (i: number): [number, number] | undefined => spans.find(([s, e]) => i >= s && i < e)
  const limit = max - 2
  let cut = line.lastIndexOf(" ", limit)
  if (cut <= 0) cut = limit
  let head = line.slice(0, cut).trimEnd()
  const open = spanAt(cut - 1)
  if (open && open[1] > cut) {
    const ticks = /^`+/.exec(line.slice(open[0]))?.[0] ?? "`"
    head += ticks
  }
  return `${head}…`
}

/**
 * The first sentence of flattened prose: ends at `.`, `!` or `?` followed by a space or the end, never inside
 * inline code; longer than {@link SUMMARY_MAX} chars, cut at the last word boundary that fits, with "…"
 * (an inline code span cut open is closed first).
 */
export function summaryLine(flat: string): string {
  const spans = codeSpans(flat)
  const spanAt = (i: number): [number, number] | undefined => spans.find(([s, e]) => i >= s && i < e)
  let line = flat
  for (const m of flat.matchAll(/[.!?](?=\s|$)/g)) {
    if (spanAt(m.index)) continue
    line = flat.slice(0, m.index + 1)
    break
  }
  return truncateLine(line, SUMMARY_MAX, spans)
}

/**
 * Flattened `## Decision` (or `## Context` for undecided) prose for hook briefings: includes all sentences/paragraphs
 * up to {@link BRIEFING_DECISION_MAX} chars, cut at the last word boundary with "…" when longer.
 */
export function decisionLine(flat: string): string {
  return truncateLine(flat, BRIEFING_DECISION_MAX, codeSpans(flat))
}

export function isRecordStatus(value: unknown): value is RecordStatus {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value)
}

function frontmatterText(doc: Document): string {
  if (isMap(doc.contents)) {
    const rank = (pair: Pair<unknown, unknown>): number => {
      const key = String(isScalar(pair.key) ? pair.key.value : pair.key)
      const i = (FRONTMATTER_KEYS as readonly string[]).indexOf(key)
      return i === -1 ? FRONTMATTER_KEYS.length : i
    }
    doc.contents.items.sort((a, b) => rank(a) - rank(b))
  }
  return doc.toString(YAML_STYLE)
}

export class AdrRecord {
  readonly slug: string
  readonly file: string
  readonly frontmatterRaw: string | null
  readonly rest: string
  readonly doc: Document | null
  readonly fm: Record<string, unknown>
  readonly titles: string[]
  readonly preamble: string
  sections: Section[]

  constructor(params: {
    slug: string
    file: string
    frontmatterRaw: string | null
    rest: string
    doc: Document | null
    fm: Record<string, unknown>
    titles: string[]
    preamble: string
    sections: Section[]
  }) {
    this.slug = params.slug
    this.file = params.file
    this.frontmatterRaw = params.frontmatterRaw
    this.rest = params.rest
    this.doc = params.doc
    this.fm = params.fm
    this.titles = params.titles
    this.preamble = params.preamble
    this.sections = params.sections
  }

  /**
   * Parses an ADR Markdown file into frontmatter, `# Title` lines, and `##` sections.
   * Respects fenced code blocks by tracking fence character and opening length (so 4-backtick fences
   * wrapping 3-backtick examples do not corrupt section boundaries).
   */
  static parse(slug: string, file: string, text: string): AdrRecord {
    const { frontmatterRaw, body: rest, doc, data: fm } = parseFrontmatter(text)

    const titles: string[] = []
    const sections: Section[] = []
    let preamble = ""
    let fence: { char: string; len: number } | null = null

    for (const line of rest.split("\n")) {
      const fenceMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(line)
      if (fenceMatch) {
        const marker = fenceMatch[1]
        const info = fenceMatch[2].trim()
        if (!fence) {
          if (!(marker[0] === "`" && info.includes("`"))) {
            fence = { char: marker[0], len: marker.length }
          }
        } else if (marker[0] === fence.char && marker.length >= fence.len && info === "") {
          fence = null
        }
      }

      const heading = fence ? null : /^(#{1,2}) (.*)$/.exec(line)
      if (heading?.[1] === "##") {
        sections.push({ name: heading[2].trim(), body: "" })
        continue
      }
      if (heading?.[1] === "#") titles.push(heading[2].trim())
      const current = sections[sections.length - 1]
      if (current) current.body += line + "\n"
      else preamble += line + "\n"
    }

    return new AdrRecord({ slug, file, frontmatterRaw, rest, doc, fm, titles, preamble, sections })
  }

  get title(): string {
    return this.titles[0] ?? this.slug
  }

  get status(): RecordStatus | "unknown" {
    return isRecordStatus(this.fm.status) ? this.fm.status : "unknown"
  }

  get date(): string {
    return typeof this.fm.date === "string" ? this.fm.date : ""
  }

  /** First sentence of `## Decision`, or of `## Context` for an undecided record. */
  get summary(): string {
    const s = this.section(this.status === "undecided" ? "Context" : "Decision")
    if (!s) return ""
    const paragraph = sectionContent(s.body).split(/\n\s*\n/)[0] ?? ""
    return summaryLine(paragraph.replace(/\s+/g, " ").trim())
  }

  /** Full `## Decision` (or `## Context` for an undecided record) flattened for hook briefings. */
  get briefingSummary(): string {
    const s = this.section(this.status === "undecided" ? "Context" : "Decision")
    if (!s) return ""
    return decisionLine(sectionContent(s.body).replace(/\s+/g, " ").trim())
  }

  get tags(): string[] {
    return Array.isArray(this.fm.tags) ? this.fm.tags.filter((t): t is string => typeof t === "string") : []
  }

  get scope(): string[] {
    return Array.isArray(this.fm.scope) ? this.fm.scope.filter((g): g is string => typeof g === "string") : []
  }

  get supersededBy(): string | null {
    return typeof this.fm["superseded-by"] === "string" ? this.fm["superseded-by"] : null
  }

  /** Title and all guidance-stripped section bodies joined for full-text matching. */
  get prose(): string {
    return [this.title, ...this.sections.map((s) => sectionContent(s.body))].join("\n")
  }

  section(name: string): Section | undefined {
    return this.sections.find((s) => s.name === name)
  }

  /** Serializes edited frontmatter back while leaving prose untouched. */
  serializeFrontmatter(): string {
    if (!this.doc) throw new Error(`${this.file} has no frontmatter`)
    return `---\n${frontmatterText(this.doc)}---\n${this.rest}`
  }

  /** Serializes a record whose sections were edited. */
  serialize(): string {
    if (!this.doc) throw new Error(`${this.file} has no frontmatter`)
    const body = this.preamble + this.sections.map((s) => `## ${s.name}\n${s.body}`).join("")
    const text = `---\n${frontmatterText(this.doc)}---\n${body}`
    return text.trimEnd() + "\n"
  }
}
