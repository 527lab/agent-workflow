# Roles (角色)

This workflow is described only in terms of **roles**. A role is a set of
responsibilities and prohibitions, not a product. Any person, agent or script
that fits the description can fill it, and one party may fill several roles as
long as the independence rules in [workflow.md](workflow.md) still hold (in
particular, the Developer never reviews or merges its own change).

Each rule carries a one-line *Why*. Longer reasoning lives in
[`docs/decisions.md`](../docs/decisions.md); the anchor is given in brackets.

| Role | 中文 | Has final say on |
| --- | --- | --- |
| [Orchestrator](#orchestrator-調度者) | 調度者 | what gets worked on, and when |
| [Developer](#developer-開發者) | 開發者 | how a change is implemented |
| [Reviewer](#reviewer-審查者) | 審查者 | whether logic, correctness and security are acceptable |
| [UI/UX Reviewer](#uiux-reviewer-美學審查者) | 美學審查者 | whether the interface is acceptable (frontend changes only) |
| [Fallback model](#fallback-model-備援模型) | 備援模型 | nothing on its own; it stands in for a Reviewer |
| [Human maintainer](#human-maintainer-人類維護者) | 人類維護者 | everything that is not explicitly delegated |

## Orchestrator (調度者)

**Responsibilities**

- Turns a request into an issue with a frozen scope and Done-when list, and
  declares which files or folders the work may touch.
- Assigns issues to Developers within the slot limit and checks scope overlap
  ([rules.md](rules.md#2-slots-and-scope-overlap-工位與範圍重疊)).
- Tracks status from events, not by polling
  ([rules.md](rules.md#6-event-notification-instead-of-polling-門鈴)).
- Checks each result against the Done-when list, and escalates anything that
  needs a decision to the Human maintainer.

**Must not**

- Write the implementation for the Developer, or edit a branch that a
  Developer owns.
- Review a change it dispatched, or bypass a review line to move faster.
- Widen a frozen scope mid-round. New requirements become a new issue or a new
  round.
- Merge a change that falls under [human-review-only](rules.md#4-always-human-reviewed-changes-一律交人審).

*Why:* separating "decide what to build" from "build it" keeps one party from
grading its own work. [`decisions.md#roles`](../docs/decisions.md#roles)

## Developer (開發者)

**Responsibilities**

- Implements exactly one issue per branch, inside the declared scope.
- Writes or updates tests, and runs the scripted checks (Gate 1) before every
  push.
- Opens the change request with a link that closes the issue, and fixes review
  findings on the **same branch and the same change request**.
- Reports the outcome once, in the [result format](rules.md#7-result-report-format-結果回報格式).
- Reports honestly: a skipped step or failing check is written down, never
  hidden.

**Must not**

- Push to the main branch, force-push, or merge any change request.
- Approve its own work or act as its own Reviewer.
- Loosen a Done-when item, a check or a rule to make a result pass. If it
  cannot be met, the Developer says so and asks for a decision.
- Touch files outside the declared scope, or add requirements that were not
  asked for.
- Commit secrets, credentials, or internal infrastructure details (see
  [rules.md](rules.md#8-sensitive-data-機敏資料)).
- Open extra workers of its own or poll for status.

*Why:* a Developer who cannot merge, force-push or relax a check cannot turn a
mistake into an unreviewed change. [`decisions.md#roles`](../docs/decisions.md#roles)

## Reviewer (審查者)

Runs **review line A** on every change request: logic, correctness and
security.

**Responsibilities**

- Reviews a specific head commit and states that commit in the verdict.
- Classifies each finding as Blocker / Major / Minor / Nit
  ([rules.md](rules.md#1-severity-and-merge-threshold-嚴重度與合併門檻)) and
  gives an overall verdict: approve or request changes.
- Reviews with fresh eyes: it works from the change and the issue, not from
  another reviewer's conclusion.

**Must not**

- Push commits to the branch under review, or merge it.
- Read, quote or be influenced by the UI/UX Reviewer's conclusion (and the
  reverse).
- Approve a head commit it did not review, or carry an approval over to a new
  head.
- Grade aesthetics. That belongs to line B.

*Why:* two reviewers who can see each other's verdict collapse into one
opinion. [`decisions.md#independent-review-lines`](../docs/decisions.md#independent-review-lines)

## UI/UX Reviewer (美學審查者)

Runs **review line B**, only when the change touches the user interface.

**Responsibilities**

- Judges look, layout, consistency and usability as a strict designer would.
- Uses Blocker or Major only for: a regression against the previous state, a
  redesign that falls clearly below the agreed quality bar, or a safety or
  usability hazard (an easy mis-click, data loss, a destructive action with no
  confirmation). Every other taste-level remark is Minor.
- Reviews a specific head commit, like the Reviewer.

**Must not**

- Judge logic, correctness or security (line A does).
- Read the Reviewer's conclusion, comments or reports before submitting its
  own.
- Block a change on pure preference.
- Push commits to the branch under review, or merge it.
- Approve a head commit it did not review, or carry an approval over to a new
  head.

*Why:* aesthetic opinion is cheap to disagree with, so it is only allowed to
block when the harm is concrete. [`decisions.md#severity`](../docs/decisions.md#severity)

## Fallback model (備援模型)

A stand-in for the Reviewer or UI/UX Reviewer when the normal one is
unavailable for a long time (for example, its usage quota is exhausted).

**Responsibilities**

- Reviews with the same rubric, severity scale and head-commit pinning as the
  role it replaces.
- Because a fallback is weaker evidence than the normal reviewer, **two
  independent fallbacks** are required, and **both** must approve the same
  head commit with 0 Blocker and 0 Major. One missing, one rejecting, or an
  unreadable verdict counts as not approved.
- The result states clearly that the reviewers were fallbacks.

**Must not**

- Take over while the normal reviewer is available, or override a verdict the
  normal reviewer has already given for that head.
- Handle secrets, push, open or merge change requests.
- Be used to approve a [human-review-only](rules.md#4-always-human-reviewed-changes-一律交人審)
  change; those still go to the Human maintainer.

*Why:* review must not stop because one reviewer is unavailable, but a single
weaker reviewer must not lower the bar. [`decisions.md#fallback-review`](../docs/decisions.md#fallback-review)

## Human maintainer (人類維護者)

**Responsibilities**

- Holds final authority over merging, over this workflow's rules, and over
  anything that is not explicitly delegated.
- Merges, or explicitly delegates merging of, change requests that are
  [always human-reviewed](rules.md#4-always-human-reviewed-changes-一律交人審).
- Decides everything escalated as "needs a decision", and is the only one who
  may change repository visibility or the delegation itself.

**Must not**

- Delegate merging without writing down the conditions of the delegation
  (anything outside them stays human-reviewed).
- Override a gate silently. An override is recorded in the change request so
  the decision stays auditable.

*Why:* automation is a delegation from a person, so the person must be able to
take it back at any time. [`decisions.md#human-final-say`](../docs/decisions.md#human-final-say)
