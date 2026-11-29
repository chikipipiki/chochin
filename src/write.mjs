// @ts-check
import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve as resolvePath, sep } from "node:path"
import { isMap, isScalar, isSeq } from "yaml"
import { CliError, listFiles } from "./repo.mjs"
import { SLUG_RE, findRecord, recordDir, section, status, writeFrontmatter, writeRecord } from "./load.mjs"
import { MAX_TAGS, exemplarErrors, scopeErrors } from "./lint.mjs"
import { assertKnownTags, loadVocabulary, suggestTags } from "./tags.mjs"

/** @param {Date} d */
function isoDate(d) {
  const pad = (/** @type {number} */ n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** @param {string} slug */
function titleFromSlug(slug) {
  const words = slug.replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The guidance each template section starts with. HTML comments don't count as content in lint. */
const GUIDANCE = {
  accepted: {
    Context: "The forces at play: what problem made a decision necessary.",
    Decision: "One or two sentences, stated so they can be applied. The first sentence is the summary line.",
    Why: "The reasons. Each rejected alternative gets one line.",
    Consequences: "What becomes easier, what becomes harder, what follows from this.",
    Reuse: "What a fresh session would otherwise build from scratch, and what to use instead.",
  },
  undecided: {
    Context: "The open problem, in one or two sentences. The first sentence is the summary line.",
    Options: "Each option with its cost, one short paragraph or a few bullets each.",
    "Current state": "Which option the code follows today, as one bullet per option, each naming the files that follow it.",
  },
}

/** @param {string} text */
const guidance = (text) => `\n<!-- ${text} -->\n\n`

/** @param {Record<string, string>} sections */
const templateBody = (sections) =>
  Object.entries(sections)
    .map(([name, text]) => `## ${name}\n${guidance(text)}`)
    .join("")

/**
 * @param {string} slug
 * @param {{ status: "accepted" | "undecided", today: Date }} opts
 */
export function template(slug, { status, today }) {
  const fm = [
    `status: ${status}`,
    `date: ${isoDate(today)}`,
    "tags: []",
    "scope: []",
    "exemplars: []",
  ]
  if (status === "accepted") fm.push("supersedes: []", "superseded-by: null")
  const body = templateBody(GUIDANCE[status]).trimEnd() + "\n"
  return `---\n${fm.join("\n")}\n---\n\n# ${titleFromSlug(slug)}\n\n${body}`
}

/**
 * @param {string} root @param {string} slug
 * @param {{ status?: string, supersedes?: string, today?: Date }} opts
 * @returns {string} the new record's repo-relative path
 */
export function createRecord(root, slug, opts) {
  const recordStatus = opts.status ?? "accepted"
  if (recordStatus !== "accepted" && recordStatus !== "undecided") {
    throw new CliError("--status for a new record is accepted or undecided", 2)
  }
  if (opts.supersedes && recordStatus !== "accepted") {
    throw new CliError("only an accepted record can supersede another", 2)
  }
  if (!SLUG_RE.test(slug)) throw new CliError(`"${slug}" is not a valid slug (lowercase words joined by -)`, 1)
  const file = `${recordDir(root)}/${slug}.md`
  if (existsSync(join(root, file))) throw new CliError(`${file} already exists`, 1)

  if (opts.supersedes) assertSupersedable(root, opts.supersedes)

  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), template(slug, { status: recordStatus, today: opts.today ?? new Date() }))
  if (opts.supersedes) supersede(root, opts.supersedes, slug)
  return file
}

/** @param {string} root @param {string} slug */
function assertSupersedable(root, slug) {
  const record = findRecord(root, slug)
  if (!record) throw new CliError(`no record named ${slug}`, 1)
  if (status(record) !== "accepted") {
    throw new CliError(`${slug} is ${status(record)}; only an accepted record can be superseded`, 1)
  }
  return record
}

/**
 * Sets a frontmatter value in place, so a comment attached to the old value survives.
 * @param {import("yaml").Document} doc @param {string} key @param {unknown} value
 */
function setValue(doc, key, value) {
  const node = doc.get(key, true)
  if (isScalar(node)) node.value = value
  else doc.set(key, value)
}

/**
 * Marks `oldSlug` superseded by `newSlug` and links both sides through the YAML document, so other
 * fields keep their order and comments.
 * @param {string} root @param {string} oldSlug @param {string} newSlug
 */
export function supersede(root, oldSlug, newSlug) {
  if (oldSlug === newSlug) throw new CliError("a record can't supersede itself", 2)
  const older = assertSupersedable(root, oldSlug)
  const newer = findRecord(root, newSlug)
  if (!newer) throw new CliError(`no record named ${newSlug}`, 1)
  if (status(newer) !== "accepted") {
    throw new CliError(`${newSlug} is ${status(newer)}; the superseding record must be accepted`, 1)
  }
  if (!older.doc || older.doc.errors.length > 0 || !newer.doc || newer.doc.errors.length > 0) {
    throw new CliError("both records need valid frontmatter; run chochin lint", 1)
  }

  setValue(older.doc, "status", "superseded")
  setValue(older.doc, "superseded-by", newSlug)

  const list = newer.doc.get("supersedes", true)
  if (isSeq(list)) {
    if (!list.items.some((item) => isScalar(item) && item.value === oldSlug)) list.add(oldSlug)
  } else {
    newer.doc.set("supersedes", newer.doc.createNode([oldSlug], { flow: true }))
  }

  writeFrontmatter(root, older)
  writeFrontmatter(root, newer)
}

/** @param {string} root @param {string} slug */
function requireRecord(root, slug) {
  const record = findRecord(root, slug)
  if (!record) throw new CliError(`no record named ${slug}`, 1)
  if (!record.doc || record.doc.errors.length > 0) throw new CliError(`fix the frontmatter of ${record.file} first`, 1)
  return { record, doc: record.doc }
}

/**
 * Replaces a list field. An existing list node is reused so a comment on it survives.
 * @param {import("yaml").Document} doc @param {string} key @param {unknown[]} values @param {boolean} flow
 */
function setList(doc, key, values, flow) {
  const fresh = doc.createNode(values)
  if (isSeq(fresh)) {
    fresh.flow = flow
    for (const item of fresh.items) if (isMap(item)) item.flow = true
  }
  const existing = doc.get(key, true)
  if (isSeq(existing) && isSeq(fresh)) {
    existing.items = fresh.items
    existing.flow = flow
  } else {
    doc.set(key, fresh)
  }
}

/**
 * Parses `path` or `path#symbol`; the path is relative to the current directory, like `for`.
 * @param {string} root @param {string} cwd @param {string} spec
 */
function parseExemplar(root, cwd, spec) {
  const hash = spec.indexOf("#")
  const rawPath = hash < 0 ? spec : spec.slice(0, hash)
  const symbol = hash < 0 ? undefined : spec.slice(hash + 1)
  const abs = resolvePath(cwd, rawPath)
  const resolved = existsSync(abs) ? realpathSync.native(abs) : abs
  const rel = relative(root, resolved)
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) throw new CliError(`${rawPath} is outside the repo`, 2)
  const path = rel.split(sep).join("/")
  return symbol === undefined ? { path } : { path, symbol }
}

/**
 * Sets tags, scope and exemplars on a record. Every given field replaces the old value; the new values
 * are validated together, and on any error nothing is written.
 * @param {string} root @param {string} cwd @param {string} slug
 * @param {{ tags?: string, scope?: string[], exemplar?: string[], "no-exemplars"?: boolean }} opts
 * @returns {string[]} the fields that were set
 */
export function setFields(root, cwd, slug, opts) {
  const { exemplar, scope } = opts
  const clearExemplars = opts["no-exemplars"] === true
  if (opts.tags === undefined && scope === undefined && exemplar === undefined && !clearExemplars) {
    throw new CliError("set needs --tags, --scope, --exemplar or --no-exemplars", 2)
  }
  if (exemplar !== undefined && clearExemplars) throw new CliError("--exemplar and --no-exemplars conflict", 2)
  const { record, doc } = requireRecord(root, slug)
  const files = listFiles(root)
  /** @type {string[]} */
  const errors = []
  /** @type {string[]} */
  const set = []

  if (opts.tags !== undefined) {
    const tags = [...new Set(opts.tags.split(",").map((t) => t.trim()).filter(Boolean))]
    // An empty list clears the tags, so a wrong guess can be undone; lint still fails until a tag is set.
    if (tags.length > MAX_TAGS) errors.push(`takes at most ${MAX_TAGS} tags, got ${tags.length}`)
    const vocab = loadVocabulary(root)
    try {
      assertKnownTags(vocab, tags)
      const matched = new Set(suggestTags(vocab, record, [], Infinity).map((s) => s.tag))
      for (const t of tags.filter((t) => !matched.has(t))) {
        errors.push(
          `tag "${t}": none of its words appear in the record; pick from the ranking, or if it is the right tag, add the word the record uses: chochin tags edit ${t} --add <word>`,
        )
      }
    } catch (e) {
      if (!(e instanceof CliError)) throw e
      errors.push(e.message)
    }
    set.push("tags")
    setList(doc, "tags", tags, true)
  }
  if (scope !== undefined) {
    errors.push(...scopeErrors(files, scope))
    set.push("scope")
    setList(doc, "scope", scope, false)
  }
  if (exemplar !== undefined || clearExemplars) {
    const exemplars = (exemplar ?? []).map((spec) => parseExemplar(root, cwd, spec))
    errors.push(...exemplarErrors(root, files, exemplars))
    set.push("exemplars")
    setList(doc, "exemplars", exemplars, clearExemplars)
  }
  if (errors.length > 0) throw new CliError(errors.join("\n"), 1)
  writeFrontmatter(root, record)
  return set
}

/**
 * Withdraws a record with no replacement and records why in a closing `## Deprecated` section.
 * @param {string} root @param {string} slug @param {{ reason?: string, today?: Date }} opts
 */
export function deprecate(root, slug, opts) {
  const reason = opts.reason?.trim()
  if (!reason) throw new CliError("deprecate needs --reason", 2)
  const { record, doc } = requireRecord(root, slug)
  const current = status(record)
  if (current !== "accepted" && current !== "undecided") {
    throw new CliError(`${slug} is ${current}; only an accepted or undecided record can be deprecated`, 1)
  }
  setValue(doc, "status", "deprecated")
  const last = record.sections[record.sections.length - 1]
  if (last) last.body = last.body.trimEnd() + "\n\n"
  record.sections.push({ name: "Deprecated", body: `\n${isoDate(opts.today ?? new Date())}: ${reason}\n` })
  writeRecord(root, record)
}

/**
 * Turns an undecided record into an accepted one. Context stays; the accepted sections follow as an
 * empty template, so lint fails until they're written; the options and the interim state move into a
 * closing `## Options considered` section.
 * @param {string} root @param {string} slug @param {{ today?: Date }} opts
 */
export function resolve(root, slug, opts) {
  const { record, doc } = requireRecord(root, slug)
  if (status(record) !== "undecided") throw new CliError(`${slug} is ${status(record)}, not undecided`, 1)
  setValue(doc, "status", "accepted")
  setValue(doc, "date", isoDate(opts.today ?? new Date()))
  if (!doc.has("supersedes")) doc.set("supersedes", doc.createNode([], { flow: true }))
  if (!doc.has("superseded-by")) doc.set("superseded-by", null)

  const context = section(record, "Context")
  const options = section(record, "Options")
  const interim = section(record, "Current state")
  const others = record.sections.filter((s) => !["Context", "Options", "Current state"].includes(s.name))
  const { Context, ...rest } = GUIDANCE.accepted
  const considered = [
    options ? options.body.trim() : "",
    interim ? `### Interim state before the decision\n\n${interim.body.trim()}` : "",
  ].filter(Boolean)

  record.sections = [
    { name: "Context", body: context ? context.body : guidance(Context) },
    ...Object.entries(rest).map(([name, text]) => ({ name, body: guidance(text) })),
    ...(considered.length > 0 ? [{ name: "Options considered", body: `\n${considered.join("\n\n")}\n\n` }] : []),
    ...others,
  ]
  writeRecord(root, record)
}
