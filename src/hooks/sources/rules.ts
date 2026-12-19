import type {
  BriefingContribution,
  BriefingInput,
  BriefingMode,
  BriefingSource,
} from "../briefing.ts"
import { RULES_SOURCE_ID, matchScopedRules } from "../rules.ts"
import type { PendingItem } from "../state.ts"

const OVERSIZED_NOTE = "(Too long to brief here: read this rule file.)"
const PARTIAL_NOTE = "(read this rule file before changing what it covers)"

/**
 * Briefing source for path-scoped `.claude/rules` and `.agents/rules` files.
 * Runs only on `"read"` briefings (never blocks edits). A rule for files seen in part (a shell read or a content
 * search) is told compact, as its path and title, under its own key; a file opened whole gets the rule's full text
 * once, even after the compact line.
 */
export class ScopedRuleBriefingSource implements BriefingSource {
  readonly id = RULES_SOURCE_ID
  readonly appliesOn: readonly BriefingMode[] = ["read"]

  collect(input: BriefingInput): BriefingContribution {
    if (input.files.length === 0) return { items: [], silentShownKeys: [] }
    const matched = matchScopedRules(input.root, input.files, {
      shown: input.shown,
      // A harness's own rule loading counts only for a file opened whole, not for lines a search or shell printed.
      nativeRuleDirs: input.partial ? [] : input.ctx.nativeRuleDirs,
      brief: input.partial === true,
    })
    return { items: matched.items, silentShownKeys: matched.silentShownKeys }
  }

  render(items: readonly PendingItem[]): string | null {
    const out: string[] = []
    // A compact line queued before the same rule's full text renders with it adds nothing.
    const whole = new Set(items.filter((i) => i.data.brief !== true).map((i) => i.data.file))
    for (const item of items) {
      const { file, title, body } = item.data
      if (typeof file !== "string") continue
      if (item.data.brief === true && whole.has(file)) continue
      const named = typeof title === "string" && title ? `--- ${file}: ${title}` : `--- ${file}`
      if (item.data.brief === true) out.push(`${named} ${PARTIAL_NOTE}`)
      else if (item.data.oversized === true) out.push(named, OVERSIZED_NOTE)
      else if (typeof body === "string") out.push(`--- ${file}`, body)
    }
    if (out.length === 0) return null
    return ["Rules that apply to what you just read (each is told once):", ...out].join("\n")
  }

  /** A rule too long for one briefing: its path and title, and a request to read the file, instead of its body. */
  compact(item: PendingItem): PendingItem {
    if (typeof item.data.file !== "string") return item
    const title = typeof item.data.title === "string" ? item.data.title : ""
    return { ...item, data: { file: item.data.file, title, oversized: true } }
  }
}
