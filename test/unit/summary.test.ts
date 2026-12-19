import { describe, expect, it } from "vitest"
import { AdrRecord, SUMMARY_MAX, summaryLine } from "../../src/records/record.ts"
import { record } from "../fixture.ts"

const summaryOf = (decision: string): string =>
  AdrRecord.parse("x", "docs/chochin/adr/x.md", record({ decision })).summary

describe("record summary line", () => {
  it("ends at the first sentence end outside inline code", () => {
    expect(summaryOf("Do the thing. Then more.")).toBe("Do the thing.")
  })

  it("never ends a sentence at a `?` or `.` inside backticks", () => {
    const decision =
      'Model a colour as `Colour = { kind: "key", key } | { kind: "custom", light?, dark?, darkAuto? }` in the store. Then more.'
    expect(summaryOf(decision)).toBe(
      'Model a colour as `Colour = { kind: "key", key } | { kind: "custom", light?, dark?, darkAuto? }` in the store.',
    )
  })

  it("matches code spans by backtick run length", () => {
    expect(summaryLine("Use ``a ` b? c`` here. More.")).toBe("Use ``a ` b? c`` here.")
  })

  it("treats an unclosed backtick as literal text", () => {
    expect(summaryLine("Quote ` marks? Sure. More.")).toBe("Quote ` marks?")
  })

  it("caps a long line at a word boundary with an ellipsis", () => {
    const long = `${"word ".repeat(100).trim()}.`
    const line = summaryLine(long)
    expect(line.length).toBeLessThanOrEqual(SUMMARY_MAX)
    expect(line.endsWith("word…")).toBe(true)
  })

  it("closes a code span the cap cuts open", () => {
    const long = `Start ${"x ".repeat(120)}\`${"code ".repeat(60)}\` end.`
    const line = summaryLine(long)
    expect(line.endsWith("`…")).toBe(true)
    expect((line.match(/`/g) ?? []).length % 2).toBe(0)
  })

  it("leaves short lines without a sentence end whole", () => {
    expect(summaryLine("No full stop here")).toBe("No full stop here")
  })
})
