import { join } from "node:path"
import picomatch from "picomatch"
import { readTextFile } from "../core/fs.ts"
import { escapeRegExp } from "../core/regex.ts"

const EXEMPLAR_KEYS = ["path", "symbol"] as const
const MAX_EXEMPLARS = 3
export const MAX_TAGS = 3

function hasWholeWord(text: string, symbol: string): boolean {
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(symbol)}(?![A-Za-z0-9_])`).test(text)
}

export function scopeErrors(files: readonly string[], globs: readonly string[]): string[] {
  const errors: string[] = []
  for (const glob of globs) {
    if (glob.trim() === "") {
      errors.push("scope glob cannot be empty")
      continue
    }
    let isMatch: (path: string) => boolean
    try {
      isMatch = picomatch(glob, { dot: true })
    } catch {
      errors.push(`invalid scope glob: ${glob}`)
      continue
    }
    if (!files.some((f) => isMatch(f))) {
      errors.push(`scope glob matches no file: ${glob}`)
    }
  }
  return errors
}

export function exemplarErrors(root: string, files: readonly string[], exemplars: readonly unknown[]): string[] {
  const errors: string[] = []
  if (exemplars.length > MAX_EXEMPLARS) errors.push(`at most ${MAX_EXEMPLARS} exemplars, found ${exemplars.length}`)
  const fileSet = new Set(files)
  exemplars.forEach((item, i) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`exemplars[${i}] needs a path`)
      return
    }
    const ex = item as Record<string, unknown>
    if (typeof ex.path !== "string") {
      errors.push(`exemplars[${i}] needs a path`)
      return
    }
    for (const key of Object.keys(ex)) {
      if (!(EXEMPLAR_KEYS as readonly string[]).includes(key)) errors.push(`exemplars[${i}]: unknown key "${key}"`)
    }
    if (!fileSet.has(ex.path)) {
      errors.push(`exemplar path doesn't exist: ${ex.path}`)
      return
    }
    if (ex.symbol === undefined) return
    if (typeof ex.symbol !== "string" || ex.symbol === "") {
      errors.push(`exemplars[${i}].symbol must be a non-empty string`)
      return
    }
    const text = readTextFile(join(root, ex.path))
    if (text === null || !hasWholeWord(text, ex.symbol)) {
      errors.push(`exemplar symbol ${ex.symbol} not found in ${ex.path}`)
    }
  })
  return errors
}
