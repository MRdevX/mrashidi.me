---
name: infra-review
description: >-
  Review: Reviews an infrastructure change before it is applied: Terraform, OpenTofu or Terragrunt
  code and plans, Helm chart and values diffs, Kubernetes manifests, CI workflow changes. Looks
  for resources destroyed or replaced, wider IAM, public exposure, secrets in plain text or state,
  floating image tags, missing limits and probes, and the blast radius of one apply. Works from
  the diff and a plan or `helm diff` output, and never applies anything. Use when asked to review
  a Terraform plan, a Helm or values change, a manifest, a deploy or workflow change, or "is this
  safe to apply". Application code in the same diff is `/review`.
argument-hint: "[base branch, commit or PR] [plan or helm-diff file]"
---

An infrastructure change is judged by what it does to running systems, which the diff alone does
not show: one changed attribute can replace a database. This skill reads `git diff <base>...HEAD`
and, when the user supplies one, a saved plan or `helm diff` output.

It never runs `apply`, `destroy`, `import`, `state` writes, `helm upgrade`, `helm install`,
`kubectl apply` or anything else that changes a system. `validate`, `fmt -check`, `plan`,
`helm template`, `helm lint` and `kubectl diff` are allowed, and only against environments the
**Environments** fact marks as readable; without that fact, work from files only. A plan needs
credentials and may take a state lock: ask before running one, and prefer a plan the user or CI
already produced.

The security axis of `/review` (agent `furio`) still runs for the code part of the diff; this
skill covers what a deploy tool will do. The house security rules: house rules §10.

## 1. Scope the change

Group the changed files by tool and by the environments each reaches (workspace, account or
project, cluster, namespace). One module or one values file shared by several environments counts
for all of them. No plan supplied and resources change: say that replace and destroy cannot be
confirmed from the diff, and ask for the plan output.

## 2. Check

| Look for | Where it shows | Smallest safer change |
| --- | --- | --- |
| Destroy or replace | Plan lines `-/+`, `must be replaced`, `forces replacement`; a renamed resource or module address; a changed force-new attribute (name, zone, engine, subnet) | `moved` block or state move for a rename; `prevent_destroy` and deletion protection on data stores; a new resource plus a migration instead of a replace |
| Wider access | New or broader IAM bindings and roles, `*` in actions or resources, a primitive owner or editor role, cluster-admin, a service account reused across workloads | The narrowest role on the narrowest resource, bound to a group or a dedicated service account |
| Public exposure | Ingress or load balancer made external, `0.0.0.0/0` or `::/0` in a firewall or security group, a public bucket, a database with a public address, a removed auth or WAF rule | An internal address, an allowlist, or the exposure stated as intended in the change |
| Secrets | A literal credential in code, a values file, a manifest or CI env; a secret that lands in state or in plan output | A reference to the secret store. Report the file and the key name, never the value; a committed secret is rotated by its owner |
| State and locking | A backend, workspace or state key change, locking switched off, a state file in the diff, provider or module versions unpinned or widened | Pin versions; move state on purpose, in its own change |
| Limits and probes | A workload without requests and limits, without readiness or liveness probes, or with a much larger request | Set them from the current usage |
| Floating images | `latest`, a branch tag, no tag, `imagePullPolicy: Always` on a mutable tag | A version tag or a digest |
| Availability | Replicas reduced, a disruption budget removed or set so a node drain can take every pod, a single-replica control-plane or mesh component, a rollout strategy changed to recreate | Keep one more replica than the budget allows to be down |
| CI permissions | `permissions: write-all` or a wider token, `pull_request_target` with a checkout of the PR head, secrets passed to code from a fork, a third-party action on a tag or branch | Least permissions per job; third-party actions pinned to a commit SHA |
| Blast radius | One apply or one chart release that touches several environments, or production in the same run as staging | Split per environment, lowest first, with a check between |

## 3. Verify each finding

Read the resource in the base branch and, with a plan, the matching plan lines. A finding that the
plan contradicts is dropped; one the plan cannot show (a values default, a CI permission) says so.

## Report

| Verdict | File:line | Finding | Smallest safer change |
| --- | --- | --- | --- |

Verdict is BLOCK (data loss, public exposure, a secret, production replaced), WARN, or NOTE. Then:
the environments one apply touches, the commands that were run, what was judged without a plan,
and "no findings" in one line when that is the result.
