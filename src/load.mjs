// @ts-check
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { isMap, isScalar, parseDocument } from "yaml"
import { config } from "./config.mjs"

/** The repo-relative folder holding the records. @param {string} root */
export const recordDir = (root) => config(root).records
/** @param {string} root */
export const tagsFile = (root) => `${recordDir(root)}/tags.yaml`
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const STATUSES = ["accepted", "undecided", "superseded", "deprecated"]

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
 * Splits a record into frontmatter, title lines and `##` sections. Headings inside fenced code
 * blocks are not headings.
 * @param {string} slug @param {string} file @param {string} text
 * @returns {AdrRecord}
 */
export function parseRecord(slug, file, text) {
  const normalized = text.replace(/\r\n/g, "\n")
  const fmMatch = /^---\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(normalized)
  const frontmatterRaw = fmMatch ? (fmMatch[1] ?? "") : null
  const rest = fmMatch ? normalized.slice(fmMatch[0].length) : normalized
  const doc = frontmatterRaw === null ? null : parseDocument(frontmatterRaw)
  const parsed = doc && doc.errors.length === 0 ? doc.toJS() : null
  const fm = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}

  /** @type {string[]} */
  const titles = []
  /** @type {Section[]} */
  const sections = []
  let preamble = ""
  let inFence = false
  for (const line of rest.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    const heading = inFence ? null : /^(#{1,2}) (.*)$/.exec(line)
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
  return recordFiles(root).map((name) => {
    const file = `${recordDir(root)}/${name}`
    return parseRecord(name.slice(0, -3), file, readFileSync(join(root, file), "utf8"))
  })
}

/** @param {string} root @param {string} slug */
export function findRecord(root, slug) {
  return loadRecords(root).find((r) => r.slug === slug)
}

/** The frontmatter keys, in the order every write puts them. */
export const FRONTMATTER_KEYS = ["status", "date", "tags", "scope", "exemplars", "supersedes", "superseded-by"]

/** How every YAML write is styled: `[a, b]`, `{path: x}`, and no wrapping, so a flow entry stays on one line. */
export const YAML_STYLE = { flowCollectionPadding: false, lineWidth: 0 }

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

/**
 * Writes a record's edited frontmatter document back, leaving the body untouched.
 * @param {string} root @param {AdrRecord} record
 */
export function writeFrontmatter(root, record) {
  if (!record.doc) throw new Error(`${record.file} has no frontmatter`)
  writeFileSync(join(root, record.file), `---\n${frontmatterText(record.doc)}---\n${record.rest}`)
}

/**
 * Writes a record whose sections were edited: frontmatter, the text before the first section, then
 * each section in order.
 * @param {string} root @param {AdrRecord} record
 */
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

/** Section text without HTML comments, so the template's guidance doesn't count as content. @param {string} body */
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
