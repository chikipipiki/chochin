import { defineConfig } from "vitest/config"

export default defineConfig({
  // WHY: every hook call spawns git, which is several times slower on Windows runners.
  test: { testTimeout: process.platform === "win32" ? 30_000 : 5_000 },
})
