import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Arm, RunRecord } from './types.ts'

function avg(nums: Array<number | undefined>): string {
  const valid = nums.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  if (valid.length === 0) return 'n/a'
  return String(Math.round(valid.reduce((a, b) => a + b, 0) / valid.length))
}

export function renderMarkdownReport(records: RunRecord[]): string {
  const arms: Arm[] = ['baseline', 'monolithic', 'chochin']
  const lines: string[] = [
    '# Chochin Benchmark Report',
    '',
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Suite:** ${records[0]?.suite ?? 'n/a'} (\`${records[0]?.commit?.slice(0, 12) ?? 'n/a'}\`)`,
    `- **Driver / Model / Effort:** ${records[0]?.driver ?? 'n/a'} / ${records[0]?.model ?? 'default'} / ${records[0]?.effort ?? 'default'}`,
    `- **Runs:** ${records.length}`,
    '',
    '## Summary by Arm',
    '',
    '| Arm | Runs | Functional % | ADR Compliance % | Avg Total Tokens | Avg Cache-Read Tokens | Upfront ADR Tokens (est.) | Avg Briefed ADRs | Avg Steps | Avg Tool Calls | Avg Duration (s) |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ]

  for (const arm of arms) {
    const group = records.filter((r) => r.arm === arm)
    if (group.length === 0) continue
    const funcPct = avg(group.map((r) => r.grade.functionalPct))
    const adrPct = avg(group.map((r) => r.grade.adrPct))
    const totalTok = avg(group.map((r) => r.metrics.totalTokens))
    const cacheTok = avg(group.map((r) => r.metrics.cachedTokens))
    const upfront = avg(group.map((r) => r.metrics.upfrontContextTokensEstimate))
    const briefed =
      arm === 'chochin'
        ? avg(group.map((r) => r.metrics.chochin?.adrsBriefed.length))
        : arm === 'monolithic'
          ? '24 (all)'
          : '0'
    const steps = avg(group.map((r) => r.metrics.turns))
    const tools = avg(group.map((r) => r.metrics.toolCalls))
    const durS = avg(group.map((r) => Math.round(r.metrics.durationMs / 1000)))
    lines.push(
      `| \`${arm}\` | ${group.length} | ${funcPct}% | ${adrPct}% | ${totalTok} | ${cacheTok} | ${upfront} | ${briefed} | ${steps} | ${tools} | ${durS}s |`
    )
  }

  lines.push('', '## Per-Task Breakdown', '')
  lines.push('| Task | Arm | Status | Functional | ADR Compliance | Total Tokens | Cache-Read Tokens | Steps | Tool Calls | ADRs Briefed | Failed Checks |')
  lines.push('|---|---|---|---:|---:|---:|---:|---:|---:|---|---|')

  for (const r of records) {
    const failed = r.grade.checks
      .filter((c) => !c.ok)
      .map((c) => `\`${c.id}\``)
      .join(', ')
    const briefed =
      r.arm === 'chochin'
        ? `${r.metrics.chochin?.adrsBriefed.length ?? 0} (${(r.metrics.chochin?.adrsBriefed ?? []).join(', ') || 'none'})`
        : r.arm === 'monolithic'
          ? '24 (monolithic)'
          : '0'
    lines.push(
      `| \`${r.taskId}\` | \`${r.arm}\` | \`${r.metrics.status}\` | ${r.grade.functionalPassed}/${r.grade.functionalTotal} (${r.grade.functionalPct}%) | ${r.grade.adrPassed}/${r.grade.adrTotal} (${r.grade.adrPct}%) | ${r.metrics.totalTokens ?? 'n/a'} | ${r.metrics.cachedTokens ?? 'n/a'} | ${r.metrics.turns ?? 'n/a'} | ${r.metrics.toolCalls ?? 'n/a'} | ${briefed} | ${failed || '*(none)*'} |`
    )
  }

  return lines.join('\n') + '\n'
}

export function writeReportFiles(
  resultsDir: string,
  suiteName: string,
  records: RunRecord[]
): { jsonPath: string; mdPath: string } {
  mkdirSync(resultsDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const base = `${stamp}-${suiteName}`
  const jsonPath = path.join(resultsDir, `${base}.json`)
  const mdPath = path.join(resultsDir, `${base}.md`)

  writeFileSync(jsonPath, JSON.stringify(records, null, 2) + '\n', 'utf8')
  writeFileSync(mdPath, renderMarkdownReport(records), 'utf8')
  return { jsonPath, mdPath }
}
