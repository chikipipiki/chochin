// @ts-check
import { basename } from "node:path"
import { fileURLToPath } from "node:url"

/** Path to the committed single-file bundle; when running bundled, returns itself. */
export function bundlePath() {
  const self = fileURLToPath(import.meta.url)
  return basename(self) === "chochin.mjs"
    ? self
    : fileURLToPath(new URL("../../plugins/chochin/lib/chochin.mjs", import.meta.url))
}
