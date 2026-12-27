import type { ApplicableResult, ChangedRecord } from "./match.ts"
import type { AdrRecord } from "./record.ts"

/** One-line summary format used by `list`, `search`, `for`, and PR comments. */
export function formatLine(r: AdrRecord): string {
  const s = r.summary
  return `${r.slug}  [${r.status}]  ${r.title}${s ? ` — ${s}` : ""}`
}

/** Hook briefing line: includes the full `## Decision` (or `## Context` for undecided), capped at BRIEFING_DECISION_MAX. */
export function formatBriefingLine(r: AdrRecord): string {
  const s = r.briefingSummary
  return `${r.slug}  [${r.status}]  ${r.title}${s ? ` — ${s}` : ""}`
}

/** Shared status descriptor for a superseded or deprecated record target. */
export function formatStaleTarget(record: AdrRecord): string {
  const next = record.supersededBy
  return record.status === "superseded" && next ? `superseded by ${next}` : record.status
}

/**
 * PR comment markdown body: changed records, applicable records, and stale markers.
 */
export function formatMarkdown(
  changed: readonly ChangedRecord[],
  { applicable, stale }: ApplicableResult,
  linkBase?: string,
): string[] {
  const name = (r: AdrRecord): string => (linkBase ? `[${r.title}](${linkBase}${r.file})` : `\`${r.slug}\` ${r.title}`)
  const inChanged = new Set(changed.map((c) => c.record.slug))
  const rest = applicable.filter((a) => !inChanged.has(a.record.slug))
  const lines: string[] = []

  if (changed.length > 0) {
    lines.push("**Records this PR adds or changes** — merging accepts them.", "")
    for (const { record, change } of changed) {
      const next = record.supersededBy
      const by = change === "superseded" && next ? ` by \`${next}\`` : ""
      const s = record.summary
      lines.push(`- **${change}**${by} · ${name(record)} \`${record.status}\`${s ? ` — ${s}` : ""}`)
    }
  }

  if (rest.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("**Records that apply to the changed files**", "")
    for (const { record, reasons } of rest) {
      const open = record.status === "undecided" ? " **Open question — don't settle it in this PR.**" : ""
      const s = record.summary
      lines.push(`- ${name(record)} \`${record.status}\`${open}${s ? ` — ${s}` : ""}`)
      lines.push(
        `  <sub>matched by ${reasons.map((r) => r.replace(/^(scope|marker) (.*)$/, "$1 `$2`")).join(" · ")}</sub>`,
      )
    }
  }

  if (stale.length > 0) {
    if (lines.length > 0) lines.push("")
    lines.push("**Stale markers** — their record is superseded or deprecated.", "")
    for (const { marker, record } of stale) {
      const next = record.supersededBy
      const where = record.status === "superseded" && next ? `superseded by \`${next}\`` : record.status
      lines.push(`- \`${marker.file}:${marker.line}\` → \`${marker.slug}\` (${where})`)
    }
  }
  return lines
}

export function formatApplicable({ applicable, stale }: ApplicableResult): string[] {
  const lines: string[] = []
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
