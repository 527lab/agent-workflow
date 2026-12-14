# Workflow (流程)

The path of one change, from request to merge. Roles are defined in
[roles.md](roles.md); thresholds and limits are in [rules.md](rules.md).
The whole flow is drawn in the [top-level README](../README.md#overall-flow-整體流程圖).

Each step carries a one-line *Why*; the long form lives in
[`docs/decisions.md`](../docs/decisions.md).

## 0. Intake and frozen scope (需求進件與凍結)

A request becomes an **issue** before any work starts. The Orchestrator
writes down the goal, the scope (which files or folders may change) and a
**Done-when** list. These are frozen for the round. A comment added after
dispatch is recorded but does not widen the round; changed requirements start
a new round.

*Why:* a Developer can only be held to a target that stays still, and a review
can only be judged against a fixed list. [`decisions.md#requirements-frozen`](../docs/decisions.md#requirements-frozen)

## 1. Issue-driven work and branch (issue 驅動、分支)

1. Every change starts from an open issue `#N`.
2. The Orchestrator checks the [slot limit and scope overlap](rules.md#2-slots-and-scope-overlap-工位與範圍重疊)
   before dispatching.
3. The Developer branches from an up-to-date main branch, one issue per
   branch, with the issue number in the branch name and in commit messages.

*Why:* one issue per branch keeps a change reviewable and revertable on its
own. [`decisions.md#issue-driven`](../docs/decisions.md#issue-driven)

## 2. Gate 1: scripts first (腳本先行)

Before any reviewer is engaged, scripted checks run and must be fully green on
the head commit:

- lint and static/type checks,
- the test suite,
- security scans (secret scanning over the whole history, plus a check for
  sensitive terms in file contents and file names).

The Developer runs the same checks locally before every push, so nothing red is
pushed. Reviewers are engaged only after Gate 1 is green on the current head.

*Why:* a script finds in seconds what a reviewer would spend a slow, limited
review on. [`decisions.md#scripts-first`](../docs/decisions.md#scripts-first)

## 3. Gate 2: two independent review lines (兩條獨立審查線)

| Line | Role | Judges | Runs when |
| --- | --- | --- | --- |
| **A** | Reviewer | logic, correctness, security | always |
| **B** | UI/UX Reviewer | look, layout, usability | only if the change touches the user interface (markup, styles, components, templates, style tokens) |

- Whether line B runs is decided from the **actual diff**, not from the
  description of the change request.
- The lines work separately and **must not read each other's conclusions**
  (reports, comments, threads). If they must run one after the other for
  resource reasons, the second still submits its own verdict before reading
  anything from the first.
- Each verdict names the exact head commit it reviewed, and counts only for
  that head.

*Why:* two lines that can see each other become one opinion, and a verdict
without a commit can be silently reused after the code changed.
[`decisions.md#independent-review-lines`](../docs/decisions.md#independent-review-lines)

## 4. Findings and the rework loop (審查退件迴圈)

Findings use the [severity scale](rules.md#1-severity-and-merge-threshold-嚴重度與合併門檻).

- Any Blocker or Major from any required line sends the change back to the
  **same Developer, on the same branch and the same change request**. No new
  change request and no new dispatch.
- After the fix is pushed, Gate 1 runs again, and then **every required line
  reviews the new head**. Earlier approvals do not carry over.
- The number of rework rounds is capped. When the cap is hit, the change
  request is escalated to the Human maintainer as "needs a decision" instead of
  looping.
- If the branch no longer merges cleanly, it goes back to the Developer to
  update before any review is spent on it.

*Why:* fixing in place keeps history in one thread; the cap stops an endless
loop from burning review capacity. [`decisions.md#rework-loop`](../docs/decisions.md#rework-loop)

## 5. Routing the merge decision (合併決定的分流)

When every required line approves the current head with 0 Blocker and 0 Major
and Gate 1 is green on it:

- **Always-human changes** ([rules.md §4](rules.md#4-always-human-reviewed-changes-一律交人審)):
  rules, permissions or live services. Sent to the Human maintainer, who
  merges.
- **Everything else**: merged automatically only if **all** the
  [auto-merge conditions](rules.md#3-auto-merge-conditions-自動合併條件) hold.
  If any is unclear, it is not merged and it is escalated
  ([fail-closed](rules.md#5-fail-closed-預設拒絕)).

*Why:* automation is allowed only where a mistake is cheap to undo.
[`decisions.md#auto-merge`](../docs/decisions.md#auto-merge)

## 6. Merge pinned to the reviewed head (合併釘住審查過的 head)

The merge request names the **exact head commit that was reviewed** and is
refused by the host if the branch has moved. Anything pushed after the review
therefore cannot ride along.

*Why:* approval is about a specific commit; pinning makes "reviewed" and
"merged" the same thing. [`decisions.md#pin-head`](../docs/decisions.md#pin-head)

## 7. After the merge (合併之後)

- The merge is logged (change request, head commit, each line's verdict, Gate 1
  result, time) so a person can spot-check it later.
- Deployment, if any, follows the project's own deployment rules. A failed
  deployment is an urgent event, never a silent one.
- The worker's session is reclaimed and its slot is released only after the
  change request is merged or closed.
- A person periodically samples merged changes. This is the audit that
  complements the automation; it does not change any gate.

*Why:* delegation without an audit trail cannot be trusted or revoked.
[`decisions.md#post-merge-audit`](../docs/decisions.md#post-merge-audit)
