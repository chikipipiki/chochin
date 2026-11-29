# Antigravity (`.agents/`) Workspace Customizations

This directory holds project-scoped Antigravity (`agy`) customizations.

## Structure

- `skills/<skill-name>/SKILL.md` — Drop local skills here (YAML frontmatter with `name` and `description`). Optional subdirs: `scripts/`, `references/`, `examples/`, `resources/`.
- `skills.json` — Register external or shared skill directories (`entries` / `inherits`).
- `rules/*.md` — Workspace rule files (keep concise; root rules live in `../AGENTS.md`).
- `plugins/<plugin-name>/` — Bundled plugins (`plugin.json` or `.antigravity-plugin/plugin.json`, optional root-level `hooks.json`, `mcp_config.json`, `rules/AGENTS.md`, `skills/`).
- `plugins.json` — Register external or shared plugin directories (`entries` / `inherits`); `plugins/chochin/` is registered here via `{"entries": [{"path": "plugins"}]}`.
- `hooks.json` — Workspace lifecycle hooks (`SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`).

## Linking External Skills (`skills.json`)

```json
{
  "entries": [
    { "path": "~/path/to/your/skills" }
  ]
}
```

Use `include_only` or `exclude` arrays on an entry to filter specific skill directories.
