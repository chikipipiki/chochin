import { lint } from "../../records/lint.ts"
import type { PreparedStopCheck, StopCheck, StopCheckInput } from "./base.ts"

/**
 * Stop check that runs `chochin lint` against each dirty opted-in repo.
 */
export class LintStopCheck implements StopCheck {
  readonly id = "lint"

  prepare({ root, where, ctx }: StopCheckInput): PreparedStopCheck | null {
    const { errors } = lint(root)
    if (errors.length === 0) return null
    return {
      flagKeys: [],
      format(): string[] {
        return [
          `${ctx.cliCmd} lint found ${errors.length} error(s)${where}. Fix them before finishing; broken scope or exemplars are fixed with ${ctx.cliCmd} set, never by hand (${ctx.skillName} skill):`,
          ...errors.map((f) => `  ${f.where}: ${f.message}`),
        ]
      },
    }
  }
}
