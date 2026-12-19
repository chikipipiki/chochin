import type { HarnessContext } from "../briefing.ts"

export interface StopCheckInput {
  readonly root: string
  readonly where: string
  readonly flagged: ReadonlySet<string>
  /** Repo-relative files this session wrote in `root` (edit tools and shell changes). */
  readonly files: readonly string[]
  readonly ctx: HarnessContext
}

/**
 * Result of a lock-free stop check scan: carries any dedupe keys that must be claimed atomically
 * under the session lock, plus a formatter invoked with the set of keys newly claimed by this turn.
 */
export interface PreparedStopCheck {
  readonly flagKeys: readonly string[]
  format(claimedKeys: ReadonlySet<string>): string[]
}

export interface StopCheck {
  readonly id: string
  prepare(input: StopCheckInput): PreparedStopCheck | null
}
