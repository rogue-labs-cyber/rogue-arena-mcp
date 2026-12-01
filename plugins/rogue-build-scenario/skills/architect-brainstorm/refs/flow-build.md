# Flow — The Build

> Loaded by `architect-brainstorm` after Gate 2. Do not invoke as a skill.

## Canvas

Before catalog search, bind the canvas. Find or create it yourself; never ask the user to copy an ID.

1. Ask one question: build on an existing canvas, or a new one?
2. **Existing:** call `architect_canvas_list` (the user's own canvases; pass a literal `search` when the user named one) or `architect_canvas_list_team` (teammates' canvases). One match → confirm it by name. Several → show a short numbered list and ask which.
3. **New:** call `architect_canvas_create` with a new `clientCommandId` (a UUID) and the company name from `scenario_part1.yml` as `name`. It finishes in the background: it answers the action's `id`; follow it with `architect_canvas_action_status` (that `id` as `requestId`; load it with `discover_tools(search: "action_status")` if it is not listed) until `status` is succeeded, then take `result.canvasVersionId`. A retry reuses the same `clientCommandId`, so it never creates a second canvas.
4. Call `rogue_set_canvas` with the `canvasVersionId` before proceeding.

## Plugin mapping

Search the plugin catalog on the main agent (MCP tools required — subagents cannot access them). Use `architect_catalog_search` (`kind: "plugins"` and `kind: "templates"`) to find plugins and base templates for non-default machine roles. Standard roles (workstations, DCs, file servers) need no plugin entry.

**Surface Addon Config Samples during catalog search.** `architect_catalog_search({ kind: "plugins" })` names the candidates (it carries no sample count); `architect_catalog_get({ part: "full", plugin: [...] })` with their catalog ids returns each one's `addonConfigSamples` summaries (`{ sampleId, name, notes, language }`) without the code body. When a plugin candidate ships samples, list them in the Phase 3 visual so the user knows curated content exists — e.g., "Ghosts plugin (12 samples available — including 'office worker — Outlook + Chrome', 'developer — Stack Overflow + GitHub')." The implement step does the actual sample lookup at build time; this step just surfaces availability so the user can steer at Gate 3.

Once plugin mapping is determined, dispatch a **Haiku subagent** to generate `scenario_part3.yml`. Pass it: plugin mapping results, domain relationships, company size + security posture (for defaults), and paths to part1 + part2 YMLs. The subagent writes the file and returns.

If a requested role has no matching plugin, note the substitution and suggest alternatives.

Only map plugins, not params. Params belong to `refs/flow-implement.md`.

**Gate 3.** Present the plugin mapping (bullets, not code blocks). List substitutions with ⚠. Show defaults summary. **For each mapped plugin that ships samples, list the available sample notes (one line per sample) so the user can steer toward a preferred sample or defer the choice to the implement step.** Ask for swaps. On confirm, continue to the files-enrichment gate.

## Files enrichment

Hard gate — the implement step runs the whole build without further prompting, so commit this now.

<HARD-GATE>
One question. STOP. Wait for user response. Then write to `scenario_part1.yml`.
</HARD-GATE>

**Ask:**

> "One last thing before I validate and build — want me to seed realistic workplace files on each machine after deployment? Files pull from each user's role, hobbies, and `security_habits` — emails, docs, configs that look like real workplace artifacts. Once the build starts it runs straight through, so committing now keeps it hands-off.
>
> Recommended density per workstation by canvas size: small (3-8 machines) → 8 files; mid (8-15) → 12; large (15-25) → 15. Servers and DCs use platform defaults.
>
> Pick a number per workstation, or say 'skip'."

**Wait** — STOP. Do not proceed until the user answers.

**Write** — to `scenario_part1.yml`:

- **Skip** → set `enrichment.files: false`. Servers and DCs also skipped.
- **Number N** → set `enrichment.files: true` and `defaults.files_per_workstation: N`. Servers and DCs use platform defaults from `refs/scenario-schema.md`.

Then return to the orchestrator. Stamp the bound `canvasVersionId` as `canvas_id` into all three YML files, self-review against `refs/scenario-schema.md`, and load `refs/flow-validate.md`.
