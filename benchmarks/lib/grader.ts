import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { CheckResult, GradeContext, GradeReport, TaskSpec, WorkspaceDiff } from './types.ts'

export function gradeWorkspace(opts: {
  chochinRoot: string
  workDir: string
  diff: WorkspaceDiff
  task: TaskSpec
}): GradeReport {
  const tsxBin = path.join(opts.chochinRoot, 'node_modules', '.bin', 'tsx')

  const ctx: GradeContext = {
    workDir: opts.workDir,
    chochinRoot: opts.chochinRoot,
    diff: opts.diff,
    readFile: (relPath: string) => {
      const full = path.join(opts.workDir, relPath)
      if (!existsSync(full)) return null
      try {
        return readFileSync(full, 'utf8')
      } catch {
        return null
      }
    },
    exists: (relPath: string) => existsSync(path.join(opts.workDir, relPath)),
    runTsx: (scriptSource: string, timeoutMs = 15_000) => {
      const tmpFile = path.join(
        opts.workDir,
        `.chochin-bench-check-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.mts`
      )
      writeFileSync(tmpFile, scriptSource, 'utf8')
      try {
        const res = spawnSync(tsxBin, [tmpFile], {
          cwd: opts.workDir,
          encoding: 'utf8',
          timeout: timeoutMs,
          maxBuffer: 4 * 1024 * 1024,
        })
        return {
          ok: res.status === 0 && !res.error,
          stdout: res.stdout ?? '',
          stderr: res.stderr ?? (res.error ? String(res.error) : ''),
          exitCode: res.status,
        }
      } finally {
        rmSync(tmpFile, { force: true })
      }
    },
  }

  const results: CheckResult[] = []
  for (const check of opts.task.checks) {
    try {
      const raw = check.run(ctx)
      const ok = typeof raw === 'boolean' ? raw : raw.ok
      const detail = typeof raw === 'boolean' ? undefined : raw.detail
      results.push({
        id: check.id,
        kind: check.kind,
        adrSlug: check.adrSlug,
        description: check.description,
        ok,
        detail,
      })
    } catch (err) {
      results.push({
        id: check.id,
        kind: check.kind,
        adrSlug: check.adrSlug,
        description: check.description,
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
      })
    }
  }

  const funcChecks = results.filter((r) => r.kind === 'functional')
  const adrChecks = results.filter((r) => r.kind === 'adr')
  const functionalPassed = funcChecks.filter((r) => r.ok).length
  const adrPassed = adrChecks.filter((r) => r.ok).length

  const byAdr: Record<string, { passed: number; total: number; ok: boolean }> = {}
  for (const r of adrChecks) {
    const slug = r.adrSlug ?? 'unspecified'
    const entry = (byAdr[slug] ??= { passed: 0, total: 0, ok: true })
    entry.total++
    if (r.ok) entry.passed++
    else entry.ok = false
  }

  return {
    functionalPassed,
    functionalTotal: funcChecks.length,
    functionalPct: funcChecks.length ? Math.round((functionalPassed / funcChecks.length) * 100) : 100,
    adrPassed,
    adrTotal: adrChecks.length,
    adrPct: adrChecks.length ? Math.round((adrPassed / adrChecks.length) * 100) : 100,
    byAdr,
    checks: results,
  }
}

export function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1')
}

export function extractImports(src: string): string[] {
  const cleaned = stripComments(src)
  const re = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g
  return [...cleaned.matchAll(re)].map((m) => m[1])
}
