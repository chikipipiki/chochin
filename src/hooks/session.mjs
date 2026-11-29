// @ts-check
// What the hooks share: per-agent state in a temp file, and the text that briefs an agent on the ADRs that
// apply to some files.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadRecords, status } from "../load.mjs"
import { applicableTo, formatLine } from "../query.mjs"

/**
 * `shown` holds the records, stale markers and path-scoped rules (`rule:<path>`) the agent has already been
 * told about, each keyed by its repo (`seen`), so each is told once, and again after a compaction
 * (session-start.mjs). `flagged` holds the long comments the Stop hook has already flagged, by content, so
 * each blocks once. `roots` holds the repos the session edited, which the Stop hook checks.
 * @typedef {{ shown: string[], flagged: string[], roots: string[] }} State
 * @typedef {{ session_id?: string, agent_id?: string, cwd?: string }} HookInput
 */

/**
 * State is kept per agent: a subagent starts with an empty context, so it must be told again what its
 * parent already knows.
 * @param {HookInput} input @param {string} [stateDir]
 */
export function openSession(input, stateDir = tmpdir()) {
  const id = input.session_id ? [input.session_id, input.agent_id].filter(Boolean).join("-") : null
  const path = id ? join(stateDir, `chochin-session-${id.replace(/[^A-Za-z0-9_-]/g, "")}.json`) : null
  /** @type {State} */
  const state = { shown: [], flagged: [], roots: [] }
  if (path && existsSync(path)) Object.assign(state, JSON.parse(readFileSync(path, "utf8")))
  return {
    state,
    save() {
      if (!path) return
      mkdirSync(stateDir, { recursive: true })
      writeFileSync(path, JSON.stringify(state))
    },
  }
}

/** The state key for something in a repo: two repos can hold records, or rules, of the same name. @param {string} root @param {string} key */
export function seen(root, key) {
  return `${root}\0${key}`
}

/** Marks records the agent already knows, so no hook tells it about them. @param {State} state @param {string} root @param {string[]} slugs */
export function noteKnown(state, root, slugs) {
  state.shown = [...new Set([...state.shown, ...slugs.map((slug) => seen(root, slug))])]
}

/**
 * Notes that the session edited a file in `root`. It's kept in the main agent's state, whatever agent
 * edited, because the main agent's Stop hook checks the subagents' work too.
 * @param {HookInput} input @param {string} root @param {string} [stateDir]
 */
export function noteRoot(input, root, stateDir) {
  const session = openSession({ session_id: input.session_id }, stateDir)
  if (session.state.roots.includes(root)) return
  session.state.roots.push(root)
  session.save()
}

/**
 * The records and stale markers for `paths` that `state.shown` doesn't hold yet, as briefing lines, and
 * marks them shown. Returns [] when there's nothing new.
 * @param {string} root @param {string[]} paths @param {State} state
 */
export function briefing(root, paths, state) {
  const shown = new Set(state.shown)
  const { applicable, stale } = applicableTo(root, loadRecords(root), paths)
  const staleKey = (/** @type {import("../query.mjs").StaleMarker} */ { marker }) => seen(root, `stale:${marker.file}:${marker.slug}`)
  const fresh = applicable.filter(({ record }) => !shown.has(seen(root, record.slug)))
  const freshStale = stale.filter((s) => !shown.has(staleKey(s)))
  if (fresh.length === 0 && freshStale.length === 0) return []

  const lines = []
  for (const { record, reasons } of fresh) lines.push(`  ${formatLine(record)}  (${reasons.join("; ")})`)
  for (const { marker, record } of freshStale) {
    const next = record.fm["superseded-by"]
    const where = status(record) === "superseded" && next ? `superseded by ${next}` : status(record)
    lines.push(`  stale marker ${marker.file}:${marker.line} names ${marker.slug} (${where}); migrate it while you're here`)
  }
  if (fresh.some(({ record }) => status(record) === "accepted")) {
    lines.push("Follow the accepted records. If the change would contradict one, stop and ask; changing it means superseding it (chochin:maintaining-decisions skill).")
  }
  if (fresh.some(({ record }) => status(record) === "undecided")) {
    lines.push("An undecided record is an open question. A change that builds one of its options settles it, even when the request names only the outcome: stop before writing code and ask. Deciding it is chochin resolve (chochin:maintaining-decisions skill).")
  }

  fresh.forEach(({ record }) => shown.add(seen(root, record.slug)))
  freshStale.forEach((s) => shown.add(staleKey(s)))
  state.shown = [...shown]
  return lines
}
