---
name: init
description: Set up chochin in this repo, or in the repos a context folder holds (.chochin.yaml, tags.yaml, tools/chochin.mjs, and the chochin permission and install nudge in .claude/settings.json), then go through what chochin lint finds
disable-model-invocation: true
allowed-tools: Bash(chochin:*)
---

# Set up chochin

`chochin repos` has just run here, listing the git repos below this folder and the one holding it:

!`chochin repos 2>&1`

Go through it with the person. Don't edit, commit or push anything they haven't asked for.

1. If it failed (no git repo, no Node), say what to do about it and stop.
2. Pick the repos:
   - One repo listed: run `chochin init`.
   - More: show the list as printed, and ask which to set up: numbers, "all" (every repo not set up) or
     "none". Wait for the answer, then run `chochin init <path>...` once with the paths they picked, as
     listed. On "none", stop.
   - If "all" takes in the repo marked "(this folder's repo)", say before running anything that it gives the
     folder records and a copy of chochin of its own, which a folder needs only if it has decisions about its
     own files; the repos below get set up either way. Ask whether to include it, and wait.
3. For each repo, say what it wrote and what it kept, in a line or two. Run in a folder holding the repos, it
   also gives the folder's `.claude/settings.json` the permission and the install nudge; say so.
4. If lint found errors in a repo, sort them by folder:
   - Markers in fixtures, test data, generated or vendored code: offer the `skip:` line for that repo's
     `.chochin.yaml` with those folders. On a yes, edit it and run `chochin -C <path> lint` again.
   - Errors in the records themselves: those are fixed through the chochin:maintaining-decisions skill.

   If the Stop hook reports these errors when you finish, and the person hasn't picked a fix yet, answer it by
   saying the errors wait on their choice, not by editing.
5. The next steps, from the output: commit the files it wrote, in each repo it set up, and the folder's
   settings if it wrote them; run
   `node tools/chochin.mjs lint` in each one's CI on every pull request; and have each person install the
   plugin once.
