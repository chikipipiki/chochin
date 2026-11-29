import { readFileSync } from "node:fs"
import type { HarnessContext, HarnessName, HookEvent } from "../briefing.ts"
import type { HookEngine } from "../engine.ts"

export interface HookRunner {
  readonly name: HarnessName
  runFromStdin(event: HookEvent): void
}

/**
 * Shared fail-open stdin/stdout runner for all coding-agent harness adapters.
 */
export abstract class BaseHarnessAdapter<TInput> implements HookRunner {
  protected readonly engine: HookEngine
  abstract readonly name: HarnessName
  abstract readonly context: HarnessContext

  constructor(engine: HookEngine) {
    this.engine = engine
  }

  protected beforeStdin?(_event: HookEvent): void

  protected readStdin(): string {
    return readFileSync(0, "utf8")
  }

  abstract handle(event: HookEvent, input: TInput): string
  abstract noop(event: HookEvent): string

  runFromStdin(event: HookEvent): void {
    try {
      this.beforeStdin?.(event)
    } catch {
      // CHOCHIN hooks-fail-open: a failing beforeStdin must never abort handle() or crash the hook
    }
    try {
      const raw: unknown = JSON.parse(this.readStdin())
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("invalid hook payload")
      }
      const out = this.handle(event, raw as TInput)
      if (out) process.stdout.write(out)
    } catch {
      // CHOCHIN hooks-fail-open: a broken hook must never block or disrupt a session
      const fallback = this.noop(event)
      if (fallback) process.stdout.write(fallback)
    }
  }
}
