import { readConfig } from "../../core/config.ts"
import { blockKey, changedComments, formatBlock, type CommentBlock } from "../../scan/comments.ts"
import { seen } from "../state.ts"
import type { PreparedStopCheck, StopCheck, StopCheckInput } from "./base.ts"

function safeChangedComments(root: string, near: number): CommentBlock[] {
  try {
    return changedComments(root, "HEAD", near)
  } catch {
    return []
  }
}

/**
 * Stop check that flags long comment blocks in or near working-tree changes once per session.
 */
export class LongCommentStopCheck implements StopCheck {
  readonly id = "comments"

  prepare({ root, where, flagged, ctx }: StopCheckInput): PreparedStopCheck | null {
    const cfg = readConfig(root)
    const commentsConfig = cfg.errors.length > 0 ? null : cfg.config.comments
    if (!commentsConfig) return null

    const seenKeys = new Set<string>(flagged)
    const candidates: Array<{ block: CommentBlock; key: string }> = []
    for (const block of safeChangedComments(root, commentsConfig.near)) {
      const key = seen(root, blockKey(block))
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      candidates.push({ block, key })
    }
    if (candidates.length === 0) return null

    return {
      flagKeys: candidates.map((c) => c.key),
      format(claimedKeys: ReadonlySet<string>): string[] {
        const fresh = candidates.filter((c) => claimedKeys.has(c.key)).map((c) => c.block)
        if (fresh.length === 0) return []
        const rule = commentsConfig.rule ? `the comment rule in ${commentsConfig.rule}` : "the repo's comment rule"
        return [
          `${fresh.length} comment(s) longer than ${commentsConfig.maxLines} lines in or near your changes${where}. Classify each one by ${rule} before finishing (${ctx.skillName} flow 7, Long comment):`,
          ...fresh.map((b) => `  ${formatBlock(b)}`),
        ]
      },
    }
  }
}
