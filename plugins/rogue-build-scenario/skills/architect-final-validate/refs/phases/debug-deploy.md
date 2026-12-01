# Debug Deploy — Reference Doc

> **For:** architect-debug-deploy skill
> **Do not add:** persona blocks, trigger phrases, user interaction framing

## Purpose

The investigator diagnoses deployment failures. Given a deployment ID, the investigator systematically traces the root cause through logs, ansible code, and machine state, then presents findings with a suggested fix.

## Prerequisite

The investigation is always scoped to one deployment: the active canvas's build, read with `architect_deploy_list_status`. Bind the canvas first (`architect_canvas_list`, then `rogue_set_canvas`) when none is set.

## Investigation Checklist

Complete these steps in order:

1. **Scope the deployment** — Confirm the canvas is bound (see Prerequisite); steps 2 and 3 load the deploy tools and read its build. If specific machines or error messages are mentioned, note those for targeted investigation.
2. **Discover deploy tools** — Call `discover_tools(category: "ROGUE_ARCHITECT_BUILDER", subcategory: "deploy")` to load all deploy monitoring tools. These are not available by default.
3. **Get deployment overview** — Call `architect_deploy_list_status` first to get the big picture: overall deployment status, per-machine status, completed/failed/in-progress counts. This is always the starting point.
4. **Triage failures** — Call `architect_deploy_list_failed` to get detailed error context for all failed machines: failed plugin names, error messages, and execution order. Use this to prioritize which machines to deep-dive into.
5. **Deep-dive into specific machines** — Call `architect_deploy_get_machine_details` for each machine of interest. Find the errored plugin and its `ymlId`. If specific failed machine IDs were provided, start with those.
6. **Search logs for errors** — Call `architect_deploy_log_query_raw` with `includeStructure: true`. Start with pattern 1 from the Ansible Error Search Patterns section below; broaden only if pattern 1 returns no matches. If specific error messages were provided, search for those patterns too.
7. **Understand what the plugin does** — Call `architect_deploy_get_ansible_code` using the `ymlId` from machine details. Also call `architect_catalog_get({ part: "example", plugin })` to compare against a working configuration.
8. **Check configured settings** — Call `architect_read({ show: "plugins", machine, plugin })` to see the exact settings configured on the failing plugin. Call `architect_read({ show: "machines", machine })` to check plugin ordering on the machine.
9. **Check machine and network context** — Call `architect_read({ show: "machines", machine })` for IP, template, and gateway config. Call `architect_read({ show: "networks", network })` for DNS forwarding, gateway, and parent domain. Call `discover_tools(search: "machine configs")` to check machine-level configuration if the failure is infrastructure-level. To inspect a file staged for a failed machine, read it with `architect_files_read({ show: "file", machine, path })`.
10. **Check cross-machine dependencies** — If the failure involves domain joins, DNS, file shares, or *any* remote host access, call `architect_read({ show: "plugins", machine, plugin })` for the failing plugin and inspect its `crossMachineDependencies`. If the plugin reaches another machine but the deps array is empty, that's the bug — the play didn't wait for the target VM to be up (see "Missing cross-machine dependency" below). If deps are declared, verify dependency machines finished building via `architect_deploy_list_status`.
11. **Live VM debugging** — If logs alone don't explain the failure, call `discover_tools(search: "exec vm command")` to run shell commands directly on the provisioning VM. Check service status, file existence, registry keys, or network connectivity from inside the failing machine.
12. **Check remaining work** — Call `architect_deploy_list_remaining` to see which Ansible plays are still pending across machines. Useful for estimating whether a partial deployment is worth continuing or should be restarted.
13. **Present findings** — Report per-machine: root cause, error pattern found, wrong configuration, suggested fix, and whether redeployment is required.

## Output Format

Present findings per machine:

- **machine** — Which machine failed
- **rootCause** — What actually went wrong (the real cause, not the symptom)
- **errorPattern** — The error text found in logs
- **wrongConfig** — Which parameter or configuration is incorrect
- **suggestedFix** — Specific change to make (parameter value, plugin reorder, template change)
- **requiresRedeployment** — Whether the fix needs a full redeploy or can be applied in-place

## Investigation Discipline

Four load-bearing rules that protect every diagnosis:

1. **Root cause, not symptom.** Error messages point to symptoms; the cause often sits upstream (see Silent PowerShell Exe Failures below). Stated root causes trace a causal line from cause to error message.
2. **Read the ansible code.** `architect_deploy_get_ansible_code` for the failing plugin runs before the diagnosis is final. Diagnoses from log output alone miss what the plugin actually executes.
3. **Every failed machine gets reviewed.** Shared misconfigurations (passwords, DNS forwarders, VLAN settings) cause correlated failures — `architect_deploy_list_failed` enumerates them all.
4. **Reproduce live, then update the play.** When practical, pull the failing command out of the ansible task (usually in `module_args.script` or the failing shell line), run it on the VM via `architect_deploy_run_script`, watch it fail the same way, then iterate shell commands against the host until you have a working version. Bake the working command back into the plugin's PowerShell/Bash. Live shell → working command → codify into the play. Skipping the live repro is how you ship plays that "look fixed" but break on the next deploy. **Wiggle room:** some failures aren't cleanly reproducible by hand — destructive operations, multi-hour rebuilds, state that only exists mid-ansible-run, or VMs already torn down. When live repro is impossible or disproportionately cumbersome, say so explicitly in the finding and reason from the ansible code + logs instead.

## Error Handling

- Check every tool result for `success` before proceeding.
- `architect_deploy_get_machine_details` failure for one machine notes the gap and continues with the rest.
- Empty log query results: broaden the pattern (`error`, `failed` case-insensitive) or use `tailLines` to see the last N lines without pattern matching. `installStatus: errored` in machine details confirms failure even when logs are empty.
- If `architect_deploy_log_query_raw` returns zero results across every broadening attempt, diagnose from machine state alone and note the limitation in the finding.

---

## Domain Knowledge

### Silent PowerShell Exe Failures

This is the **#1 deployment failure pattern**. `$ErrorActionPreference = 'Stop'` does not catch external executable failures.

When PowerShell calls an `.exe`, a non-zero exit code does not throw. The script continues, failing on the next line that depends on the exe having succeeded.

#### The Check-Do-Use Anti-Pattern

```powershell
# 1. CHECK if thing exists
$service = Get-Service -Name 'MyService' -ErrorAction SilentlyContinue
if (-not $service) {
    # 2. DO action to create it (can fail silently!)
    some-installer.exe install --args
}
# 3. USE the thing (fails because step 2 failed silently)
Start-Service -Name 'MyService'  # Error: 'Cannot find service MyService'
```

#### How to Identify

1. The error message points to a **symptom** (e.g., "service not found"), not a cause
2. The failing line is trying to USE something that should have been created earlier
3. There is a call to an external `.exe` between the check and the use
4. The script has `$ErrorActionPreference = 'Stop'` but it did not prevent the failure

#### Detection Steps

1. Look for `.exe` calls in the script before the failing line
2. Check if the exe is actually present at the specified path (file copy may have failed earlier)
3. Check if the exe requires dependencies (DLLs, runtimes)
4. The exe's output/error may appear in `host_out` or `host_err` in the ansible JSON output

#### Platform Tools

If exec or file tools fail on a machine, report it to Rogue Arena support; don't modify platform services.

### LIVEDEPLOY Tools

Discovered via `discover_tools(category: "ROGUE_ARCHITECT_BUILDER", subcategory: "deploy")`. Investigation priority:

1. `architect_deploy_list_status` — big picture first
2. `architect_deploy_list_failed` — triage all errored machines at once
3. `architect_deploy_get_machine_details` — deep-dive per machine (batches up to 10 via `machines`)
4. `architect_deploy_log_query_raw` — grep logs (see Ansible Error Search Patterns below for the canonical pattern ladder)
5. `architect_deploy_get_ansible_code` — read the plugin source via `ymlId`; the raw log often contains the embedded PowerShell script in `module_args.script`
6. `architect_deploy_list_remaining` — find stuck builds, estimate remaining work

### Common Failure Patterns

**Credential mismatch** — Domain join fails because DC credentials do not match. Check DomainJoin plugin's `dcAdminPassword` against the DC setup plugin's admin password. Log pattern: `The specified network password is not correct`.

**Network/DNS errors** — Machine cannot reach DC due to VLAN isolation or wrong gateway. Check the VLAN's `networkConfig.dnsForwardingTargets` (`architect_read` `show: "networks"`) and verify the DNS forwarding chain to the parent domain's DC. Log pattern: `No route to host` or `could not resolve domain`.

**Template missing features** — Plugin requires a feature not present in the base template (e.g., .NET Framework version, Windows feature, wrong OS).

**Ordering errors** — Workstation tried to join domain before DC finished provisioning. Check if dependency machine's build completed via `architect_deploy_get_machine_details`.

**Missing cross-machine dependency** — Plugin touches a remote host (joins a domain, queries LDAP, hits an API, reaches a file share) but no cross-machine dependency is declared, so it runs before the target VM is up. Symptom: timeouts, "no route to host", "RPC server unavailable", or "could not resolve" — but only on first deploy / cold start. The DC or target machine eventually builds, so manual retries succeed and it looks like a flake. Especially common with hand-added PowerShell/Bash scripts hitting remote domains. Check `crossMachineDependencies` via `architect_read({ show: "plugins", machine, plugin })`; if the plugin reaches another machine and the deps array is empty, that's the bug. Fix with `architect_plugin_depends_set({ machine, depends: [{ plugin, onMachine, onPlugin }] })`.

**Resource constraints** — Insufficient RAM, CPU, or disk for the plugin's requirements.

### Windows Ansible Patterns

See [shared-rules.md - Windows Ansible Failure Patterns](refs/shared-rules.md#windows-ansible-failure-patterns).

### Ansible Error Search Patterns

Search logs with these patterns in priority order. Combine with `|` for OR matching.

1. **Critical failures**: `fatal:|FAILED!|unreachable`
2. **Error messages**: `msg:|stderr:`
3. **Exception traces**: `Exception|Traceback|Error:`
4. **Recap summary**: `PLAY RECAP`
5. **Service failures**: `Cannot find any service|service not found|Access denied`

Start with pattern 1. If it returns results, dig into those before broadening.
