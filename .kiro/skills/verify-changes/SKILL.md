---
name: verify-changes
description: Plan, debug, test and review code changes, security, regressions and release readiness.
---
Inspect repository instructions and relevant code first. Define acceptance criteria and smallest safe change. Reproduce bugs before fixing where possible. Add regression tests and cover negative paths, authorization and concurrency where relevant. Run targeted tests then build and broader tests as feasible. Inspect diff for secrets, destructive operations, dependency changes, injection, broken contracts and cost regressions. Do not suppress failures or invent results. Report changed files, commands, outcomes and remaining blockers. Never deploy or alter production without approval.
