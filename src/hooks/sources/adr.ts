import { closeSync, openSync, readSync } from "node:fs"
import { join } from "node:path"
import picomatch from "picomatch"
import { BRIEFING_DEFAULTS, readConfig } from "../../core/config.ts"
import { breadthOf, scopeBreadths } from "../../records/breadth.ts"
import { formatBriefingLine, formatStaleTarget } from "../../records/format.ts"
import { applicableTo, type Applicable } from "../../records/match.ts"
import { RecordRepository } from "../../records/repository.ts"
import { buildStemSet, matchesTerm } from "../../vocab/stem.ts"
import { Vocabulary } from "../../vocab/vocabulary.ts"
import type {
  BriefingContribution,
  BriefingInput,
  BriefingMode,
  BriefingRenderOptions,
  BriefingSource,
  HarnessContext,
} from "../briefing.ts"
import { seen, type PendingItem } from "../state.ts"

/** How much of a read file is searched for a broad record's tag keywords. */
const KEYWORD_SCAN_BYTES = 200 * 1024

/** Shown-set key of a record's briefing in `root`. */
export function recordKey(root: string, slug: string): string {
  return seen(root, slug)
}

/**
 * Shown-set keys of the guidance told once per agent (in any repo) with the first accepted or undecided record; a
 * compaction clears them with the rest of the agent's shown set, so it is told again.
 */
export const GUIDANCE_KEYS = {
  accepted: seen("", "guidance:accepted"),
  undecided: seen("", "guidance:undecided"),
} as const

/**
 * Shown-set key of a record named (not summarised) for a search's lines in `root`: it leaves the record's own key
 * unseen, so a later read or the first edit still tells the record.
 */
export function listedKey(root: string, slug: string): string {
  return seen(root, `listed:${slug}`)
}

/** Shown-set key of a stale marker's briefing in `root`. */
export function staleKey(root: string, marker: { readonly file: string; readonly slug: string }): string {
  return seen(root, `stale:${marker.file}:${marker.slug}`)
}

const isMarkerMatch = (a: Applicable): boolean => a.reasons.some((r) => r.startsWith("marker "))

/** Matchers for a record's scope globs (a malformed glob matches nothing). */
function scopeMatchers(scope: readonly string[]): Array<(path: string) => boolean> {
  return scope.flatMap((g) => {
    try {
      return [picomatch(g, { dot: true })]
    } catch {
      return []
    }
  })
}

/** The first {@link KEYWORD_SCAN_BYTES} of a repo file as text, or "" if it can't be read. */
function headText(root: string, rel: string): string {
  let fd: number | null = null
  try {
    fd = openSync(join(root, rel), "r")
    const buf = Buffer.alloc(KEYWORD_SCAN_BYTES)
    const n = readSync(fd, buf, 0, KEYWORD_SCAN_BYTES, 0)
    return buf.subarray(0, n).toString("utf8")
  } catch {
    return ""
  } finally {
    if (fd !== null) closeSync(fd)
  }
}

/** A read file's text prepared once for the shared keyword matcher. */
interface Searchable {
  readonly lower: string
  readonly stems: ReadonlySet<string>
}

/**
 * Orders applicable records specific-first: marker matches, then undecided records, then accepted scope matches
 * from the fewest tracked files matched to the most (ties keep newest first). On a read, a record matched only by a
 * broad scope (more than `briefing.broad-files` tracked files), undecided or accepted, is kept by default
 * (`briefing.broad-on-read: all`), kept only when a read file it applies to mentions a keyword of one of its tags
 * (`briefing.broad-on-read: keywords`), or skipped (`briefing.broad-on-read: skip`). Breadth failures fail open
 * (no reordering, no filtering).
 */
function specificFirst(
  root: string,
  applicable: readonly Applicable[],
  mode: BriefingMode,
  files: readonly string[],
): Applicable[] {
  const scoped = applicable.filter((a) => !isMarkerMatch(a))
  if (scoped.length === 0) return [...applicable]
  let breadths: Map<string, number>
  try {
    breadths = scopeBreadths(root, scoped.map((a) => a.record.scope))
  } catch {
    return [...applicable]
  }
  const breadth = (a: Applicable): number => breadthOf(breadths, a.record.scope)
  const tier = (a: Applicable): number => (isMarkerMatch(a) ? 0 : a.record.status === "undecided" ? 1 : 2)
  const ordered = [...applicable].sort((a, b) => {
    const t = tier(a) - tier(b)
    if (t !== 0) return t
    return tier(a) === 0 ? 0 : breadth(a) - breadth(b)
  })
  if (mode !== "read") return ordered

  let broadFiles = BRIEFING_DEFAULTS.broadFiles
  let broadOnRead = BRIEFING_DEFAULTS.broadOnRead
  try {
    const cfg = readConfig(root).config.briefing
    broadFiles = cfg.broadFiles
    broadOnRead = cfg.broadOnRead
  } catch {
    // Keep the defaults.
  }
  // CHOCHIN briefed-in-proportion-across-harnesses: an undecided record is filtered too; the edit pause stays unfiltered.
  if (broadOnRead === "all") return ordered
  const broad = ordered.filter((a) => tier(a) >= 1 && breadth(a) > broadFiles)
  if (broad.length === 0) return ordered
  if (broadOnRead === "skip") {
    const dropped = new Set(broad)
    return ordered.filter((a) => !dropped.has(a))
  }

  let vocab: Vocabulary | null = null
  try {
    vocab = Vocabulary.load(root)
  } catch {
    vocab = null
  }
  const texts = new Map<string, Searchable>()
  const text = (rel: string): Searchable => {
    let t = texts.get(rel)
    if (t === undefined) {
      const raw = headText(root, rel)
      t = { lower: raw.toLowerCase(), stems: buildStemSet(raw) }
      texts.set(rel, t)
    }
    return t
  }
  const dropped = new Set<Applicable>()
  for (const a of broad) {
    const keywords = a.record.tags.flatMap((t) => vocab?.tags.get(t)?.keywords ?? [])
    const matchers = scopeMatchers(a.record.scope)
    const inScope = files.filter((f) => matchers.some((m) => m(f)))
    // The shared whole-word stemmed matcher (plurals, camelCase and snake_case parts: `listEndpoints` -> `endpoint`).
    const mentions = (f: string): boolean => {
      const t = text(f)
      return keywords.some((kw) => matchesTerm(t.lower, t.stems, kw))
    }
    if (!inScope.some(mentions)) dropped.add(a)
  }
  return ordered.filter((a) => !dropped.has(a))
}

/**
 * Briefing source for path-scoped ADRs and stale in-code markers.
 * Runs on both `"read"` and `"edit"` briefings.
 */
export class AdrBriefingSource implements BriefingSource {
  readonly id = "adr"
  readonly appliesOn: readonly BriefingMode[] = ["read", "edit"]

  collect(input: BriefingInput): BriefingContribution {
    if (input.adrFiles.length === 0) return { items: [], silentShownKeys: [] }

    const records = new RecordRepository(input.root).loadAll()
    // Name the files each scope glob matched, unless an edit pause already names its one file: a call may read or
    // change several files, and a queued item is told after a later read.
    const nameFiles = input.mode === "read" || input.adrFiles.length > 1
    const { applicable, stale } = applicableTo(input.root, records, input.adrFiles, { nameFiles })
    const unseen = applicable.filter((a) => !input.shown.has(recordKey(input.root, a.record.slug)))
    const items: PendingItem[] = []
    const searchOnly = new Set(input.mode === "read" && input.ctx.searchNamesOnly ? (input.searchFiles ?? []) : [])
    const otherFiles = input.adrFiles.filter((f) => !searchOnly.has(f))

    for (const applicable of specificFirst(input.root, unseen, input.mode, input.adrFiles)) {
      const { record, reasons } = applicable
      const key = recordKey(input.root, record.slug)
      // CHOCHIN briefed-in-proportion-across-harnesses: a search's lines say only that a word matched, so a record they
      // alone drew by scope is named; a marker is specific and stays whole.
      if (
        searchOnly.size > 0 &&
        !isMarkerMatch(applicable) &&
        !otherFiles.some((f) => scopeMatchers(record.scope).some((m) => m(f)))
      ) {
        const listed = listedKey(input.root, record.slug)
        if (input.shown.has(listed)) continue
        items.push({
          sourceId: this.id,
          keys: [listed],
          data: { entry: "listed", line: `  ${record.slug}  [${record.status}]  ${record.title}`, record: key },
        })
        continue
      }
      const guidance =
        record.status === "accepted" || record.status === "undecided" ? [GUIDANCE_KEYS[record.status]] : []
      items.push({
        sourceId: this.id,
        keys: [key],
        ...(guidance.length > 0 ? { marks: guidance } : {}),
        data: {
          entry: "adr",
          line: `  ${formatBriefingLine(record)}  (${reasons.join("; ")})`,
          status: record.status,
        },
      })
    }

    for (const { marker, record } of stale) {
      const key = staleKey(input.root, marker)
      if (input.shown.has(key)) continue
      items.push({
        sourceId: this.id,
        keys: [key],
        data: {
          entry: "stale",
          line: `  stale marker ${marker.file}:${marker.line} names ${marker.slug} (${formatStaleTarget(record)}); migrate it while you're here`,
        },
      })
    }

    return { items, silentShownKeys: [] }
  }

  render(
    items: readonly PendingItem[],
    ctx: HarnessContext,
    opts: BriefingRenderOptions = {},
  ): string | null {
    const adrItems: Array<{ line: string; status: string }> = []
    const staleLines: string[] = []
    const listedLines: string[] = []
    // Told whole since this item was queued (or in this output): naming it adds nothing.
    const toldWhole = new Set([
      ...(opts.shown ?? []),
      ...items.filter((i) => i.data.entry === "adr").flatMap((i) => i.keys),
    ])
    for (const item of items) {
      const line = typeof item.data.line === "string" ? item.data.line : null
      if (!line) continue
      if (item.data.entry === "adr") {
        adrItems.push({ line, status: typeof item.data.status === "string" ? item.data.status : "unknown" })
      } else if (item.data.entry === "stale") {
        staleLines.push(line)
      } else if (item.data.entry === "listed") {
        if (typeof item.data.record !== "string" || !toldWhole.has(item.data.record)) listedLines.push(line)
      }
    }
    if (adrItems.length === 0 && staleLines.length === 0 && listedLines.length === 0) return null

    const out: string[] = []
    const fullRecord = `open \`<slug>.md\` or run \`${ctx.cliCmd} show <slug>\` only if you need the full record`
    if (opts.mode === "edit") {
      out.push(
        `Edit paused once: read the records that apply to ${opts.rel || "this file"} (${fullRecord}), then send the edit again, changed if it needs to be. These won't pause an edit again this session (\`${ctx.cliCmd} for <path>\` lists them).`,
      )
    } else if (adrItems.length > 0 || staleLines.length > 0) {
      const what = opts.earlier ? "files read earlier" : "what you just read"
      out.push(`Records that apply to ${what} (told once; ${fullRecord}):`)
    }
    for (const item of adrItems) out.push(item.line)
    for (const line of staleLines) out.push(line)
    if (listedLines.length > 0) {
      const what = opts.earlier ? "a search printed lines of earlier" : "your search printed lines of"
      out.push(
        `Records that apply to the files ${what}, named only (reading a file whole briefs it, and the first edit under it pauses with it; \`${ctx.cliCmd} show <slug>\` if needed):`,
        ...listedLines,
      )
    }

    // Told once per agent; later briefings name each record's status in its line.
    const told = opts.shown ?? new Set<string>()
    if (adrItems.some((i) => i.status === "accepted") && !told.has(GUIDANCE_KEYS.accepted)) {
      out.push(
        `Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (${ctx.skillName} skill).`,
      )
    }
    if (adrItems.some((i) => i.status === "undecided") && !told.has(GUIDANCE_KEYS.undecided)) {
      out.push(
        `An undecided record is an open question. A change that builds one of its options settles it, even when the request names only the outcome: stop before writing code and ask. Deciding it is \`${ctx.cliCmd} resolve\` (${ctx.skillName} skill).`,
      )
    }

    return out.join("\n")
  }
}
