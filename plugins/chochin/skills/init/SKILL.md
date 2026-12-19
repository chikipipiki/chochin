---
name: init
description: Initialize Chochin in one or more git repositories (.chochin.yaml and docs/chochin/tags.yaml), run initial chochin lint, and configure skip paths.
---

# Set up chochin

Use the `chochin` CLI command provided at session start (or `chochin` on `PATH`) for every command below.
If session start named none and `chochin` is not on `PATH`, run `node "<this skill's folder>/../../lib/chochin.mjs"`.
Don't edit, commit or push anything the person hasn't asked for.

0. Run `<chochin> repos` in the current folder to list the git repos below it and the one holding it, then
   go through the output with the person.
1. If it failed (no git repo, no Node), say what to do about it and stop.
2. Pick the repos:
   - One repo listed: run `<chochin> init <path>` with the path as listed (`.` for this folder's repo).
   - More: show the list as printed, and ask which to set up: numbers, "all" (every repo not set up) or
     "none". Wait for the answer, then run `<chochin> init <path>...` once with the paths they picked, as
     listed. On "none", stop.
   - If "all" takes in the repo marked "(this folder's repo)", say before running anything that it gives the
     folder its own `.chochin.yaml` and records folder, which a folder needs only if it has decisions about
     its own files; the repos below get set up either way. Ask whether to include it, and wait.
3. For each repo, say what it wrote and what it kept, in a line or two.
4. If lint found errors in a repo, sort them by folder:
   - Markers in fixtures, test data, generated or vendored code: offer the `skip:` line for that repo's
     `.chochin.yaml` with those folders, globs quoted (`skip: [test/, "**/fixtures/**"]`). On a yes, edit it
     and run `<chochin> -C <path> lint` again.
   - Errors in the records themselves: those are fixed through the `maintain` skill.

   If the Stop hook reports these errors when you finish, and the person hasn't picked a fix yet, answer it by
   saying the errors wait on their choice, not by editing.
5. Next steps: commit the files it wrote in each repo it set up; run `npx chochin lint --base origin/<base branch>` in
   each repo's CI on every pull request (GitHub Actions: `--base origin/${{ github.base_ref || github.event.repository.default_branch }}`, checkout with
   `fetch-depth: 0`); and have each person enable the chochin plugin for their coding harness.
