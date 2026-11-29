// @ts-check
import { status, summary, title } from "./model.mjs"

/** @typedef {import("./model.mjs").AdrRecord} AdrRecord */
/** @typedef {import("./match.mjs").Applicable} Applicable */
/** @typedef {import("./match.mjs").StaleMarker} StaleMarker */
/** @typedef {import("./match.mjs").ChangedRecord} ChangedRecord */

/** One-line summary format used by `list`, `search`, `for`, and hook briefings. @param {AdrRecord} r */
export function formatLine(r) {
  const s = summary(r)
  return `${r.slug}  [${status(r)}]  ${title(r)}${s ? ` — ${s}` : ""}`
}

/** Shared status descriptor for a superseded or deprecated record target. @param {AdrRecord} record */
export function formatStaleTarget(record) {
  const next = record.fm["superseded-by"]
  return status(record) === "superseded" && next ? `superseded by ${next}` : status(record)
}

/**
 * PR comment markdown body: changed records, applicable records, and stale markers.
 * @param {ChangedRecord[]} changed @param {{ applicable: Applicable[], stale: StaleMarker[] }} result
 * @param {string} [linkBase]
 */
export function formatMarkdown(changed, { applicable, stale }, linkBase) {
  /** @param {AdrRecord} r */
  const name = (r) => (linkBase ? `[${title(r)}](${linkBase}${r.file})` : `\`${r.slug}\` ${title(r)}`)
  const inChanged = new Set(changed.map((c) => c.record.slug))
  const rest = applicable.filter((a) => !inChanged.has(a.record.slug))
  const lines = []

  if (changed.length > 0) {
    lines.push("**Records this PR adds or changes** — merging accepts them.", "")
    for (const { record, change } of changed) {
      const next = record.fm["superseded-by"]
      const by = change === "superseded" && next ? ` by \`${next}\`` : ""
      const s = summary(record)
      lines.push(`- **${change}**${by} · ${name(record)} \`${status(record)}\`${s ? ` — ${s}` : ""}`)
    }
  }

  if (rest.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("**Records that apply to the changed files**", "")
    for (const { record, reasons } of rest) {
      const open = status(record) === "undecided" ? " **Open question — don't settle it in this PR.**" : ""
      const s = summary(record)
      lines.push(`- ${name(record)} \`${status(record)}\`${open}${s ? ` — ${s}` : ""}`)
      lines.push(`  <sub>matched by ${reasons.map((r) => r.replace(/^(scope|marker) (.*)$/, "$1 `$2`")).join(" · ")}</sub>`)
    }
  }

  if (stale.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("**Stale markers** — their record is superseded or deprecated.", "")
    for (const { marker, record } of stale) {
      const next = record.fm["superseded-by"]
      const where = status(record) === "superseded" && next ? `superseded by \`${next}\`` : status(record)
      lines.push(`- \`${marker.file}:${marker.line}\` → \`${marker.slug}\` (${where})`)
    }
  }
  return lines
}

/** @param {{ applicable: Applicable[], stale: StaleMarker[] }} result */
export function formatApplicable({ applicable, stale }) {
  const lines = []
  for (const { record, reasons } of applicable) {
    lines.push(formatLine(record))
    for (const reason of reasons) lines.push(`    ${reason}`)
  }
  if (stale.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("Stale markers (their record is superseded or deprecated):")
    for (const { marker, record } of stale) {
      lines.push(`  ${marker.file}:${marker.line}  ${marker.slug} (${formatStaleTarget(record)})`)
    }
  }
  if (lines.length === 0) lines.push("No ADRs apply.")
  return lines
}
