# agent-workflow

A role-based, tool-neutral workflow for AI-assisted software development
(AI 開發工作流): requests become issues, scripts check first, two independent
review lines judge each change, and only a change that passes every gate on the
same commit may merge. Anything risky goes to a person.

The repository is built so that its rules can be read, reused and audited by
anyone: roles are described by what they may and may not do, never by the
product that happens to fill them.

## Structure: `core/` and `profiles/` (兩層結構)

| Layer | Contains | How to read it |
| --- | --- | --- |
| [`core/`](core/README.md) | General rules, written with roles only | Start here. [Roles](core/roles.md), then the [workflow](core/workflow.md), then the [rules](core/rules.md). |
| `profiles/` (e.g. [`profiles/david`](profiles/david/README.md)) | One person's or team's concrete choices: which party fills which role, preferences, overrides | Read after `core/`. A profile may add detail or tighten a rule; it may not loosen a `core/` rule. |

Reading rule: `core/` says **what must hold**; a profile says **who and how**.
When the two disagree, `core/` wins. Long-form reasoning for each rule is kept
in [`docs/decisions.md`](docs/decisions.md); repository tooling is in
[`scripts/`](scripts/README.md).

## Overall flow (整體流程圖)

From request intake to merge and deployment, including the review rework loop
and the exit to human review. Gate 1 is the scripted checks; Gate 2 is the
two independent review lines (A always, B only for interface changes).

```mermaid
flowchart TD
    REQ["Request intake<br/>需求進件"] --> ISSUE["Issue with frozen scope<br/>and Done-when list"]
    ISSUE --> SLOT{"Free slot and<br/>no scope overlap?"}
    SLOT -- "no: wait in queue" --> SLOT
    SLOT -- yes --> DEV["Developer works on a branch<br/>one issue per branch"]
    DEV --> G1{"Gate 1: scripts<br/>lint, tests, security scans<br/>腳本先行"}
    G1 -- red --> DEV
    G1 -- green --> PR["Push and open change request<br/>closes the issue"]
    PR --> UI{"Touches the<br/>user interface?"}
    UI -- no --> LA["Line A: logic,<br/>correctness, security"]
    UI -- yes --> LA
    UI -- yes --> LB["Line B: UI/UX<br/>aesthetics, usability"]
    LA --> JOIN{"Same head commit:<br/>every required line<br/>0 Blocker and 0 Major?"}
    LB --> JOIN
    JOIN -- "no: findings sent back" --> DEV
    JOIN -- "rework cap reached<br/>or anything unclear" --> HUMAN
    JOIN -- yes --> EXC{"Always human-reviewed?<br/>rules, permissions,<br/>live service"}
    EXC -- yes --> HUMAN["Human maintainer decides<br/>交人審"]
    EXC -- no --> AUTO{"All auto-merge<br/>conditions hold?<br/>any doubt = no"}
    AUTO -- no --> HUMAN
    AUTO -- yes --> MERGE["Merge pinned to the<br/>reviewed head commit<br/>釘住審查過的 head"]
    HUMAN -- "changes requested" --> DEV
    HUMAN -- approved --> HMERGE["Human merges"]
    MERGE --> AUDIT["Record merge audit"]
    HMERGE --> AUDIT
    AUDIT --> DEPLOY["Deploy if applicable"]
    DEPLOY --> DONE["Slot released,<br/>completion event<br/>門鈴"]
```

Reading the diagram:

- **Rework loop:** any Blocker or Major returns the change to the same
  Developer on the same branch and change request. After the fix, Gate 1 and
  every required line run again on the new head. Old approvals never carry over.
- **Exit to a person:** always-human changes go through both review lines first
  and are then merged by a person whatever the verdicts say; a reached rework
  cap and any unclear state also end at the Human maintainer. The default is "no" (fail-closed).
- **Independence:** lines A and B never see each other's conclusions.

## CI / Contributing

Every pull request runs `npm test`, gitleaks over the full history and `scripts/scan-sensitive` (see `scripts/README.md`).

- While the repository is private, CI runs on a self-hosted runner (`runs-on: [self-hosted, Linux]`), because GitHub-hosted runners cost money for private repositories.
- **Before the repository is made public, change every `runs-on` in `.github/workflows/ci.yml` back to `ubuntu-latest`.** Public repositories get GitHub-hosted runners for free, and a self-hosted runner must not be used for a public repository: anyone could open a pull request and run code on that machine.
