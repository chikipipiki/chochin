import { formatLine, formatStaleTarget } from "../../records/format.ts"
import { applicableTo } from "../../records/match.ts"
import { RecordRepository } from "../../records/repository.ts"
import type {
  BriefingContribution,
  BriefingInput,
  BriefingMode,
  BriefingRenderOptions,
  BriefingSource,
  HarnessContext,
} from "../briefing.ts"
import { seen, type PendingItem } from "../state.ts"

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
    const { applicable, stale } = applicableTo(input.root, records, input.adrFiles)
    const items: PendingItem[] = []

    for (const { record, reasons } of applicable) {
      const key = seen(input.root, record.slug)
      if (input.shown.has(key)) continue
      items.push({
        sourceId: this.id,
        keys: [key],
        data: {
          entry: "adr",
          line: `  ${formatLine(record)}  (${record.file}; ${reasons.join("; ")})`,
          status: record.status,
        },
      })
    }

    for (const { marker, record } of stale) {
      const key = seen(input.root, `stale:${marker.file}:${marker.slug}`)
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
    for (const item of items) {
      const line = typeof item.data.line === "string" ? item.data.line : null
      if (!line) continue
      if (item.data.entry === "adr") {
        adrItems.push({ line, status: typeof item.data.status === "string" ? item.data.status : "unknown" })
      } else if (item.data.entry === "stale") {
        staleLines.push(line)
      }
    }
    if (adrItems.length === 0 && staleLines.length === 0) return null

    const out: string[] = []
    if (opts.mode === "edit") {
      out.push(
        `Edit paused once: read the records that apply to ${opts.rel || "this file"} (full record: read the file path shown or run \`${ctx.cliCmd} show <slug>\`), then send the edit again, changed if it needs to be. These won't pause an edit again this session (\`${ctx.cliCmd} for <path>\` lists them).`,
      )
    } else {
      out.push(
        `Records that apply to what you just read (each is told once; full record: read the file path shown or run \`${ctx.cliCmd} show <slug>\`; \`${ctx.cliCmd} for <path>\` lists them again):`,
      )
    }
    for (const item of adrItems) out.push(item.line)
    for (const line of staleLines) out.push(line)

    if (adrItems.some((i) => i.status === "accepted")) {
      out.push(
        `Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (${ctx.skillName} skill).`,
      )
    }
    if (adrItems.some((i) => i.status === "undecided")) {
      out.push(
        `An undecided record is an open question. A change that builds one of its options settles it, even when the request names only the outcome: stop before writing code and ask. Deciding it is \`${ctx.cliCmd} resolve\` (${ctx.skillName} skill).`,
      )
    }

    return out.join("\n")
  }
}
