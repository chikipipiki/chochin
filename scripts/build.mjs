// @ts-check
import { readFileSync } from "node:fs"
import { build } from "esbuild"

const { version } = JSON.parse(readFileSync(new URL("../plugin/.claude-plugin/plugin.json", import.meta.url), "utf8"))

await build({
  entryPoints: ["src/cli.mjs"],
  outfile: "plugin/lib/chochin.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node18",
  // WHY: picomatch is CommonJS and calls require(), which an ESM bundle only has through createRequire.
  banner: {
    js: `// chochin ${version}\nimport { createRequire } from "node:module"; const require = createRequire(import.meta.url);`,
  },
})
