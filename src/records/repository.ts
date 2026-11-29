import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve as resolvePath } from "node:path"
import { isMap, isScalar, isSeq, type Document } from "yaml"
import { recordDir } from "../core/config.ts"
import { CliError } from "../core/errors.ts"
import { listFiles } from "../core/git.ts"
import { isWithinRoot, resolveRealPath, toPosix } from "../core/paths.ts"
import { SLUG_RE } from "../vocab/stem.ts"
import { Vocabulary } from "../vocab/vocabulary.ts"
import { AdrRecord, type Exemplar } from "./record.ts"
import { MAX_TAGS, exemplarErrors, scopeErrors } from "./validate.ts"

export interface CreateRecordOptions {
  status?: string
  supersedes?: string
  today?: Date
}

export interface SetFieldsOptions {
  tags?: string
  scope?: string[]
  exemplar?: string[]
  noExemplars?: boolean
  vocab?: Vocabulary
  record?: AdrRecord
}

export interface SetFieldsResult {
  fields: string[]
  warnings: string[]
}

export interface MergeTagResult {
  readonly retagged: number
  readonly renamed: boolean
}

function isoDate(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function titleFromSlug(slug: string): string {
  const words = slug.replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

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
} as const

const guidance = (text: string): string => `\n<!-- ${text} -->\n\n`

const templateBody = (sections: Record<string, string>): string =>
  Object.entries(sections)
    .map(([name, text]) => `## ${name}\n${guidance(text)}`)
    .join("")

function template(slug: string, { status: recStatus, today }: { status: "accepted" | "undecided"; today: Date }): string {
  const fm = [
    `status: ${recStatus}`,
    `date: ${isoDate(today)}`,
    "tags: []",
    "scope: []",
    "exemplars: []",
  ]
  if (recStatus === "accepted") fm.push("supersedes: []", "superseded-by: null")
  const body = templateBody(GUIDANCE[recStatus]).trimEnd() + "\n"
  return `---\n${fm.join("\n")}\n---\n\n# ${titleFromSlug(slug)}\n\n${body}`
}

function setValue(doc: Document, key: string, value: unknown): void {
  const node = doc.get(key, true)
  if (isScalar(node)) node.value = value
  else doc.set(key, value)
}

function setList(doc: Document, key: string, values: unknown[], flow: boolean): void {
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

/** Parses `path` or `path#symbol` relative to `cwd`, resolving symlinks even when the target doesn't exist yet. */
function parseExemplar(root: string, cwd: string, spec: string): Exemplar {
  const hash = spec.indexOf("#")
  const rawPath = hash < 0 ? spec : spec.slice(0, hash)
  const symbol = hash < 0 ? undefined : spec.slice(hash + 1)
  const abs = resolvePath(cwd, rawPath)
  const resolved = resolveRealPath(abs) ?? abs
  const rel = relative(root, resolved)
  if (rel === "" || !isWithinRoot(rel)) throw new CliError(`${rawPath} is outside the repo`, 2)
  const path = toPosix(rel)
  return symbol === undefined ? { path } : { path, symbol }
}

export class RecordRepository {
  readonly root: string

  constructor(root: string) {
    this.root = root
  }

  recordFiles(): string[] {
    const dir = join(this.root, recordDir(this.root))
    if (!existsSync(dir)) return []
    return readdirSync(dir)
      .filter((name) => name.endsWith(".md") && name !== "README.md")
      .sort()
  }

  loadAll(): AdrRecord[] {
    const dir = recordDir(this.root)
    return this.recordFiles().map((name) => {
      const file = `${dir}/${name}`
      return AdrRecord.parse(name.slice(0, -3), file, readFileSync(join(this.root, file), "utf8"))
    })
  }

  find(slug: string): AdrRecord | undefined {
    const name = `${slug}.md`
    if (!this.recordFiles().includes(name)) return undefined
    const file = `${recordDir(this.root)}/${name}`
    return AdrRecord.parse(slug, file, readFileSync(join(this.root, file), "utf8"))
  }

  /** Writes a record's edited frontmatter back while leaving prose untouched. */
  writeFrontmatter(record: AdrRecord): void {
    writeFileSync(join(this.root, record.file), record.serializeFrontmatter())
  }

  /** Writes a record whose sections were edited. */
  write(record: AdrRecord): void {
    writeFileSync(join(this.root, record.file), record.serialize())
  }

  private assertSupersedable(slug: string): AdrRecord {
    const record = this.find(slug)
    if (!record) throw new CliError(`no record named ${slug}`, 1)
    if (record.status !== "accepted") {
      throw new CliError(`${slug} is ${record.status}; only an accepted record can be superseded`, 1)
    }
    return record
  }

  private requireRecord(slug: string, preloaded?: AdrRecord): { record: AdrRecord; doc: Document } {
    const record = preloaded ?? this.find(slug)
    if (!record) throw new CliError(`no record named ${slug}`, 1)
    if (!record.doc || record.doc.errors.length > 0) {
      throw new CliError(`fix the frontmatter of ${record.file} first`, 1)
    }
    return { record, doc: record.doc }
  }

  create(slug: string, opts: CreateRecordOptions = {}): string {
    const recordStatus = opts.status ?? "accepted"
    if (recordStatus !== "accepted" && recordStatus !== "undecided") {
      throw new CliError("--status for a new record is accepted or undecided", 2)
    }
    if (opts.supersedes && recordStatus !== "accepted") {
      throw new CliError("only an accepted record can supersede another", 2)
    }
    if (!SLUG_RE.test(slug)) throw new CliError(`"${slug}" is not a valid slug (lowercase words joined by -)`, 1)
    const file = `${recordDir(this.root)}/${slug}.md`
    if (existsSync(join(this.root, file))) throw new CliError(`${file} already exists`, 1)

    if (opts.supersedes) this.assertSupersedable(opts.supersedes)

    mkdirSync(dirname(join(this.root, file)), { recursive: true })
    writeFileSync(join(this.root, file), template(slug, { status: recordStatus, today: opts.today ?? new Date() }))
    if (opts.supersedes) this.supersede(opts.supersedes, slug)
    return file
  }

  /**
   * Sets tags, scope, and exemplars on a record. Returns `{ fields, warnings }`.
   * Unknown tags and invalid pointers still fail hard; a valid tag whose keywords don't appear in the prose
   * emits a warning instead of blocking `set --tags`.
   */
  setFields(cwd: string, slug: string, opts: SetFieldsOptions): SetFieldsResult {
    const { exemplar, scope } = opts
    const clearExemplars = opts.noExemplars === true
    if (opts.tags === undefined && scope === undefined && exemplar === undefined && !clearExemplars) {
      throw new CliError("set needs --tags, --scope, --exemplar or --no-exemplars", 2)
    }
    if (exemplar !== undefined && clearExemplars) throw new CliError("--exemplar and --no-exemplars conflict", 2)
    const { record, doc } = this.requireRecord(slug, opts.record)
    let files: string[] | undefined
    const repoFiles = (): string[] => (files ??= listFiles(this.root))
    const errors: string[] = []
    const warnings: string[] = []
    const fields: string[] = []

    if (opts.tags !== undefined) {
      const tags = [
        ...new Set(
          opts.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        ),
      ]
      if (tags.length > MAX_TAGS) errors.push(`takes at most ${MAX_TAGS} tags, got ${tags.length}`)
      const vocab = opts.vocab ?? Vocabulary.load(this.root)
      try {
        vocab.assertKnown(tags)
        const matched = new Set(vocab.suggest(record, [], Infinity).map((s) => s.tag))
        for (const t of tags.filter((tag) => !matched.has(tag))) {
          warnings.push(
            `tag "${t}": none of its words appear in the record; if it fits, consider adding a word the record uses: chochin tags edit ${t} --add <word>`,
          )
        }
      } catch (e: unknown) {
        if (!(e instanceof CliError)) throw e
        errors.push(e.message)
      }
      fields.push("tags")
      setList(doc, "tags", tags, true)
    }
    if (scope !== undefined) {
      errors.push(...scopeErrors(repoFiles(), scope))
      fields.push("scope")
      setList(doc, "scope", scope, false)
    }
    if (exemplar !== undefined || clearExemplars) {
      const exemplars = (exemplar ?? []).map((spec) => parseExemplar(this.root, cwd, spec))
      errors.push(...exemplarErrors(this.root, exemplars.length > 0 ? repoFiles() : [], exemplars))
      fields.push("exemplars")
      setList(doc, "exemplars", exemplars, clearExemplars)
    }
    if (errors.length > 0) throw new CliError(errors.join("\n"), 1)
    this.writeFrontmatter(record)
    return { fields, warnings }
  }

  supersede(oldSlug: string, newSlug: string): void {
    if (oldSlug === newSlug) throw new CliError("a record can't supersede itself", 2)
    const older = this.assertSupersedable(oldSlug)
    const newer = this.find(newSlug)
    if (!newer) throw new CliError(`no record named ${newSlug}`, 1)
    if (newer.status !== "accepted") {
      throw new CliError(`${newSlug} is ${newer.status}; the superseding record must be accepted`, 1)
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

    this.writeFrontmatter(older)
    this.writeFrontmatter(newer)
  }

  resolve(slug: string, opts: { today?: Date } = {}): void {
    const { record, doc } = this.requireRecord(slug)
    if (record.status !== "undecided") throw new CliError(`${slug} is ${record.status}, not undecided`, 1)
    setValue(doc, "status", "accepted")
    setValue(doc, "date", isoDate(opts.today ?? new Date()))
    if (!doc.has("supersedes")) doc.set("supersedes", doc.createNode([], { flow: true }))
    if (!doc.has("superseded-by")) doc.set("superseded-by", null)

    const context = record.section("Context")
    const options = record.section("Options")
    const interim = record.section("Current state")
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
    this.write(record)
  }

  deprecate(slug: string, opts: { reason?: string; today?: Date } = {}): void {
    const reason = opts.reason?.trim()
    if (!reason) throw new CliError("deprecate needs --reason", 2)
    const { record, doc } = this.requireRecord(slug)
    const current = record.status
    if (current !== "accepted" && current !== "undecided") {
      throw new CliError(`${slug} is ${current}; only an accepted or undecided record can be deprecated`, 1)
    }
    setValue(doc, "status", "deprecated")
    const last = record.sections[record.sections.length - 1]
    if (last) last.body = last.body.trimEnd() + "\n\n"
    record.sections.push({ name: "Deprecated", body: `\n${isoDate(opts.today ?? new Date())}: ${reason}\n` })
    this.write(record)
  }

  /** Retags every record from `from` to `into` and folds `from`'s keywords + name into `into`. */
  mergeTag(from: string, into: string): MergeTagResult {
    if (from === into) throw new CliError("a tag can't be merged into itself", 2)
    if (!SLUG_RE.test(into)) throw new CliError(`"${into}" is not a valid tag (lowercase words joined by -)`, 1)
    const vocab = Vocabulary.load(this.root)
    if (!vocab.has(from)) throw new CliError(vocab.unknownTagMessage(from), 1)

    const records = this.loadAll().filter((r) => r.tags.includes(from))
    const broken = records.filter((r) => !r.doc || r.doc.errors.length > 0)
    if (broken.length > 0) {
      throw new CliError(`fix the frontmatter of ${broken.map((r) => r.file).join(", ")} first`, 1)
    }

    vocab.assertWritable()
    for (const r of records) {
      if (!r.doc) continue
      const seq = r.doc.get("tags", true)
      if (!isSeq(seq)) continue
      let hasInto = seq.items.some((item) => isScalar(item) && item.value === into)
      seq.items = seq.items.flatMap((item) => {
        if (!(isScalar(item) && item.value === from)) return [item]
        if (hasInto) return []
        hasInto = true
        item.value = into
        return [item]
      })
      this.writeFrontmatter(r)
    }
    const { renamed } = vocab.mergeEntry(from, into)
    return { retagged: records.length, renamed }
  }

  /** Removes a tag from the vocabulary once no record references it. */
  removeTag(name: string): void {
    const vocab = Vocabulary.load(this.root)
    if (!vocab.has(name)) throw new CliError(vocab.unknownTagMessage(name), 1)
    const users = this.loadAll().filter((r) => r.tags.includes(name))
    if (users.length > 0) {
      throw new CliError(`tag ${name} is used by ${users.map((r) => r.slug).join(", ")}; use tags merge instead`, 1)
    }
    vocab.removeEntry(name)
  }
}
