import type { HookEvent } from "../briefing.ts"
import type { ISessionStore } from "../state.ts"
import { AgyAdapter } from "./agy.ts"
import { BaseHarnessAdapter, type HookRunner } from "./base.ts"
import { ClaudeAdapter } from "./claude.ts"

export { AgyAdapter, BaseHarnessAdapter, ClaudeAdapter, type HookRunner }

export const HOOK_EVENTS: readonly HookEvent[] = [
  "session-start",
  "subagent-start",
  "pre-edit",
  "pre-shell",
  "post-read",
  "post-failure",
  "shell-denied",
  "pre-invocation",
  "stop",
]

type AdapterFactory = (store?: ISessionStore) => HookRunner

/** Every harness adapter, by the name `--harness` takes: adding a harness is one entry here and its adapter. */
const ADAPTER_REGISTRY = {
  claude: (store) => new ClaudeAdapter({ store }),
  agy: (store) => new AgyAdapter({ store }),
} satisfies Record<string, AdapterFactory>

export type HarnessName = keyof typeof ADAPTER_REGISTRY
export const HARNESS_NAMES = Object.keys(ADAPTER_REGISTRY) as readonly HarnessName[]
/** The harness `chochin hook` runs for when `--harness` is left out (manifests written before the flag existed). */
export const DEFAULT_HARNESS: HarnessName = "claude"

export function isHarnessName(value: string): value is HarnessName {
  return Object.hasOwn(ADAPTER_REGISTRY, value)
}

export function isHookEvent(value: string): value is HookEvent {
  return (HOOK_EVENTS as readonly string[]).includes(value)
}

export function createHarnessAdapter(name: HarnessName, store?: ISessionStore): HookRunner {
  return ADAPTER_REGISTRY[name](store)
}
