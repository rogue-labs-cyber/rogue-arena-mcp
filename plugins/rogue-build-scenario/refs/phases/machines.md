# Machines Phase — Reference Doc

> **For:** flow-implement Phase B (machines step)
> **Do not add:** persona blocks, trigger phrases, user interaction framing

Machines are the physical backbone of every scenario. Skipped fields, deferred catalog lookups, and thin user profiles produce silent failures that only surface at deployment. This phase doc covers reading the machine manifest produced by the domains phase and turning it into fully configured machines on the canvas — each with a role (DC, server, workstation, local), purpose narrative, plugins, parameter configuration, and user assignments.

## Core Rules

Do not use TodoWrite during build execution. The checklist encodes step ordering — follow it directly without mirroring to TodoWrite.

**LAW 1: Plugin settings require `architect_catalog_get` (`part: "full"`) first.** Call `architect_catalog_get({ part: "full", plugin: [...] })` with the machine's catalog plugin ids and read the response before sending `settings` rows to `architect_plugin_set`. Guessing setting names produces silent misconfigurations: setting names vary between plugins.

**LAW 1.5: Addon Config Samples take precedence over hand-rolled config.** The `part: "full"` response carries `addonConfigSamples[{ sampleId, name, notes, language }]` per plugin. When a plugin's `addonConfigSamples` is not empty, scan the `notes` fields to find a sample matching the machine's character backstory / role / story (notes are the discovery surface — names are typically terse). Fetch the chosen sample's code with `architect_catalog_get({ part: "sample", sample: "<sampleId>" })`, tweak in-memory (rename users to the scenario's `samAccountName`s, swap hostnames, adjust file paths), and send it as the `value` of the plugin's `stringBlock` setting in a `settings` row of `architect_plugin_set`. Writing a fresh timeline / rule set / profile when a working sample already ships is a silent regression — defaults are sample-first. Distinct from `part: "example"`, which returns plugin USAGE examples (how a plugin was wired into a real scenario); `part: "sample"` returns CONFIG content the plugin operates on at runtime.

**LAW 2: User assignments require every field filled.** An `architect_machine_user_set` `users` row with sparse fields produces an empty user profile that starves downstream file seeding. Fill every field the row takes: sign-in flags, identity, personal background and work behavior (AD placement is not one: it lives in the DC's CreateUsers CSV). Invent plausible values grounded in the scenario's industry and departments.

**LAW 3: Completion claims require tool-output evidence.** Report machines as "done," "complete," or "ready" only after calling `architect_read({ show: "overview" })` (and `architect_read({ show: "networks", network: "<name>" })` for each VLAN you built) and quoting the returned state — machine count per VLAN, plugin assignments per machine, user assignments. Tool output is the only evidence; "looks good" is not.

## Checklist

Complete these steps in order.

**Manifest prerequisite:** The machine manifest comes from the domains phase in conversation context. If no manifest is present (new session, /clear between domains and machines, or the build step jumped straight to machines), stop and report: "I don't have the machine manifest in this session. The domains phase needs to run first to produce it — a VLAN's `aiNotes` carry only its purpose and zone, not the machine plan." Do not guess or re-derive the manifest from VLAN state.

1. **Read VLAN context** — Call `architect_read({ show: "networks", network: "<name or id>" })` for the target VLAN. It returns `domainFqdn`, `isAdEnabled`, `aiNotes` (the VLAN's purpose and zone) and its machines; `architect_read({ show: "forest" })` returns the company (its `world`). For AD data (OUs, groups, users), search with `architect_read({ show: "find", query: ["<keyword>", ...] })` or read a DC plugin's setting with `architect_read({ show: "setting", machine, plugin, setting })`.
2. **Read reference files** — Read `refs/shared-rules.md` for size limits, hostname rules, and resource defaults. Domain knowledge for machine creation, plugin configuration, and user profiles is inlined in this phase doc below.
3. **Per machine: choose hostname** — Pick a hostname using the organization's `conventions.hostnameFormat` (`architect_read` `show: "forest"`) or search DC plugin settings. Adapt if the actual role differs from the naming guidance (e.g., guidance says WEB01 but Tomcat is installed, use TOMCAT01). Max 15 characters.
4. **Create machine** — Spawn a haiku subagent to write the machine's `machines` row for `architect_machine_set`: its `name`, its `network` (the network's name or id), `template` (the OS template's id), `role`, and `notes` carrying its role narrative, purpose, and AD placement. One `architect_machine_set` call takes several rows, so a batch of machines goes in one call. List the OS templates with `architect_catalog_search({ kind: "templates" })`. Match template to machine role: Windows Server for DCs/servers, Windows 10/11 for workstations, Linux for specific services.
5. **Install base and role plugins** — Call `architect_plugin_set({ machine, plugins: [{ plugin: "<catalog id>", as: "<its name on the machine>" }, ...] })` with one `plugins` row per plugin. Install `required: true` plugins first, then optional ones. Order: base plugins (discover via `architect_catalog_search({ kind: "plugins", query })` when the manifest is missing them) then role-specific plugins from the manifest. User-specific plugins (e.g., development tools for a developer workstation) install in step 9 after user assignment completes, since they depend on knowing who the user is.
6. **Discover setting names + Addon Config Samples** — Call `architect_catalog_get({ part: "full", plugin: [...] })` with every catalog plugin id from the machine's plugin list to get exact setting names, types, descriptions, CSV headers, AND the `addonConfigSamples[]` summary list per plugin. Always precedes step 7. For every plugin whose `addonConfigSamples` is not empty, hold the summary list in working memory — step 7 decides whether to pull a sample.
7. **Configure settings** — Call `architect_plugin_set({ machine, settings: [{ plugin: "<applied plugin's name or id>", name: "<setting>", value }, ...] })` using the exact setting names from step 6 and their descriptions to choose values. Steps 5 and 7 can be one call: a `settings` row may name a plugin by the `as` of a `plugins` row in the same call. **For plugins that ship Addon Config Samples** (a non-empty `addonConfigSamples` in step 6): before authoring any large `stringBlock` value from scratch, scan the cached `addonConfigSamples[].notes` for a match against the scenario's intent for this machine (assigned user's role, machine purpose narrative). On match, call `architect_catalog_get({ part: "sample", sample: "<sampleId>" })` to fetch the code, tweak in memory (substitute SAMs, hostnames, IPs, file paths), then send the tweaked blob as that setting's `value`. On failure, the refusal names each bad row and field; fix them and retry. For DC CSV params (CreateUsers, CreateOUs, CreateGroups), follow the Staged Dispatch Pattern per "DC User CSV Generation" below — the orchestrator authors identity fields, subagents author narrative fields, the orchestrator assembles and pushes via staging. Samples are for `stringBlock` runtime config — DC CSVs are scenario-identity, not runtime config.
8. **Assign users** — Spawn a haiku subagent to write the `users` row for `architect_machine_user_set` with every field filled (see User Assignment below). Match workstation purpose to the right user by searching via `architect_read({ show: "find", query: [...] })` or the DC's CreateUsers CSV setting.
9. **Install user-specific plugins** — Now that the user is assigned:
    a. **Autologon plugin (required for every workstation with a primary user)** — Search for the autologon plugin via `architect_catalog_search({ kind: "plugins", query: "autologon, auto log" })`. Discover its settings via `architect_catalog_get({ part: "full", plugin })`, then install and configure it in one `architect_plugin_set` call (a `plugins` row and its `settings` rows) with the assigned user's `samAccountName` (the `account` sent in step 8) and `password`. Without this plugin, the user assignment only exists in the canvas — Ansible won't actually log the user in on boot.
    b. **Role-matched plugins** — Install any plugins keyed to the user's role (e.g., Visual Studio for a developer workstation, Office tools for an admin assistant).
10. **Verify — 4-Step Evidence Gate**
    1. **CALL**: Run `architect_read({ show: "overview" })` for the canvas, plus `architect_read({ show: "networks", network })` for each VLAN built.
    2. **READ**: Read the full responses. Note every machine's plugin assignments, user assignments, and any empty-plugin or missing-role gaps surfaced in the state.
    3. **CHECK**: Every machine in the manifest is present, every plugin in the per-machine manifest is assigned with params, every required user assignment exists. Anything missing — identify it, fix it, and re-read state.
    4. **STATE**: Report completion with evidence by quoting the state ("architect_read overview reports VLAN X: 5/5 machines, all plugins assigned and configured; VLAN Y: 3/3 machines, all plugins assigned and configured"). Machines still missing assignments after fixes get reported honestly as incomplete.

## Resource Budget Gate

Call `architect_read({ show: "budget" })` before creating machines to check current resource headroom (server-side enforcement rejects over-budget additions, so budgeting first saves turns). See [shared-rules.md - Resource Allocation Defaults](../shared-rules.md#resource-allocation-defaults) for ramGB/cpuCores defaults per machine type.

After completing all machines for a VLAN, call `architect_read({ show: "budget" })` again to verify quotas. If over budget, identify the most expensive machines (user-controllable boxes at 6GB/4cores) and propose reductions or removals.

## Machine Ordering

DCs are created before any other machine in a VLAN — they establish the domain that servers and workstations join.

**Per VLAN build order:**
1. Domain Controllers (complex) — one at a time
2. Servers (medium) — 2-3 per batch
3. Workstations (simple) — up to 5 per batch

An AD-enabled VLAN whose manifest lacks a DC is an error — flag it before building anything.

## Role-Specific Behavior

### Domain Controllers (complex)

DCs are the most involved machines to configure:

- Install DC plugins from the manifest (AD DS, DNS, DHCP, CreateUsers)
- Configure domain name, admin credentials, OU structure
- For CreateUsers, CreateOUs, and CreateGroups CSV params: follow the Staged Dispatch Pattern (see "DC User CSV Generation" below). The orchestrator authors identity fields, subagents author narrative fields, the orchestrator assembles and pushes. This applies to every row count — there is no "small enough to do inline" threshold.
- When `workplaceEvents` are available from VLAN context, reflect incidents in OU naming and security group structure (e.g., a post-breach `Security-Audit-Team` OU)

### Servers (medium)

- Add domain join plugin first (if AD-enabled VLAN)
- Determine base plugins by searching the plugin catalog or using convention
- Then install role-specific plugins from the manifest
- Configure parameters per plugin descriptions

### Workstations (simple)

- Add domain join plugin (if AD-enabled VLAN) as a base plugin in Checklist step 5
- Determine additional base plugins via catalog search when the manifest is missing them
- Assign a user via an `architect_machine_user_set` `users` row in Checklist step 8 (match workstation purpose to user role — e.g., dev workstation gets a software developer user)
- Install the autologon plugin and any role-matched user-specific plugins (dev tools, office suite) in Checklist step 9 after the user exists

## User Assignment

Users assigned via `architect_machine_user_set` need every field filled. These fields DIRECTLY drive file seeding in later tiers — sparse profiles produce sparse files.

Fill every field a `users` row takes: `machine` and `account` (the account name, the row's key with `machine`), sign-in (`isActivelyLoggedIn`, `isAdmin`), identity (`title`, `department`), personal background (`bio`, `age`, `gender`, `significantLifeEvents`, `pets`, `personalityTraits`, `hobbies`, `favoriteEntertainment`), and work behavior (`technicalSkill`, `filingHabits`, `workStyle`, `communicationStyle`, `employeeType`). AD placement (OU path, groups, manager) is not an assignment field: it lives in the DC's CreateUsers CSV and on the roster (`architect_people_set` `people` rows). Pull values from the company context and the DC's CreateUsers CSV setting (via `architect_read({ show: "setting", machine, plugin, setting })` or `architect_read({ show: "find", query: [...] })`). Invent plausible values grounded in the scenario's industry and departments.

### Subagent Dispatch for User Assignments

When assigning users to 3+ workstations in a VLAN, spawn haiku subagents in parallel — one per workstation. Each subagent receives the user archetype, company context, and VLAN purpose, then calls `architect_machine_user_set` with one `users` row, every field filled.

## Two Modes

### CREATE Mode

Full machine build from a manifest. This is the normal flow from the VLANs phase:

```
For each machine in manifest (DC-first order):
  1. Choose hostname from naming scheme
  2. Create machine via architect_machine_set (a machines row: name, network, template, role, notes)
  3. Discover settings via architect_catalog_get (part: full)
  4. Install plugins and configure settings via architect_plugin_set (plugins rows, then settings rows)
  5. Assign user (workstations) via architect_machine_user_set (a users row)
```

### MODIFY Mode

Update existing machines. Read state first, then apply changes:

1. Read current machine state via `architect_read({ show: "machines", machine: ["<name or id>"], include: ["plugins", "params"] })`
2. For updates: change the machine's own fields with a `machines` row of `architect_machine_set` (rows you leave out stay as they are; a rename sends the current name in `was`). Add plugins from the manifest's `pluginsToAdd[]` via `architect_plugin_set` (`machine`, a `plugins` row per plugin: `plugin`, its catalog id). Remove plugins in `pluginsToRemove[]` via `architect_remove({ kind: "plugin", machine, names: [...] })` (each applied plugin's name or id; `machine` where the name alone does not say which). A set never deletes: a plugin you leave out of `plugins` stays. The machine's plugin order is each plugin's `position` in the step 1 read; `architect_plugin_set`'s `order` changes it.
3. For deletions: call `architect_remove({ kind: "machine", names: [...] })` — warn if deleting a DC, as dependent machines may break

## Context Usage

The VLAN context comes from two reads:

- `architect_read({ show: "forest" })` — the company's name, sector and naming conventions (`world.organization`) for realistic naming
- `architect_read({ show: "networks", network })` — the VLAN's `aiNotes` (what it is for) and `domainFqdn`

Use this context to make decisions. When adding a web server, the VLAN context tells you what company this is, what the VLAN is for, and what would make sense.

### Where to Find AD Data

| Question | Where to Look | Tool |
|----------|--------------|------|
| Who exists in this domain? | CreateUsers CSV on DC plugin | `architect_read` `show: "setting"` or `show: "find"` |
| What OU structure exists? | CreateOUs CSV on DC plugin | `architect_read` `show: "setting"` or `show: "find"` |
| What groups exist? | CreateGroups CSV on DC plugin | `architect_read` `show: "setting"` or `show: "find"` |
| User personality/backstory? | The machine's user assignment | `architect_read` `show: "machines"` (`include: ["bpContext"]`) or `show: "find"` |
| Why is user on this machine? | Machine aiNotes field | `architect_read` `show: "machines"` or `show: "find"` (searches machine notes) |
| Find everything about user X | All sources | `architect_read` `show: "find"` with `query: ["username", "displayname"]` |

## Plugin Resolution Fallback

Plugin UUIDs are typically already set in the machine manifest from the domains phase. Use those directly.

If the manifest plugins are missing or incomplete:
1. Call `architect_catalog_search({ kind: "plugins", query })` to search by name
2. Use only the catalog plugin id from the search results
3. Stop searching after 3 catalog queries for the same plugin type — if it is not in the catalog, note the gap and move on

## DC User CSV Generation

DC `CreateUsers`, `CreateOUs`, and `CreateGroups` CSV params are staged per the Staged Dispatch Pattern in `refs/shared-rules.md` (concat: fragments joined in filename order, header first). When the plugin's catalog roles include `directory`, its people list can instead be written from the roster: an `architect_plugin_set` `settings` row with `fromRoster` in place of a `value` (see that tool's description).

Identity-bearing fields are authored by the orchestrator — never by subagents:

- `01-header.csv` is always written by the orchestrator from the setting's `csvHeaders` in `architect_catalog_get` (`part: "full"`).
- samAccountNames are allocated per-fragment by the orchestrator (e.g. fragment A gets positions 1–50, fragment B gets 51–100); subagents receive their slice as an allocation list.
- Passwords are sourced from `implementation.yml` or generated by the orchestrator; subagents reference them verbatim, never invent.

Subagents author only narrative fields: character title, department, description text, forensic details. Subagents never write header rows, never generate samAccountNames, never invent passwords.

After assembly, the orchestrator cross-checks every samAccountName and password against the allocation plan before pushing; any drift triggers a re-dispatch of the offending fragment.

The hub refuses a value over 512,000 bytes and says to reduce it (fewer or shorter rows); it names no staging path.

## Subagent Dispatch Points

See [shared-rules.md - Haiku Subagent Dispatch Pattern](../shared-rules.md#haiku-subagent-dispatch-pattern) for the canonical template shape. The machines phase dispatches haiku subagents in three places:

1. **Machine creation** (Checklist step 4) — context block: machine role, VLAN purpose, company context, naming guidance. Output: the `role` and `notes` of the machine's `architect_machine_set` row.
2. **User assignment** (Checklist step 8) — context block: user archetype, company context, VLAN purpose, department info. Output: every field of the machine's `architect_machine_user_set` `users` row (see LAW 2 for required fields).
3. **DC CSV generation** (Checklist step 7 for DC param CSVs) — see the "DC User CSV Generation" section above for the full context block and orchestrator duties.

## Error Handling

- Check every tool result for `success` before proceeding
- If a machine creation fails, record the error and continue with remaining machines
- If a plugin install fails, record it and continue — report as UNCONFIGURED in summary
- If parameter configuration fails, check error for correct field names, retry once, then record and move on

## Communication Discipline

- Report completion only with `architect_read` `show: "overview"` (or `show: "networks"`) output quoted as evidence.
- Verify after each machine type (DCs then servers then workstations); batch-then-verify hides cascading failures from early machines.
- Include failed tool calls in status reports.
- State facts with tool evidence: "architect_read overview reports 12/12 manifest machines present, all plugins assigned" instead of "everything looks good."
- Say "unverified" when something cannot be confirmed instead of "should be fine."

## Constraints

- Machine notes, user assignment fields, and DC CSV params are generated by haiku subagents (see "Subagent Dispatch Points"), not inline in the orchestrator. The orchestrator passes the subagent's output through unchanged to the tool's fields.
- Verify with `architect_read({ show: "overview" })` after all machines are created.

---

## Machine-Specific Domain Knowledge

Shared AD structure, hostname rules, posture effects, and DC plugin param conventions live in [shared-rules.md](../shared-rules.md). Only machines-specific rules stay here.

### Credential Consistency

DCs produce credentials at configuration time — the domain FQDN, admin user, and admin password become available to every other machine in the same VLAN. Servers and workstations consume those credentials via domain join; the system wires them automatically, so domain join plugins only need the parameters they explicitly expose.

### Account Type Separation

See [shared-rules.md - Account Type Separation](../shared-rules.md#account-type-separation-enforced) for the canonical regular-vs-admin rules. Machines-specific constraints on top of the shared rule:

- Each workstation gets exactly one primary user.
- Each user gets at most one primary workstation.
- Multiple admins can share server access.
- A single person can hold both a regular workstation account and an admin server account — they're separate accounts on different machines.

### Computer Object Placement

Place machines in role-appropriate OUs rather than the default `CN=Computers`:

| Role | OU Placement |
|------|-------------|
| Domain Controllers | `OU=Domain Controllers` (built-in) |
| Database/Web/File Servers | `OU={Role}Servers,OU=Servers` |
| Dept Workstations | `OU=Workstations,OU={Dept}` |
| PAWs | `OU=PAW,OU=Tier0Admin` |

Chaotic/neglected posture scenarios can leave some machines in `CN=Computers` as deliberate poor hygiene — but not universally.

---

Final check: every catalog plugin id traces to `architect_catalog_get` (`part: "full"`) this session, every user assignment has every field filled, and `architect_read({ show: "overview" })` shows every manifest machine with its expected plugins and user assignments.
