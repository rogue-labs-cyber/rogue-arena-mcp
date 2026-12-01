# Shared Rules & Constants
These rules apply to ALL generated scenario content (the company, backstories, plugin params, files). Load this file first before any other reference.

> **Build cascade:** For the full data flow diagram and tier-by-tier tool reference, see the root orchestrator skill (`rogue-build-scenario`).

## Content Appropriateness (Mandatory)
- This is a professional cybersecurity training platform
- ALL content must be appropriate for workplace/educational settings
- FORBIDDEN: Sexual content, adult themes, explicit material
- FORBIDDEN: References to escort services, "pleasure" industries
- Red Rising universe: Pinks may appear ONLY as diplomats, administrators, or protocol officers — NEVER in sexual/companion contexts
- When in doubt, choose a different industry, department, or role

## Infrastructure Philosophy
ALL companies use MODERN ENTERPRISE IT INFRASTRUCTURE regardless of fictional setting:
- Modern identity management (Active Directory)
- Contemporary databases, web servers, applications
- Standard networking (VLANs, firewalls, VPNs)
- Current cybersecurity practices

Fictional scenarios: Department NAMES/THEMES can be fictional, but IT INFRASTRUCTURE is ALWAYS modern enterprise.

## Domain Suffix Rule
All AD domains MUST use the `.local` suffix (e.g., `company.local`, `dev.company.local`) unless explicitly specified as WORKGROUP or NONE.

## Company Size Limits

| Property | Small | Mid | Large | Enterprise | Enterprise Jumbo |
|---|---|---|---|---|---|
| Machines | 3–8 | 8–20 | 15–40 | 30–80 | 60–150 |
| Users | 5–25 | 30–100 | 100–500 | 500–2000 | 2000–10000 |
| Domains | 1–1 | 1–2 | 1–3 | 2–5 | 3–10 |
| Require DMZ | No | No | Yes | Yes | Yes |
| DMZ Machines | 0–0 | 0–2 | 2–5 | 3–8 | 5–15 |
| Departments | 2–4 | 4–8 | 6–10 | 8–12 | 10–15 |
| OUs | 6–12 | 12–24 | 20–40 | 30–60 | 50–100 |
| Security Groups | 3–16 | 8–30 | 12–50 | 20–80 | 30–120 |
| Fake Computers | 9–24 | 15–45 | 24–75 | 36–105 | 45–150 |

Default size when unspecified: **mid**.

## Large Generation Confirmation Gate

Before generating output that will be large or time-consuming, PAUSE and confirm with the user. Do not silently produce massive structured data.

### When to Confirm

| Trigger | Example | What to Say |
|---------|---------|-------------|
| CSV param with 20+ expected rows | DC CreateUsers plugin for a Mid+ company | "This DC serves ~75 users — I'll generate a CSV with ~75 rows of user data (names, titles, departments, group memberships). This takes a moment. OK to proceed?" |
| A payload with 50+ entities | Canvas character pool, large AD OU structure | "I'm about to generate ~80 fictional characters with full trait profiles. This is a large generation. OK?" |
| File manifest across 5+ machines | File seeding for a full VLAN | "I'll generate file manifests for 8 machines (~100+ file entries with rich topics). This will take a while. Want me to proceed, or do a subset first?" |
| Relationship generation for 10+ users | Full relationship weave across 2+ VLANs | "There are 14 assigned users across 2 VLANs. I'll generate relationships + collaborative file artifacts for all of them. OK to proceed?" |
| A forest story for 3+ domains | Multi-domain forest with backstories and cross-domain relationships | "This forest has 4 domains — I'll generate 6+ history entries with backstories, domain portraits, and cross-domain relationships. OK?" |
| Exploit chain with 5+ hops | Multi-hop lateral movement path across VLANs | "This exploit path has 7 hops across 3 VLANs with credential chains and breadcrumbs at each hop. This is a large generation. Proceed?" |

### How to Confirm

1. State WHAT you're about to generate and roughly HOW MUCH
2. State WHY it will be large (company size, user count, machine count)
3. Ask if the user wants to proceed, do a subset, or adjust scope
4. If the user says "just do it" or "go for it," proceed without asking again for the remainder of that tier

### Do NOT Confirm For

- Small generations (< 20 CSV rows, < 5 machines, < 30 characters)
- Re-runs of previously approved scope
- Operations the user explicitly requested at that scale
- A single-domain forest story (bounded, not large)
- Exploit chains with fewer than 5 hops

## Server/Workstation Ratio (Critical)
- Small company (10–25 users): 70% workstations, 30% servers
- Medium company (25–100 users): 75% workstations, 25% servers
- Large company (100+ users): 80% workstations, 20% servers

Do NOT deploy more servers than workstations — this is unrealistic!

## Domain Controller Budget
- 1 DC per domain: Small scenarios (< 20 VMs total)
- 2 DCs per domain: Medium scenarios (20–100 VMs total)
- 3 DCs per domain: Large scenarios ONLY (100+ VMs total)

Reserve 75–80% of VMs for workstations; DCs + servers should use <= 25% of total VM budget.

## Resource Allocation Defaults

| Machine Type | RAM | CPU Cores | Trigger |
|-------------|-----|-----------|---------|
| Domain Controllers | 2 GB | 2 | Machine is a DC |
| Servers | 2 GB | 2 | Default for non-workstation machines |
| Workstations | 1 GB | 2 | Machine role is workstation |
| User-controllable | 6 GB | 4 | `isUserControllable = true` |

Disk defaults: DCs and servers get 60 GB; workstations and other machines get 40 GB.

Some plugins may auto-set higher RAM/CPU on installation. Check `architect_read({ show: "budget" })` for actual usage.

## Hostname Rules (Critical)
- Total hostname length MUST be <= 15 characters (NetBIOS limit for Windows)
- ALWAYS abbreviate location names to 3–4 characters (SPRINGFIELD -> SPR, CORUSCANT -> COR)
- Formula: PREFIX (3–4) + TYPE (2–4) + NUMBER (2–3) = <= 15 total
- Each domain gets ONE consistent naming pattern
- Servers and workstations MUST use the same base pattern within a domain
- ALL hostnames MUST be globally unique (no duplicates across domains)
- Only the type code changes between servers/workstations in same domain

### Hostname Pattern Examples
1. Location prefix: `spr-dc1`, `spr-ws01`
2. Asset tag style: `sprdc410001` (location + type + building + serial)
3. Condensed: `SPRDC01` (no separators, all caps)
4. Functional: `electro-dc1` (company prefix)
5. Industry-specific: `mvhdc01` (hospital), `acmenydc1` (finance)

## IP Addressing Strategy
- Unique Class C per VLAN (`192.168.X.0/24`, X = 10–254)
- Gateway ALWAYS at `.1`
- DHCP range: `.50`–`.254`
- Static reserve: `.1`–`.49`
- Primary DC: `.10`, Secondary: `.11`, Tertiary: `.12`
- Application Servers: Start at `.20`, increment sequentially
- Workstations: Start at `.50`, increment sequentially

**Static-IP subnet check.** When a plugin param sets the machine's own IP, read the parent VLAN first with `architect_read({ show: "networks", network })` and verify the IP belongs to `subnetCidr`. Read the param's description from the catalog before checking — if it indicates the IP targets a remote network (firewall rule, DNS forwarder, NAT destination, exploit hop target), skip the verification. Remote-network IPs are intentionally extra-VLAN.

## Server File Paths

### Windows Servers
- `C:\Scripts` — Admin scripts
- `C:\Admin` — Admin documentation
- `C:\Logs` — Log files
- `C:\inetpub\wwwroot` — IIS web content
- `D:\Backups` — Database/app backups
- `D:\SQLLogs` — SQL Server logs
- `E:\Shares` — File shares

### Linux Servers
- `/var/www/html` — Web content
- `/opt/scripts` — Admin scripts
- `/var/log` — System/service logs
- `/etc` — Configuration files
- `/mnt/backups` — Backup files

## Workstation File Paths (OS-Specific)
- Windows: `C:\Users\{username}\Desktop\`, `C:\Users\{username}\Documents\`, `C:\Users\{username}\Downloads\`
- Linux: `/home/{username}/Desktop/`, `/home/{username}/Documents/`
- macOS: `/Users/{username}/Desktop/`, `/Users/{username}/Documents/`

## Past Admin Echoes (Historical Depth)
Machines should feel lived-in, not freshly imaged. Create layered history from multiple users and time periods:
- Old log files referencing previous admins' usernames and activity timeframes
- Stale scripts with former admins' names in comments (use names from the assigned user list or character pool, NEVER "John Doe")
- Archived config exports dated from previous admins' tenures
- Abandoned project folders from completed or canceled initiatives
- Old documentation from a previous IT era (e.g., migration guides, decommission notes)

The machine should tell a story of who has been here and what they did over time.

## Industry Inference Rules (Critical)
- Infer industry from the USER'S ACTUAL PROMPT, not from universe stereotypes
- Red Rising can be Mining, Military, Biotechnology, Entertainment, Government, Medical
- Star Wars can be Military, Logistics, Entertainment, Government, Technology, Education
- DO NOT always default to the obvious (not all Star Wars = Military, not all Red Rising = Mining)
- DO NOT use generic industries (trade, logistics) that work in ANY universe
- Prioritize what makes the universe UNIQUE over generic business types

## Department Requirements

**Always Required:** IT/Technology, Finance/Accounting, HR/Personnel

**Add as size permits:** Operations, Sales/Marketing, Legal, Facilities

**For fictional scenarios:** Department NAMES/THEMES can be fictional (e.g., "Obsidian Security Corps"), but function must map to standard enterprise roles.

### Headcount Math (Critical)
- Department `headcount` values (the world record's `organization.departments`) MUST sum to the organization's `headcount` (+/-5% tolerance)
- Example: If the organization's headcount is 1200, department headcounts must sum to 1140–1260
- The organization's `headcount` is the whole company, not the lab: the lab's directory users (named roster people plus generated staff) fit `constraints.maxUsers`
- Other organizations (`organizations` rows of `architect_company_set`: subsidiaries, partners, suppliers) are not departments; never add their staff to department headcounts
- Every employee belongs to exactly ONE department

**Headcount Example (1200 employees):**
IT: 200, Finance: 150, HR: 100, Sales: 250, Legal: 50, Operations: 200, Engineering: 250 = 1200

### Quality Requirements
- Name: 3+ characters
- Purpose: min 50 chars, combining what the department does AND why
- Head: the roster account of the department's head, a `people` row of `architect_people_set`

- BAD: "IT department handles technology"
- GOOD: "IT Infrastructure team manages Active Directory, network security, endpoint protection, and EMR system administration for 450-bed hospital. Responsible for 24/7 uptime of critical medical systems and HIPAA compliance."

## Account Type Separation (Enforced)
- Regular accounts -> Workstations ONLY, assigned with `isAdmin: false`
- Admin accounts -> Servers ONLY, assigned with `isAdmin: true`
- Example: `jane.smith` (regular) gets workstation, `jane.smith.sa` (admin) gets server access
- Each workstation gets exactly ONE primary user
- Each user gets at most ONE primary workstation
- Multiple admins can share server access

## File Content Richness (Critical)

### PowerPoint (.pptx)
- 4–8 bullet points per slide (NOT 1–2!)
- Nested sub-bullets (2–3 sub-items under main bullets)
- Each bullet: complete thought (10–30 words)
- 5–12 slides per presentation
- Mix content blocks: bullets + text paragraphs + stat callouts
- Vary themes: professional-blue, modern-orange, elegant-purple, minimal-black

### Spreadsheet (.xlsx/.csv)
- 20–100+ rows (NOT just 5–10!)
- Realistic variety in data
- Calculated columns with formulas if appropriate
- Mix data types (text, numbers, dates, booleans)

### Document (.docx/.pdf)
- Multiple heading levels (H1, H2, H3)
- 5–15 paragraphs with substantial content
- 3–8 sentences per paragraph
- Lists, tables, varied formatting

Make content feel HUMAN-CREATED, not AI-generated.

## VLAN Zone Classification

Every VLAN is assigned a zone. Zones drive firewall posture, trust direction, and domain membership rules. Priority order when multiple conditions match: `dmz` > `management` > `isolated` > `internal` (default).

| Condition | Zone |
|---|---|
| Internet-facing services or external access | `dmz` |
| Administrative / privileged operations, bastion hosts | `management` |
| Air-gapped or highly restricted connectivity | `isolated` |
| Standard business operations (default) | `internal` |

**DMZ domain membership** is posture-dependent: HARDENED = standalone/workgroup only; STANDARD = may be domain-joined; NEGLECTED = likely domain-joined (never enforced separation).

Zones are set once by the domains skill when the VLAN is created, written into the VLAN's `notes` (`architect_network_set` takes no zone field; the read answers them as `aiNotes`). Enrichment does not re-assign zones — if a VLAN's `aiNotes` name no zone, halt and ask the user to pick one.

## Domain Relationship Vocabularies

Two independent axes describe how domains relate. A single forest relationship (e.g., `acquisition`) can pair with any AD trust direction.

- **`CrossDomainRelationshipType`** — business/forest relationship. Written by the domains skill via `architect_forest_set` (`trusts` rows, `type`).
- **`BlueprintDomainTrustEnum`** — AD trust direction at the network wiring layer. `architect_firewall_set` takes no trust input; its answer reports each direction's `domainTrust`, and `architect_read({ show: "trusts" })` reports the trusts that stand (a connection's own trust, or a parent-child trust the forest's domain names imply).

### CrossDomainRelationshipType

| Value | Business Meaning |
|---|---|
| `trust` | Explicit AD trust relationship (selective, forest, external) declared by the organization |
| `acquisition` | Domain exists because of a corporate acquisition; often legacy naming and culture |
| `partnership` | Domains collaborate on shared business goals as peers |
| `shared_services` | One domain provides services (IT, HR, billing) consumed by another |
| `parent_child` | Parent-child domain relationship in the AD tree |
| `sibling` | Peer domains under the same parent |

### BlueprintDomainTrustEnum

| Value | AD Trust Direction |
|---|---|
| `none` | No domain trust (different forests, non-AD VLANs) |
| `they_trust_us` | Target trusts source (one-way outbound from source's perspective) |
| `we_trust_them` | Source trusts target (one-way inbound from source's perspective) |
| `bidirectional` | Mutual trust (two-way) |

### Default AD Direction Per Business Relationship

| CrossDomainRelationshipType | Default BlueprintDomainTrustEnum |
|---|---|
| `parent_child` | child trusts parent (outbound) |
| `acquisition` | acquired trusts acquirer (outbound) |
| `partnership` | `bidirectional` |
| `trust` | `bidirectional` |
| `shared_services` | `bidirectional` |
| `sibling` | `bidirectional` |

## Security Posture

Security posture is an enum in the lab's settings (`architect_canvas_set_context`'s `securityPosture`) that shapes AD organization, password distribution, naming consistency, DMZ behavior, and VLAN purpose text.

| Value | Meaning |
|---|---|
| `CHAOTIC` | Organizationally chaotic — flat OUs, inconsistent naming from different eras, orphaned groups, broad trusts, minimal segmentation |
| `NEGLECTED` | Under-resourced IT — partially consistent, mix of naming conventions, one-time-project groups never deleted |
| `STANDARD` | Default. Functional but imperfect. Reasonable organization, minor cosmetic inconsistencies, some legacy objects |
| `HARDENED` | Tiered admin model, least-privilege, deep OU nesting, PAW infrastructure, clean hierarchy, audit-friendly naming |
| `FORTRESS` | Strict tiered model, application whitelisting, constrained language mode, LAPS, micro-segmentation, host-based IDS |

### Posture Effects

**Password distribution:**

| Posture | Weak | Medium | Strong |
|---------|------|--------|--------|
| CHAOTIC / NEGLECTED | 50-60% | 30-35% | 10-15% |
| STANDARD | 30% | 40% | 30% |
| HARDENED / FORTRESS | 10% | 30% | 60% |

Each user gets a unique 10-character password. Weak examples: "Summer2024!", "Changeme1". Strong examples: "kX9#mP2$vL7!".

**AD organization quality:** See the table above. Flat/orphaned for chaotic; strict tiered for hardened.

**DMZ domain membership:** HARDENED = standalone/workgroup only; STANDARD = may be domain-joined; NEGLECTED = likely domain-joined.

**VLAN purpose text:**
- **NEGLECTED/CHAOTIC**: Describe specific concrete problems — poorly maintained, undocumented, flat segmentation, orphaned configs.
- **STANDARD**: Functional but imperfect. Mention one specific gap or pragmatic shortcut unique to the company.
- **HARDENED/FORTRESS**: Defense-in-depth — application whitelisting, constrained language mode, LAPS, micro-segmentation, host-based IDS.

**Naming consistency:** chaotic = multiple conventions coexist; neglected = partial consistency with outliers; standard = one clear pattern; hardened/fortress = strict documented standards.

Mentioning "red team" alone does NOT trigger chaotic — the company itself must be organizationally chaotic.

## Staged Dispatch Pattern

Large content (CSV params, stringBlock params, file content, the company, domain stories, VLAN / machine backstories) is staged to disk under `{scenario_dir}/staging/`, not returned in subagent response bodies. Staging is this skill's own working pattern: the tool descriptions name no staging path or assembly rule, and the Staging Layout below is the rule. The orchestrator is the sole caller of those MCP tools; subagents only write fragment files.

The hub enforces a size limit per value (table below). A value over it is refused with a message to reduce it (fewer or shorter rows, events or entries) and call again; the refusal names no staging path.

### Rules for the orchestrator

1. **Author identity-bearing fields yourself.** Before dispatching any subagent, the orchestrator owns and writes:
   - CSV header rows (`01-header.csv`), always, from the plugin catalog.
   - Passwords, samAccountNames, character IDs, file paths, unique keys — taken from `implementation.yml` or deterministically generated.
   - File metadata (the file's `path`, plus `summary` and `modifiedAt`) for `architect_text_write`, `architect_document_write`, `architect_sheet_write`, `architect_deck_write`, and `architect_log_write`, and a mail's `name`, `sentAt` and addresses for `architect_mail_write`.
2. **Allocate the identifier namespace.** When multiple subagents contribute rows to one CSV or characters to one payload, the orchestrator slices the samAccountName / id space upfront and passes the allocated slice to each subagent. Subagents never see what another subagent wrote.
3. **Check `.pushed` before planning.** If the artifact folder contains a zero-byte `.pushed` sentinel, the artifact is already on the hub. Skip.
4. **Verify from disk after every subagent return.** Never trust subagent self-reports. Run: file exists, `wc -l` in range, content-policy scan (no `TODO` / `PLACEHOLDER` markers), CSV headers match catalog (if applicable), schema-shape check for named-sections.
5. **Post-merge invariants.** After assembly, validate against the tool's Zod schema + uniqueness (no duplicate samAccountName, character id, file path) + identity cross-check (every declared password / samAccountName / etc. is byte-for-byte the plan) + count cross-check.
6. **Push, then sentinel.** One MCP call per artifact. On success, write zero-byte `.pushed` in the artifact folder.
7. **Cleanup on phase re-entry.** Before redoing a phase, delete artifact folders that DO NOT have a `.pushed` sentinel. Skip folders that do.

### Rules for the subagent

Every dispatch MUST contain:

1. **Objective** — one sentence stating what narrative content to generate.
2. **Exact fragment path** — the full absolute disk path to write to.
3. **Schema section / content rules** — what fields to fill in (narrative only — no identity fields).
4. **Allocated identity data** — the passwords, samAccountNames, character IDs the subagent must use verbatim (never invent, never reformat).
5. **Task boundaries** — single Write call; no reads; no other tool calls; return exactly one line: `done` or `failed: <reason>`; no content echo in the response.

If a subagent ever needs to "preserve existing rows" or "merge with existing content," that is the old pattern and must not be used — re-plan the fragment layout so each subagent writes its own file.

## Staging Layout

Two assembly patterns. Which one applies follows the tool's input: one text value (a CSV, a script, a text file's `content`) is concatenated; a structured payload is composed from named sections.

- **Concat** (CSVs, scripts, plaintext): folder contains fragments named `01-<label>.<ext>`, `02-<label>.<ext>`, .... Orchestrator concatenates contents in lexical filename order to build the final value.
- **Named sections** (the company, domain stories, structured files, structured backstory): folder contains files named per the schema section (e.g. `organization.json`, `executives.json`, `backstories.json`, `sheet-sales.json`). Orchestrator reads each file and composes the structured payload per the tool's Zod schema.

Per-tool size limits:

| Tool | Field | Limit |
|---|---|---|
| `architect_plugin_set` | each `settings[].value` | 512,000 bytes |
| `architect_text_write`, `architect_document_write`, `architect_sheet_write`, `architect_deck_write`, `architect_log_write`, `architect_setting_file_write`, and `architect_mail_write` | the file's words (`content`, `sections`, `entries`, `sheets` or `slides`), JSON stringified | 1,048,576 bytes |
| `architect_forest_set` | `domains`, `trusts`, `organizationalUnits` and `groups` together, JSON stringified | 512,000 bytes |
| `architect_vlan_manage_backstory` | `bpData`, JSON stringified | 512,000 bytes |
| `architect_machine_manage_backstory` (whole backstory, `bpData` only) | `bpData`, JSON stringified | 512,000 bytes |

## Default Tool Discovery

All Rogue Arena MCP tools are pre-loaded at session start — no `discover_tools` call is needed for the common set. Call MCP tools directly by name.

When calling multiple MCP tools in sequence, batch-fetch their schemas with a single `ToolSearch(select: tool1,tool2,tool3)` call rather than fetching one at a time.

**Specialty extras (loaded by the sub-skill that needs them):**

- debug-deploy: `discover_tools(category: "ROGUE_ARCHITECT_BUILDER", subcategory: "deploy")` for the deploy tools.

**Plugin catalog parts — `example` vs `sample`.** `architect_catalog_get`'s two parts are easy to confuse and serve different purposes:

- `architect_catalog_get({ part: "example", plugin })` — returns a plugin USAGE example from real scenarios (params + sibling plugins + machine context). Use when you're deciding "how do I wire this plugin into a machine?"
- `architect_catalog_get({ part: "sample", sample })` — returns CONFIG content the plugin operates on at runtime (Ghosts timeline JSON, BloodHound query, C2 profile, etc.). Use when you've installed the plugin and need to fill one of its `stringBlock`-shaped runtime config params.

`architect_catalog_get` (`part: "full"`) surfaces the per-plugin `addonConfigSamples[{ sampleId, name, notes, language }]` summaries; `part: "sample"` takes one `sampleId` as its `sample`. The `notes` field is the discovery surface — Claude reads it to pick the right sample. Samples are read-only on the architect side (authoring lives in the plugin-dev skill set).

## Industry Regulatory Frameworks

Regulated industries shape everything downstream — AD structure, file content, audit logging, segmentation.

| Industry | Frameworks | What It Drives |
|----------|-----------|----------------|
| Healthcare | HIPAA | Clinical data segmentation, audit logging, breach notification |
| Finance | SOX, PCI-DSS | Separation of duties, transaction logging, access reviews |
| Defense/Gov | ITAR, CMMC, FedRAMP | Data classification, CUI handling, supply chain security |
| Education | FERPA | Student record protection, access controls |

For regulated industries, at least ONE `currentChallenge` must reference a specific regulatory framework — not generic "regulatory requirements" but specific like "Failed PCI-DSS assessment on network segmentation."

### Industry-Specific Infrastructure

Realism assessment expects industry-specific systems to be present:

| Industry | Expected Systems |
|----------|-----------------|
| Healthcare | EMR/EHR system, PACS server, patient portal, pharmacy system |
| Finance | Trading systems, risk management, compliance monitoring |
| Legal | Document management, case management, e-discovery |
| Manufacturing | SCADA/HMI, inventory management, quality systems |
| Education | Student information system, LMS, library catalog |

## File Seeding Categories

### Per-Machine File Targets

Total file entries on the machine — not per user. Workstations usually have one primary user, so per-machine and per-user line up; servers and DCs are per-machine regardless of how many admin accounts share the machine.

| Machine Type | Files Per Machine |
|---|---|
| Workstation | 10-18 |
| Server | 5-10 |
| Domain Controller | 5-10 |
| Local / utility | 3+ |

### Filing Habit Archetypes

| Habit | Desktop | Downloads | Documents | Naming Style |
|---|---|---|---|---|
| `everything_on_desktop` | 80% | 15% | 5% | Unclear: `doc1.docx`, `final_FINAL_v3.xlsx` |
| `organized_folders` | Shortcuts only | Emptied regularly | Nested: `Work/Projects/Q4-Launch/...` | Clear with dates |
| `minimal_files` | Almost nothing | A few recent items | 8-12 files total | Cloud-first, few local files |

### File Category Distribution

| Machine Role | Business | Personal | System | Notes |
|---|---|---|---|---|
| Workstation | 50% | 25% | 25% | System = browser data, email artifacts, app configs |
| Server | 20% | 0% | 80% | Business = admin docs left by the admin |
| Domain Controller | 10% | 0% | 90% | System = AD scripts, GPO exports, audit logs |

### Date Decay Distribution (4-Tier)

| Tier | Days Ago | Percentage |
|------|----------|------------|
| Current | 0-7 | 30% |
| Recent | 8-30 | 40% |
| Older | 31-90 | 20% |
| Archive | 91-365 | 10% |

Days ago count back from the story clock's `today`; a file's date is its `modifiedAt` (`properties.modifiedAt` for a document, sheet or deck), never after `today`. At least 1 file must be more than 180 days old. The full range 0-365 must be represented. Every workstation manifest includes 1-2 email artifacts (OST, PST, or saved .eml).

## Backstory Event Categories

7 event categories: security incidents, compliance audits, system migrations, personnel changes, business milestones, process failures, organizational restructuring.

Sentiment distribution across events: 40% routine / 40% positive / 20% negative. Not every event is a crisis.

## Common Port Mappings

| Service | Ports |
|---|---|
| AD / Kerberos (auth only) | 88, 389, 636, 3268, 3269 |
| AD / Domain trust replication (full surface) | 53, 88, 135, 137-139, 389, 445, 464, 636, 3268, 3269, 49152-65535 |
| DNS | 53 (tcp/udp) |
| SMB | 445 |
| RDP | 3389 |
| SSH | 22 |
| Web | 80, 443 |
| Database | 1433 (SQL Server), 3306 (MySQL), 5432 (PostgreSQL) |

**AD trust note:** Between any two trusted VLANs (same domain, parent/child, external, forest), use `defaultPolicy: allow_all` with no rules. Don't enumerate ports — threading 445 / NetBIOS / Kerberos / LDAP individually buys nothing pedagogically and silently breaks replication when the dynamic RPC range (`49152-65535`) is omitted. The full DC-to-DC port list above is documented only for the rare segmented-trust scenario where the lesson is specifically about a misconfigured trust. See [enrichment-network.md § When to use `allow_all` vs. enumerated rules](phases/enrichment-network.md#when-to-use-allow_all-vs-enumerated-rules) for the canonical guidance.

## AD Structure Conventions

**OU hierarchy** — Always list parent OUs before children. Standard top-level: `Users`, `Computers`, `Groups`, `ServiceAccounts`, `Admins`. Department OUs nest under Users (e.g., `OU=IT,OU=Users`).

**Security group tiering** — Use scope prefixes (`GG-` Global, `DL-` DomainLocal, `UG-` Universal). Implement Tier 0/1/2 nesting: Tier 0 = DCs + AD infra, Tier 1 = member servers, Tier 2 = workstations + help desk. Mark admin-granting groups clearly in name and description.

**Service accounts** — Place in dedicated `OU=ServiceAccounts`. Name clearly: `svc-sql-prod`, `svc-backup-agent`. Assign SPNs for Kerberos-enabled services.

**Username patterns:** Primary `firstname.lastname`. Service accounts: `svc-{app}-{role}`. Admin accounts: pick ONE convention per company (`firstname.lastname.sa` or `a-firstname.lastname`). All users in a company follow the same pattern.

**Domain naming:** Single domain `company.local`, parent-child `{subdomain}.company.local`, resource forest `{function}.company.local`.

## Windows Ansible Failure Patterns

| Pattern | What It Means |
|---------|--------------|
| `Start-Service : Cannot find any service with service name` | Service installation failed silently (check for `.exe` calls) |
| `Access is denied\|PermissionDenied\|ACCESS_DENIED` | Permission or credential issue |
| `Cannot find path\|ObjectNotFound\|path does not exist` | Missing file or directory |
| `win_.*:.*failed\|The term '.*' is not recognized` | Ansible module failure |
| `The specified network password is not correct\|computer account already exists` | Domain join issue |
| `WinRM.*connection\|connection refused\|connection timed out` | WinRM connectivity issue |

## Raw Prompt Reference
Always cross-check the original user request for hard requirements such as explicit counts, naming conventions, OU paths, or domain preferences. If structured context conflicts with the prompt, explain the discrepancy and state which source you honored.
