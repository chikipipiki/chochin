import type { HarnessName, HookEvent } from "../briefing.ts"
import type { ISessionStore } from "../state.ts"
import { AgyAdapter } from "./agy.ts"
import { BaseHarnessAdapter, type HookRunner } from "./base.ts"
import { ClaudeAdapter } from "./claude.ts"

export { AgyAdapter, BaseHarnessAdapter, ClaudeAdapter, type HookRunner }

export const HARNESS_NAMES: readonly HarnessName[] = ["claude", "agy"]
export const HOOK_EVENTS: readonly HookEvent[] = [
  "session-start",
  "pre-edit",
  "post-read",
  "pre-invocation",
  "stop",
]

type AdapterFactory = (store?: ISessionStore) => HookRunner

const ADAPTER_REGISTRY: Record<HarnessName, AdapterFactory> = {
  claude: (store) => new ClaudeAdapter({ store }),
  agy: (store) => new AgyAdapter({ store }),
}

export function isHarnessName(value: string): value is HarnessName {
  return (HARNESS_NAMES as readonly string[]).includes(value)
}

export function isHookEvent(value: string): value is HookEvent {
  return (HOOK_EVENTS as readonly string[]).includes(value)
}

export function createHarnessAdapter(name: HarnessName, store?: ISessionStore): HookRunner {
  return ADAPTER_REGISTRY[name](store)
}
