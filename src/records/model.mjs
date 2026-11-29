// @ts-check
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { isMap, isScalar } from "yaml"
import { recordDir } from "../core/config.mjs"
import { parseFrontmatter } from "../core/fs.mjs"

export const STATUSES = ["accepted", "undecided", "superseded", "deprecated"]

/** Frontmatter keys in canonical serialization order. */
export const FRONTMATTER_KEYS = ["status", "date", "tags", "scope", "exemplars", "supersedes", "superseded-by"]

/** YAML formatting style: compact flow collections without line wrapping. */
export const YAML_STYLE = { flowCollectionPadding: false, lineWidth: 0 }

/**
 * @typedef {{ name: string, body: string }} Section
 * @typedef {{
 *   slug: string,
 *   file: string,
 *   frontmatterRaw: string | null,
 *   rest: string,
 *   doc: import("yaml").Document | null,
 *   fm: Record<string, any>,
 *   titles: string[],
 *   preamble: string,
 *   sections: Section[],
 * }} AdrRecord
 */

/**
 * Parses an ADR Markdown file into frontmatter, `# Title` lines, and `##` sections.
 * Respects fenced code blocks by tracking fence character and opening length (so 4-backtick fences
 * wrapping 3-backtick examples do not corrupt section boundaries).
 * @param {string} slug @param {string} file @param {string} text
 * @returns {AdrRecord}
 */
export function parseRecord(slug, file, text) {
  const { frontmatterRaw, body: rest, doc, data: fm } = parseFrontmatter(text)

  /** @type {string[]} */
  const titles = []
  /** @type {Section[]} */
  const sections = []
  let preamble = ""
  /** @type {{ char: string, len: number } | null} */
  let fence = null

  for (const line of rest.split("\n")) {
    const fenceMatch = /^\s*(`{3,}|~{3,})(.*)$/.exec(line)
    if (fenceMatch) {
      const marker = fenceMatch[1]
      const info = fenceMatch[2].trim()
      if (!fence) {
        fence = { char: marker[0], len: marker.length }
      } else if (marker[0] === fence.char && marker.length >= fence.len && info === "") {
        fence = null
      }
    }

    const heading = fence ? null : /^(#{1,2}) (.*)$/.exec(line)
    if (heading?.[1] === "##") {
      sections.push({ name: heading[2].trim(), body: "" })
      continue
    }
    if (heading?.[1] === "#") titles.push(heading[2].trim())
    const current = sections[sections.length - 1]
    if (current) current.body += line + "\n"
    else preamble += line + "\n"
  }

  return { slug, file, frontmatterRaw, rest, doc, fm, titles, preamble, sections }
}

/** @param {string} root */
export function recordFiles(root) {
  const dir = join(root, recordDir(root))
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name !== "README.md")
    .sort()
}

/** @param {string} root @returns {AdrRecord[]} */
export function loadRecords(root) {
  const dir = recordDir(root)
  return recordFiles(root).map((name) => {
    const file = `${dir}/${name}`
    return parseRecord(name.slice(0, -3), file, readFileSync(join(root, file), "utf8"))
  })
}

/** @param {string} root @param {string} slug */
export function findRecord(root, slug) {
  return loadRecords(root).find((r) => r.slug === slug)
}

/** @param {import("yaml").Document} doc */
function frontmatterText(doc) {
  if (isMap(doc.contents)) {
    const rank = (/** @type {any} */ pair) => {
      const i = FRONTMATTER_KEYS.indexOf(String(isScalar(pair.key) ? pair.key.value : pair.key))
      return i === -1 ? FRONTMATTER_KEYS.length : i
    }
    doc.contents.items.sort((a, b) => rank(a) - rank(b))
  }
  return doc.toString(YAML_STYLE)
}

/** Writes a record's edited frontmatter back while leaving prose untouched. @param {string} root @param {AdrRecord} record */
export function writeFrontmatter(root, record) {
  if (!record.doc) throw new Error(`${record.file} has no frontmatter`)
  writeFileSync(join(root, record.file), `---\n${frontmatterText(record.doc)}---\n${record.rest}`)
}

/** Writes a record whose sections were edited. @param {string} root @param {AdrRecord} record */
export function writeRecord(root, record) {
  if (!record.doc) throw new Error(`${record.file} has no frontmatter`)
  const body = record.preamble + record.sections.map((s) => `## ${s.name}\n${s.body}`).join("")
  const text = `---\n${frontmatterText(record.doc)}---\n${body}`
  writeFileSync(join(root, record.file), text.trimEnd() + "\n")
}

/** @param {AdrRecord} record @param {string} name */
export function section(record, name) {
  return record.sections.find((s) => s.name === name)
}

/** Strips HTML guidance comments from a section body. @param {string} body */
export function sectionContent(body) {
  return body.replace(/<!--[\s\S]*?-->/g, "").trim()
}

/** @param {AdrRecord} record */
export function title(record) {
  return record.titles[0] ?? record.slug
}

/** @param {AdrRecord} record */
export function status(record) {
  return typeof record.fm.status === "string" ? record.fm.status : "unknown"
}

/** First sentence of `## Decision`, or of `## Context` for an undecided record. @param {AdrRecord} record */
export function summary(record) {
  const s = section(record, status(record) === "undecided" ? "Context" : "Decision")
  if (!s) return ""
  const paragraph = sectionContent(s.body).split(/\n\s*\n/)[0] ?? ""
  const flat = paragraph.replace(/\s+/g, " ").trim()
  const sentence = /^(.+?[.!?])(\s|$)/.exec(flat)
  return sentence ? sentence[1] : flat
}

/** @param {AdrRecord} record */
export function date(record) {
  return typeof record.fm.date === "string" ? record.fm.date : ""
}
