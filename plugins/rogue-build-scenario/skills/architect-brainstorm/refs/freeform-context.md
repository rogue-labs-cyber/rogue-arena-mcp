# Architect Freeform — Context Reference

> **For:** architect-freeform skill
> **Purpose:** Comprehensive reference for manual canvas operations
> **Cross-references:** refs/shared-rules.md for constants

## 1. Tool Categories

Architect MCP tools are grouped by job. Use `discover_tools` to see full descriptions.
- **Reads** (`architect_read`, one view per call, named in `show`: `overview`, `record`, `state`, `forest`, `trusts`, `networks`, `firewall`, `machines`, `plugins`, `setting`, `settingFiles`, `budget`, `issues`, `find`): everything the canvas holds, before and after a change
- **Canvas tools** (`architect_canvas_*`): Set the settings the lab is built to (security posture, character style, size limits), check completeness, apply the plan
- **VLAN tools** (`architect_network_set`, `architect_firewall_set`, `architect_vlan_*`): Create and change VLANs, wire them, manage backstory, seed files and port mirrors
- **Machine tools** (`architect_machine_set`, `architect_machine_user_set`, `architect_machine_*`): Create and change machines and their stores, assign users, set notes and a user's backstory
- **Plugin tools** (`architect_catalog_search`, `architect_catalog_get`, `architect_plugin_set`, `architect_plugin_depends_set`): Search the catalog, apply plugins, set their settings and run order, wire cross-machine waits
- **Company record tools** (`architect_company_set`, `architect_people_set`, `architect_staff_set`, `architect_events_set`, `architect_forest_set`, `architect_path_set`): The company (organization, its dated history, story clock), its roster and background staff, shared events, each domain's story, trusts, OUs and groups, and the attack path
- **File tools** (`architect_files_read`, `architect_text_write`, `architect_document_write`, `architect_sheet_write`, `architect_deck_write`, `architect_log_write`, `architect_setting_file_write`, `architect_mail_write`, `architect_file_remove`): Seed realistic workplace files on machines
- **Removes** (`architect_remove`, one `kind` per call): delete any of the above; a `_set` call never deletes
- **Deploy tools** (`architect_deploy_*`): Read-only deployment status and logs
- **Apply and build tools** (`architect_canvas_apply_plan`, `architect_canvas_start_build`, `architect_deployment_preview_redeploy`, `architect_deployment_redeploy`, `architect_canvas_remove_build`): apply staged changes and run Architect builds (see section 3)

Note: Deploy tools are lazy-loaded. Call `discover_tools(category: "ROGUE_ARCHITECT_BUILDER", subcategory: "deploy")` before first use.

## 2. Platform Hierarchy

Canvas > Domain > VLAN > Machine > Plugin. Resources MUST be created top-down in this order. You cannot add a machine to a VLAN that does not exist, or a plugin to a machine that does not exist. One call may carry the parent and its children: a `stores` row may name a machine from the same `architect_machine_set` call, and a `settings` row a plugin from the same `architect_plugin_set` call. Deletions go bottom-up: `architect_remove` refuses to remove a thing another row still points at and names what does, so a VLAN with a machine in it stays until its machines are removed.

Domain topology is declared via `architect_forest_set` (its `domains` rows) and materialized into VLANs. Each AD-enabled VLAN belongs to exactly one domain. VLANs hold machines; machines hold plugins and user assignments.

Read canvas state with `architect_read({ show: "overview" })` before any mutation to understand what already exists. `show: "networks"` and `show: "machines"` with nothing named list the current entities.

## 3. Draft / Apply Plan Lifecycle

All mutations via MCP tools land in DRAFT state. Nothing is live until the plan is applied. A later call names a machine, network, applied plugin, person or domain by its name or its id.

Every `_set` call takes rows, each with a key (a machine's `name`, a rule's `from`, `to` and `name`). A row whose key exists changes that thing; a new key adds one; a row that sends `was` renames the thing `was` names. A `_set` call never deletes: a row it leaves out is kept. Its answer counts the rows per list (`added`, `changed`, `unchanged`, `keptNotSent`, each with the names). One call is saved whole or refused whole, and a refusal names each bad row by its index and field. Delete with `architect_remove`, one `kind` per call (`machine`, `network`, `link`, `rule`, `plugin`, `depends`, `person`, `machineUser`, `store`, `domain`, `trust` and the rest of the record's kinds), naming the things in `names`.

An answer leads with the hub's notes when it has any. **Not used** lists fields the tool left out, each with the nearest field it does take: fix the name and send the call again. **Nothing was changed** means a write saved nothing. A refused call adds a **Hint** (the fix) and the **Fields** at fault, each with what was expected and what was sent.

Describe results as "staged," "queued," or "drafted" — never "deployed," "live," or "running." Drafts become real infrastructure only after the plan is applied and a build runs.

Multiple drafts can coexist. `architect_read({ show: "state" })` previews what the canvas would look like after applying all pending drafts. Use it to sanity-check before you apply.

Draft deletions (removing an existing entity) are also staged — the entity remains visible with a pending-delete marker until the plan is applied.

**Applying the plan.** You apply it yourself: call `architect_canvas_apply_plan` (no input; it acts on the active canvas) after the user says the batch is done; if drafts you didn't stage are pending (for example a teammate's), name them and ask first. It runs the canvas precheck first. `applied=false` returns the blocking findings and changes nothing: fix them and call it again. It is refused when nothing is pending, when an Oracle conversation staged the pending plan last, or when the canvas changed while it was validating (re-read the canvas, then apply again). Applying builds nothing; a build is refused while changes are pending.

**Builds.** For the user's own canvas you run the Architect build tools directly. Each one provisions or tears down real VMs, so say what it will do and wait for the user's yes first.

- **First build:** `architect_canvas_start_build` with a new `clientCommandId` (a UUID). It is refused while changes are unapplied, and when every deployment slot is in use: tell the user to remove a deployment, then try again.
- **Redeploy an existing build:** call `architect_deployment_preview_redeploy`, tell the user the strategy and effects it returns, then call `architect_deployment_redeploy` with the build's `deploymentRecordId`, the returned `planToken` as `expectedPlanToken`, its strategy as `expectedStrategy`, and a new `clientCommandId`. A canvas change after the preview invalidates the token: preview again, never invent one.
- **Remove a build:** `architect_canvas_remove_build` with the builder `deploymentRecordId` (from `architect_deploy_list_status`) and a new `clientCommandId`.
- **Follow a build** with `architect_deploy_list_status` every minute or two. Builds typically take 5 to 15 minutes; stop when it reports the build succeeded, failed or was cancelled.

Reuse a `clientCommandId` only to retry the same request.

## 4. DC-First Ordering

Domain Controllers must be created before any domain-joined machine in the same domain. The DC establishes the domain — servers and workstations join it afterward. AD promotion (`ad-domain-controller` plugin) must be installed and configured on the DC before domain join plugins run on member machines.

**Per-VLAN creation order:** (1) Domain Controllers, (2) Servers, (3) Workstations. An AD-enabled VLAN that lacks a DC is an error — flag it before building anything else.

DC count guidance: 1 DC per domain for small scenarios (<20 VMs), 2 for medium (20-100 VMs), 3 for large (100+ VMs). Reserve 75-80% of VMs for workstations; DCs + servers should use <=25% of total VM budget.

## 5. Plugin Param Discovery Workflow

**LAW: Call `architect_catalog_get({ part: "full", plugin })` with the catalog plugin's id BEFORE sending its `settings` rows to `architect_plugin_set`.** Field names vary between plugins — guessing produces silent misconfigurations that only surface at deployment. The same call also returns `addonConfigSamples[{ sampleId, name, notes, language }]` — the plugin's curated library of ready-to-deploy runtime config blobs.

Workflow: (1) call `architect_catalog_get` (`part: "full"`) to get exact param names, types, descriptions, CSV headers, AND `addonConfigSamples[]`, (2) for any `stringBlock`-shaped runtime config param (Ghosts timelines, C2 profiles, rule sets), scan `addonConfigSamples[].notes` for a story-match against the machine's purpose / assigned user before authoring from scratch. On match, fetch it with `architect_catalog_get({ part: "sample", sample })` (the sample's `sampleId`) and tweak in memory (substitute SAMs, hostnames, file paths), (3) apply the plugin and set its params in one `architect_plugin_set` call: a `plugins` row (`plugin`: the catalog id, `as`: its name on the machine) and one `settings` row per param (`plugin`: that name, `name`: the param, `value`).

`part: "example"` is DISTINCT: it returns plugin USAGE examples (param patterns + sibling plugins + machine context from real scenarios), while `part: "sample"` returns the CONFIG content the plugin operates on. Use `part: "example"` to learn how to wire a plugin into a machine; use `part: "sample"` to learn what to put inside one of its `stringBlock` params.

For DC CSV params (CreateUsers, CreateOUs, CreateGroups): `architect_catalog_get` (`part: "full"`) returns each parameter's exact headers as `csvHeaders`. Use those headers verbatim — invented headers fail silently. CSV values are passed as raw strings (headers + rows, no code fences). Samples typically don't cover DC CSVs — those are scenario-identity, not runtime config.

Use `architect_catalog_search` (`kind: "plugins"`, `query`) to find plugins by name or category; `architect_catalog_get` (`part: "full"`) on the candidates' ids (`plugin`, up to 10) shows which ship curated content (`addonConfigSamples`). Stop searching after 3 catalog queries for the same plugin type — if it is not in the catalog, it does not exist.

## 6. Account Type Separation

Regular user accounts go on workstations ONLY, assigned with `isAdmin: false`. Admin accounts (`.sa` suffix, e.g. `john.smith.sa`) go on servers and DCs ONLY, assigned with `isAdmin: true`. Never mix account types on the wrong machine role.

Each workstation gets exactly ONE primary user. Each user gets at most ONE primary workstation. Multiple admins can share server access. A single person can hold both a regular workstation account and an admin server account — they are separate accounts on separate machines.

Username patterns: primary `firstname.lastname`, admin `firstname.lastname.sa` (or `a-firstname.lastname` — pick ONE convention per company and stick with it). Service accounts: `svc-{app}-{role}`.

Past admin profiles on workstations are allowed for forensic scenarios (stale scripts, old log files referencing former admins), but current active assignments must follow the separation rule.

## 7. Settings and the Company Record

`architect_canvas_set_context` saves only the settings the lab is built to: `securityPosture`, `characterStyle`, `allowedFranchises` and `constraints` (`minMachines`, `maxMachines`, `minUsers`, `maxUsers`, `minDomains`, `maxDomains`). Every call replaces all four. **Safe update workflow:** read them with `architect_read({ show: "record" })` (its `profile`), change what the user asked for, and send all four back in one call.

The company itself is the company record: write it with the record tools, read it with `architect_read({ show: "forest" })` (its `world`). Each tool takes rows by key, and a field or row a call leaves out keeps its value:
- `architect_company_set`: the organization's own fields (`name`, `legalName`, `business`, `sector`, `headcount`, `culture`, `situation`, `founded`, the one `mailDomain` ending in `.local`, `accountFormat` as parts such as `["f", "last"]` or `["first", ".", "last"]`, `hostnameFormat`, `fileNaming`, `ticketFormat`, `changeFormat`), the story clock (`storyToday`: nothing is dated after it; `timeZone`; `storyNote`), and its rows: `departments` (by `name`, each `head` a roster account), `sites`, `organizations` (every other named organization), `products`, the one dated `history` (by `date`, with `text`) and `formats`.
- `architect_people_set`: roster `people` by `account` (`name`, `kind`, `title`, `department`, `manager`, `mail`; the executives who run the company with `executive: true`), each person's `duties`, and `ties` between two people. A person with the same account is changed field by field; `clear` names the fields to empty.
- `architect_staff_set`: the background staff as a stated `count` per department (`departments` rows). A resend with the same count adds no one; a lower count removes no one.
- `architect_events_set`: dated shared `events` by `id`, with their exact `facts`, the documents or mail behind them (`artifacts`, by event and id), and `projects`.
- `architect_forest_set`: each domain's story, trusts, OUs and groups (Company History and Domain Stories, below). `architect_path_set`: the attack path's `hops` and their `items`.

To delete from the record, call `architect_remove` with the thing's `kind` (`person`, `department`, `site`, `organization`, `product`, `historyEntry`, `format`, `event`, `artifact`, `project`, `tie`, `duty`, `domain`, `trust`, `organizationalUnit`, `group`, `hop`, `item`).

## 8. Zone Classification & IP Addressing

See `refs/shared-rules.md` (VLAN Zone Classification, IP Addressing Strategy) for the full zone/IP reference. Key freeform rules:
- A VLAN's zone is written into its `aiNotes` at creation; enrichment does not change it
- Isolated VLANs require explicit firewall rules for any connectivity
- Gateway at `.1`, static `.2`-`.49` (DCs at `.10`-`.12`), DHCP `.50`-`.254`
- Firewall policy values: `allow_all` or `block_all` only (no `allow`/`deny`/`block`/`permit`). Protocol: `tcp`, `udp`, or `both` only
- Firewall rules apply in the order sent (first match wins, then `defaultPolicy`): critical allows first, then standard allows, then specific denies, then catch-alls
- `architect_firewall_set` connects a pair with a `links` row (`from`, `to`, `defaultPolicy` for that direction) and sets rules with `rules` rows keyed by `from`, `to` and `name`. A rule name the direction has changes that rule; a new name adds the rule after the direction's rules; a rule the call leaves out is kept (remove one with `architect_remove` `kind: "rule"`). Read a pair's rules first with `architect_read({ show: "networks", network, include: ["connections"] })`

## 9. Naming Conventions

See `refs/shared-rules.md` (Hostname Rules, AD Structure Conventions) for full naming reference. Key freeform rules:
- Hostnames max 15 chars (NetBIOS). Formula: PREFIX (3-4) + TYPE (2-4) + NUMBER (2-3)
- All FQDNs lowercase, `.local` suffix. All hostnames globally unique across domains
- OU path format: `OU={Name},OU={Parent},DC=domain,DC=local`. List parents before children

## 10. Budget Enforcement

See `refs/shared-rules.md` (Company Size Limits, Resource Allocation Defaults, Server/Workstation Ratio) for full tables. Key freeform rules:
- Always check `architect_read({ show: "budget" })` before adding machines — server-side rejects over-budget additions
- Plugins may auto-set higher RAM/CPU on install; re-check budget after plugin installs
- Do NOT deploy more servers than workstations. Ratio: Small 70/30, Medium 75/25, Large 80/20

## Additional Context

### Tool Discovery & Subagents

See `refs/shared-rules.md` (Default Tool Discovery, Haiku Subagent Dispatch Pattern, Large Generation Confirmation Gate) for full patterns. Common tools are pre-loaded; deploy tools need `discover_tools` first (see Section 1 note).

### Content Policy

See `refs/shared-rules.md` (Content Appropriateness). Professional cybersecurity training only. No sexual/adult content. Red Rising Pinks = diplomats/administrators only.

### Security Posture & Domain Relationships

See `refs/shared-rules.md` (Security Posture, Domain Relationship Vocabularies) for full tables.

### Company History and Domain Stories

The company's events are its one dated history: `architect_company_set` `history` rows, each a `date` and its `text`, keyed by date (a row with a date the history holds changes that entry). Each entry names the executives involved and quantifies the impact (dollars, records, headcounts), and later entries follow from earlier ones. Target length: `max(3, numberOfDomains * 2)` entries. Each domain's own story goes in `architect_forest_set` `domains` rows (`name`, `uniqueCharacteristics`, `primaryFunction`, `culturalNotes`), its OUs and groups in `organizationalUnits` and `groups` rows (each by `domain` and `name`), and the ties between domains in `trusts` rows (`from`, `to`, `type`, `description`). A row whose key exists changes it; there is no operation field. Internal process: CHRONICLE (history) -> PORTRAITS (backstories) -> AD MATERIALIZATION (the OUs and groups the DC's CreateOUs and CreateGroups params create).

### User Assignment Richness

`architect_machine_user_set` (one `users` row per assignment: `machine`, its name or id, and `account`, the account name, then the profile fields in the row) must fill every field — sign-in (`isActivelyLoggedIn`, `isAdmin`), identity (`title`, `department`), personal background (`bio`, `age`, `gender`, `significantLifeEvents`, `pets`, `personalityTraits`, `hobbies`, `favoriteEntertainment`), and work behavior (`technicalSkill`, `filingHabits`, `workStyle`, `communicationStyle`, `employeeType`). It takes no directory placement: the OU path, groups and manager live in the DC's CreateUsers CSV and on the roster (`architect_people_set` `people`). Sparse profiles produce empty file seeding downstream. Pull values from company context and DC CreateUsers CSV params.

### Autologon Plugin Requirement

Every workstation with a primary user needs an autologon plugin. Without it, the user assignment only exists in the canvas — Ansible will not actually log the user in on boot. Install after user assignment, configure with the assigned user's `samAccountName` and `password`.

### Backstory Event Ordering

Backstory enrichment follows a strict sequence: (1) shared VLAN events via `architect_vlan_manage_backstory` (`bpData.sharedEventPool` per VLAN), (2) per-user events and relationships via `architect_machine_manage_backstory` (`machine`, `userSamAccountName`, and `bpData` with `workplaceEvents` and `workplaceRelationships`, written from the user's own context and the VLAN's shared events). Later phases (relationships, files) depend on these existing first.

### File Seeding Targets

| Machine Type | Files Per Machine |
|---|---|
| Workstation | 10-18 |
| Server | 5-10 |
| Domain Controller | 5-10 |
| Local / utility | 3+ |

Every workstation manifest includes 1-2 email artifacts (OST, PST, or saved .eml). Files must span all 4 date-decay tiers (current 0-7 days, recent 8-30, older 31-90, archive 91-365) with at least 1 file older than 180 days, counted back from the story clock's `today` (a file's `modifiedAt`). Each file's `summary`: 50+ characters with WHO/WHAT/WHY/WHEN.

### Common Operations Quick Reference

- **Add a Windows DC:** `architect_machine_set` (a `machines` row with `role: domain_controller` and `template`: a Windows Server 2022 template's name or id from `architect_catalog_search` `kind: "templates"`) -> `architect_catalog_get` (`part: "full"`, the ad-domain-controller plugin) -> `architect_plugin_set` (its `plugins` row, and `settings` rows for the CreateUsers CSV, CreateOUs CSV and CreateGroups CSV)
- **Wire two VLANs:** `architect_firewall_set` with a `links` row per direction (`from`, `to`, `defaultPolicy`) and its `rules` rows (`from`, `to`, `name`, `state`, `protocol`, `ports`, `sources`, `destinations`); both directions go in one call, and it takes no trust level. AD-trusting pairs take `defaultPolicy: allow_all` with no rules (the AD trust note in `refs/shared-rules.md`).
- **Check what's missing:** `architect_read({ show: "overview" })` returns the full canvas state — empty plugin slots, machines without roles, and VLANs without machines all surface here.
- **Swap a plugin:** `architect_remove` (`kind: "plugin"`, `machine`, `names`) the old one, then `architect_plugin_set` the new one. Re-discover params via catalog before configuring.
- **Add machine notes:** `architect_machine_set` with a `machines` row whose `notes` field contains freeform text describing the machine's role in the learning flow or notable configuration details.
- **Search for anything:** `architect_read({ show: "find", query })` with `query` a list of short keywords (such as `["Vader", "CEO"]`, each matched on its own) searches plugin param values, machine notes, user assignments and VLAN notes in one call.
- **Modify the company:** read the world record with `architect_read({ show: "forest" })`, then send only what changes to its record tool (`architect_company_set` for the organization and its rows, `architect_people_set` for people). The settings go through `architect_canvas_set_context`, all four in one call.
- **Add a user to a workstation:** `architect_machine_user_set` with a `users` row: `machine`, `account` and every profile field filled. Then install autologon plugin with the user's credentials.
- **Seed files on a machine:** the company record first (`architect_company_set` with the organization and story clock, `architect_people_set` with the machine's accounts), then `architect_files_read({ show: "context", machine })` for user/machine context (write nothing for a machine whose `storyReady` is false) -> one file-writer call per file, matched to the file's kind (`architect_text_write` with `content` string for text/script/config/csv, `architect_log_write` with `entries` for `.log`, `architect_document_write` with `content: { title?, sections }` for `.docx`/`.pdf`/`.rtf`, `architect_sheet_write` with `content: { sheets }` for `.xlsx`, `architect_deck_write` with `content: { title, theme?, slides }` for `.pptx`), or `architect_mail_write` for a mail. Each folder writer takes `machine` and the file's full `path`; plugin setting files use `architect_setting_file_write`.
- **Check AD data:** DC plugin params hold the source of truth — use `architect_read({ show: "setting", machine, plugin, setting })` for CreateUsers/CreateOUs/CreateGroups, or `architect_read` `show: "find"` with an account or group name.
- **Validate infrastructure:** Read-only audit via `architect_read` `show: "overview"` and per-machine `show: "machines"`. Hand off to `architect-final-validate` for the full pre-deploy audit. Never mutates canvas state.
