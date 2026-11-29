import type {
  BriefingContribution,
  BriefingInput,
  BriefingMode,
  BriefingSource,
} from "../briefing.ts"
import { RULES_SOURCE_ID, matchScopedRules } from "../rules.ts"
import type { PendingItem } from "../state.ts"

/**
 * Briefing source for path-scoped `.claude/rules` and `.agents/rules` files.
 * Runs only on `"read"` briefings (never blocks edits).
 */
export class ScopedRuleBriefingSource implements BriefingSource {
  readonly id = RULES_SOURCE_ID
  readonly appliesOn: readonly BriefingMode[] = ["read"]

  collect(input: BriefingInput): BriefingContribution {
    if (input.files.length === 0) return { items: [], silentShownKeys: [] }
    const matched = matchScopedRules(input.root, input.files, {
      shown: input.shown,
      nativeRuleDirs: input.isShell ? [] : input.ctx.nativeRuleDirs,
    })
    return {
      items: matched.items,
      silentShownKeys: matched.silentShownKeys,
    }
  }

  render(items: readonly PendingItem[]): string | null {
    const entries: Array<{ file: string; body: string }> = []
    for (const item of items) {
      if (typeof item.data.file === "string" && typeof item.data.body === "string") {
        entries.push({ file: item.data.file, body: item.data.body })
      }
    }
    if (entries.length === 0) return null
    const out: string[] = ["Rules that apply to what you just read (each is told once):"]
    for (const entry of entries) {
      out.push(`--- ${entry.file}`, entry.body)
    }
    return out.join("\n")
  }
}
