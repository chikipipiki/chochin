import { chmodSync, readFileSync } from "node:fs"
import { build } from "esbuild"

interface Manifest {
  version?: string
  plugins?: readonly { version?: string }[]
}

const readJson = (rel: string): Manifest => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8")) as Manifest

const { version } = readJson("../package.json")
if (typeof version !== "string" || version.length === 0) {
  throw new Error("Missing or empty version in package.json")
}
const manifests = [
  "../plugins/chochin/.antigravity-plugin/plugin.json",
  "../plugins/chochin/.claude-plugin/plugin.json",
]
const marketplace = "../.claude-plugin/marketplace.json"
const versions: [string, unknown][] = [
  ...manifests.map((rel): [string, unknown] => [rel, readJson(rel).version]),
  [`${marketplace} plugins[0]`, readJson(marketplace).plugins?.[0]?.version],
]
for (const [where, found] of versions) {
  if (found !== version) {
    throw new Error(`Version mismatch: package.json is ${version}, but ${where} is ${String(found)}`)
  }
}

const outfile = "plugins/chochin/lib/chochin.mjs"

await build({
  entryPoints: ["src/cli/index.ts"],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node18",
  // WHY: picomatch is CommonJS and calls require(), which an ESM bundle only has through createRequire.
  banner: {
    js: `// chochin ${version}\nimport { createRequire } from "node:module"; const require = createRequire(import.meta.url);`,
  },
})

const built = readFileSync(outfile, "utf8")
if (!built.startsWith("#!/usr/bin/env node\n")) {
  throw new Error(`Expected ${outfile} to start with #!/usr/bin/env node`)
}
if (!built.includes(`// chochin ${version}`)) {
  throw new Error(`Expected ${outfile} to contain // chochin ${version}`)
}
chmodSync(outfile, 0o755)
