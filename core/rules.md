# Rules (規則)

Thresholds, limits and conditions that the [workflow](workflow.md) relies on.
Roles are defined in [roles.md](roles.md). Every rule has a one-line *Why*;
the long form is in [`docs/decisions.md`](../docs/decisions.md).

## 1. Severity and merge threshold (嚴重度與合併門檻)

| Level | 中文 | Meaning | Blocks merge |
| --- | --- | --- | --- |
| **Blocker** | 阻擋 | The change is unsafe or broken: a security hole, a leaked secret, data loss, a crash on the main path, or a violation of a hard rule. | Yes |
| **Major** | 重大 | A real defect under realistic use: wrong behaviour, a missing check on a risky path, a Done-when item not met, a rule violated. | Yes |
| **Minor** | 次要 | Worth fixing, but the change works: clarity, small robustness gaps, test polish. | No |
| **Nit** | 瑣碎 | Taste or style. | No |

**Merge threshold:** every required review line reports **0 Blocker and 0
Major** on the **current head commit**, and the scripted checks (Gate 1) are
green on that same head.

- Line B (UI/UX) may use Blocker or Major only for a regression, a redesign
  clearly below the agreed bar, or a safety or usability hazard (mis-click,
  data loss, destructive action without confirmation). All other aesthetic
  remarks are Minor.
- A verdict that is missing, unreadable, ambiguous or about another commit
  counts as not approved.

*Why:* a small fixed scale lets a script, not a mood, decide whether a change
may merge. [`decisions.md#severity`](../docs/decisions.md#severity)

## 2. Slots and scope overlap (工位與範圍重疊)

- There is a **global cap** on concurrent workers (default **4**). Each live
  worker holds one slot, whether it is coding, waiting for review, fixing
  findings or waiting to merge. The slot is released only after the change
  request is merged or closed and the worker is reclaimed.
- Several workers may run in the **same project** only if **every** task
  declares its scope and **no two scopes overlap** (same file, or one folder is
  a prefix of another). A task with no declared scope runs alone in its
  project.
- An overlapping task waits in a queue until the earlier one merges. Shared
  index or overview files that many tasks touch are exempt from the overlap
  test; a conflict on them is resolved by sending the branch back to its
  Developer to update.
- New work never interrupts running work. When a slot frees up, a project with
  no running worker goes first.

*Why:* a cap bounds review load and cost, and declared scopes stop two workers
from silently editing the same lines. [`decisions.md#slots`](../docs/decisions.md#slots)

## 3. Auto-merge conditions (自動合併條件)

A change may be merged without a person **only if all of the following hold at
once, all about the same head commit**:

1. Every required review line approved that head (0 Blocker, 0 Major). Line B
   is required whenever the real diff touches the user interface. Approvals
   from older heads do not count.
   When the normal reviewer is unavailable for a long time, two independent
   [fallback models](roles.md#fallback-model-備援模型) must both approve; if
   the normal reviewer has a verdict for that head, it takes precedence.
2. Gate 1 is green on that head. (A repository with no scripted checks is
   configured explicitly as such, never assumed.)
3. The change is **not** in the [always-human](#4-always-human-reviewed-changes-一律交人審) set.
4. The change request is open, not a draft, not on hold, and merges cleanly.
5. All data needed for the decision was readable: the diff, the checks, each
   verdict, the hold state, the configuration.
6. Auto-merge is **explicitly enabled** for this repository. No configuration
   means disabled.
7. The merge request pins the reviewed head commit and the host accepts it.

If any condition is false **or unclear**, the change is not merged and an event
asking for a decision is raised. After a merge, an audit record is written. A
failed merge is reported urgently, is not retried on the same head, and is not
marked as merged.

*Why:* "all conditions, same head, any doubt means no" is the only form of
delegation that fails safe. [`decisions.md#auto-merge`](../docs/decisions.md#auto-merge)

## 4. Always human-reviewed changes (一律交人審)

These never auto-merge, whatever the reviews say. They are sent to the Human
maintainer as an event and are merged by a person:

- **Rule changes (改規則):** anything that changes this workflow's rules, the
  review or merge logic, the auto-merge tooling, the scripted checks, CI definitions or their
  configuration, or the repository's protection settings.
- **Permission changes (改權限):** anything that grants more access, widens an
  allow-list, relaxes a security limit, or adds credentials or keys handling.
- **Live services (上線服務):** anything in a repository that serves real
  users, and any change to a live deployment.

A short advisory line ("does not loosen / loosens / may loosen the gates, based
on …") may be attached for the person. It never affects the decision, and
**doubt is reported as "may loosen"**. Rule changes whose review was clean and
whose only reason for human review is "it edits the rules" may be batched into
the daily digest instead of an immediate alert; any other reason stays urgent.

*Why:* the rules and the keys are what protect everything else, so the
changes that could weaken them cannot be approved by the machinery they
govern. [`decisions.md#human-review-only`](../docs/decisions.md#human-review-only)

## 5. Fail-closed (預設拒絕)

When a check cannot be completed, a verdict cannot be parsed, data is missing,
configuration is unreadable or malformed, two sources disagree, or the state
is anything the rules do not name: **the answer is no**. No merge, no approval,
no "probably fine". The action taken instead is an event that asks a person to
decide.

Fail-closed applies to the exceptions in the other direction as well: an
uncertain classification of "is this an always-human change?" resolves to
"yes, it is".

*Why:* an unknown state is the most dangerous one, and a false stop costs a
minute while a false go may cost a leak. [`decisions.md#fail-closed`](../docs/decisions.md#fail-closed)

## 6. Event notification instead of polling (門鈴)

Workers and the Orchestrator are **woken by events**, not by loops that keep
asking "is it done yet?".

- Events that ring the doorbell: a result is ready, a worker is stuck, a
  verdict arrived, a change was merged, a deployment finished or failed.
- Two channels: **urgent** (immediate) and **batch** (a digest at fixed times).
  Urgent: a decision is needed (except a rule-change change request that
  reviews found clean, see §4), anything in a live service, a failed
  deployment, a broken workflow, a rejection cap reached, a merge failure.
  Everything else (done, approved, merged, deployed) is batched.
- Events are de-duplicated: the same event is delivered once.
- If routing information is missing or broken, fall back to the **batch**
  channel and log it, except for events where delay is unsafe (for example, a
  merge exception), which fall back to **urgent**.
- A long-interval heartbeat may exist only as a safety net for a lost event,
  never as the way work is tracked.

*Why:* polling burns capacity while nothing happens and still misses things;
an event arrives exactly when something changed. [`decisions.md#doorbell`](../docs/decisions.md#doorbell)

## 7. Result report format (結果回報格式)

When a worker finishes or is stuck, it writes **one result file, written once,
in one atomic write** (write a temporary file, then rename it over the
final name), after the work (and the push and the change request, if any) is
done. A reader or watcher therefore never sees a half-written file.

1. **Line 1:** exactly `完成` (done) or `要決策` (needs a decision).
2. **Lines 1–5:** a summary a person can act on without reading further.
3. **From line 6:** machine-readable metadata lines (`key: value`): the stage
   (for example `pr-open`) and the change request link. Only known keys; enumerated fields (such
   as the stage) take fixed values, and link fields are validated against a
   fixed format.
4. A **key points** section: file tree, results of the sensitive-data checks
   (rule names and counts only, never the matched content), any rule loosened
   (itemised, or "none"), test and CI results, the head commit, and anything
   not yet sure to be publishable.
5. An **acceptance checklist**: one line per Done-when item, each marked
   *passed* (with evidence), *failed* (with evidence) or *not applicable* (with
   the reason).

Rules for the file itself:

- "Done" is allowed only if the change request exists. No change request means
  `要決策`.
- A new round rewrites the whole file in one write; it is never appended to.
  Rewriting is what triggers the next review.
- The file is checked by a format checker before the worker reports it.
- Requirements that appeared after dispatch are listed in the file but do not
  widen the round.

*Why:* a fixed, once-written format can be read, checked and acted on by a
script with no guessing. [`decisions.md#result-format`](../docs/decisions.md#result-format)

## 8. Sensitive data (機敏資料)

Every file, file name, commit message and change-request text is treated as
**publishable**. They must never contain: tokens, keys, passwords, internal
network addresses or host names, container or machine identifiers, tunnel or
remote-access service configuration, personal e-mail addresses, names of
internal systems, or names of live services and customers. Use neutral
placeholders ("the dev container", "live service A", "customer A").

Secret scanning over the whole history and the sensitive-term scan run in
Gate 1. A hit is **fixed**, never suppressed by an allow-list or by relaxing a
rule. The private term list lives outside the repository and is never copied
into it, quoted in a message, or listed in a result.

*Why:* history is permanent and visibility may change later; a leak cannot be
taken back. [`decisions.md#sensitive-data`](../docs/decisions.md#sensitive-data)
