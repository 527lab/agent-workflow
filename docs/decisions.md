# Decision records (決策紀錄)

One record per rule in [`core/`](../core/README.md). Each has a **stable
anchor** that `core/` links to; do not rename an anchor without updating the
links. The format is ADR-style:

- **Context (背景)**: what went wrong or what pressure existed.
- **Decision (決定)**: the rule, as it stands in `core/`.
- **Why (理由)**: the reasoning.
- **Cost or alternatives (代價或替代方案)**: what the rule costs, and what was
  tried or ruled out.

**Reading the alternatives.** "Tried" means the alternative was in use in the
working record and later changed. "Not adopted" means an option that the
reasoning rules out; it is not a claim that it was formally debated.

For the order in which these decisions were made, see
[`evolution.md`](evolution.md). Numbers such as "4 slots" are the defaults in
`core/`; a [profile](../profiles/david/tweaks.md) may tune them within the
limits `core/` allows.

| Anchor | Decision | Core rule |
| --- | --- | --- |
| [`roles`](#roles) | Roles, not products; the Developer cannot merge or relax checks | [roles.md](../core/roles.md) |
| [`human-final-say`](#human-final-say) | Automation is a revocable delegation from a person | [roles.md](../core/roles.md#human-maintainer-人類維護者) |
| [`requirements-frozen`](#requirements-frozen) | Requirements freeze at dispatch | [workflow.md §0](../core/workflow.md) |
| [`issue-driven`](#issue-driven) | One issue, one branch, one change request | [workflow.md §1](../core/workflow.md) |
| [`scripts-first`](#scripts-first) | Gate 1 (scripts) before any reviewer | [workflow.md §2](../core/workflow.md) |
| [`severity`](#severity) | Four levels; only Blocker and Major block | [rules.md §1](../core/rules.md) |
| [`independent-review-lines`](#independent-review-lines) | Two review lines never see each other's conclusions | [workflow.md §3](../core/workflow.md) |
| [`aesthetic-review`](#aesthetic-review) | The UI/UX line may block in only three cases | [rules.md §1](../core/rules.md) |
| [`rework-loop`](#rework-loop) | Findings go back to the same worker, same change request, capped | [workflow.md §4](../core/workflow.md) |
| [`slots`](#slots) | A global cap on workers; scope declarations decide parallelism | [rules.md §2](../core/rules.md) |
| [`auto-merge`](#auto-merge) | All conditions, same head, explicitly enabled | [rules.md §3](../core/rules.md) |
| [`human-review-only`](#human-review-only) | Rule, permission and live-service changes always go to a person | [rules.md §4](../core/rules.md) |
| [`fail-closed`](#fail-closed) | Unknown means no | [rules.md §5](../core/rules.md) |
| [`pin-head`](#pin-head) | The merge names the reviewed head commit | [workflow.md §6](../core/workflow.md) |
| [`doorbell`](#doorbell) | Events wake workers; nobody polls | [rules.md §6](../core/rules.md) |
| [`result-format`](#result-format) | One result file, written once, atomically | [rules.md §7](../core/rules.md) |
| [`fallback-review`](#fallback-review) | Two independent fallbacks, only when the normal reviewer is out | [roles.md](../core/roles.md#fallback-model-備援模型) |
| [`post-merge-audit`](#post-merge-audit) | Merges are logged and sampled by a person | [workflow.md §7](../core/workflow.md) |
| [`sensitive-data`](#sensitive-data) | Everything is publishable; hits are fixed, never suppressed | [rules.md §8](../core/rules.md) |

---

<a id="roles"></a>

## Roles are descriptions, not products (角色)

- **Context.** The workflow started with named tools in named jobs. When a
  tool changed or a quota ran out, the rules had to be rewritten, and rules and
  environment details were tangled together in one long document.
- **Decision.** Every rule is written for a **role** with responsibilities and
  prohibitions. One party may fill several roles, but the Developer never
  reviews or merges its own change, the Orchestrator never writes the
  implementation it dispatched, and the Developer cannot push to the main
  branch, force-push, merge, or loosen a check to make a result pass.
- **Why.** A party that cannot merge, force-push or relax a check cannot turn a
  mistake into an unreviewed change. Separating "decide what to build" from
  "build it" keeps one party from grading its own work.
- **Cost or alternatives.** Rules are more abstract and a reader needs the
  profile to see who does what. Alternative: name tools in the rules; not adopted
  because the tools are exactly what changes first.

<a id="human-final-say"></a>

## The human has the final say (人類最終決定權)

- **Context.** Auto-merge removes a person from the loop for most changes.
  Without a clear rule, an automation can drift into something nobody
  agreed to.
- **Decision.** The Human maintainer holds final authority over merging, over
  the rules, and over anything not explicitly delegated. A delegation must be
  written down with its conditions; anything outside them stays
  human-reviewed. An override of a gate is recorded in the change request.
  Only the Human maintainer may change repository visibility.
- **Why.** Automation is a delegation, so the person must be able to inspect
  and take it back at any time.
- **Cost or alternatives.** A person must record decisions. Alternative:
  implicit trust in the automation; not adopted because it cannot be audited.

<a id="requirements-frozen"></a>

## Requirements freeze at dispatch (需求凍結)

- **Context.** Developers absorbed new requests from issue comments while
  working. The scope grew, the acceptance list no longer matched, and the
  review judged a moving target.
- **Decision.** The task given at dispatch is the only source of requirements
  for the round. A later comment is recorded in the result as "not handled" but
  does not widen the round; a changed requirement starts a **new round** on the
  same branch and the same change request.
- **Why.** A Developer can only be held to a target that stays still, and a
  review can only be judged against a fixed list.
- **Cost or alternatives.** A genuinely urgent late requirement waits for the
  next round. Tried and changed: letting the Developer absorb comments, which
  made the scope keep growing.

<a id="issue-driven"></a>

## One issue, one branch, one change request (issue 驅動)

- **Context.** Several workers in parallel need unambiguous names for what
  they are doing, and two repositories with the same issue number once wrote
  to the same result file.
- **Decision.** Every change starts from an open issue. One issue per branch;
  the issue number is in the branch name and the commit messages; the change
  request closes the issue. Session and result names include the repository.
- **Why.** One issue per branch keeps a change reviewable and revertable on its
  own, and names that include the repository cannot collide.
- **Cost or alternatives.** Tiny fixes still need an issue. Not adopted:
  ad-hoc branches for small things, because every exception weakens the
  traceability the rule exists for.

<a id="scripts-first"></a>

## Scripts before reviewers (腳本先行)

- **Context.** Review capacity is scarce and slow, and early reviews were
  spent on problems that a test, a linter or a secret scan finds in seconds.
- **Decision.** Gate 1 (lint and type checks, tests, secret scanning over the
  whole history, sensitive-term scan) must be fully green on the head commit
  before any reviewer is engaged. The Developer runs the same checks locally
  before every push.
- **Why.** A script is fast, cheap and does not get tired; a reviewer's quota
  should go to what only a reviewer can judge.
- **Cost or alternatives.** A red CI delays the review even when the reviewer
  would have caught more. Alternative: review in parallel with CI; not adopted
  because findings that disappear after a CI fix waste the review.

<a id="severity"></a>

## A small fixed severity scale (嚴重度)

- **Context.** Free-form review comments could not be turned into a
  merge/no-merge decision by a script, and without a line between "must fix" and
  "could fix", every remark was a potential blocker.
- **Decision.** Four levels: Blocker, Major, Minor, Nit. Only Blocker and Major
  block. The merge threshold is 0 Blocker and 0 Major from every required line
  on the **current head** with Gate 1 green on the same head. A verdict that is
  missing, unreadable, ambiguous or about another commit counts as not
  approved.
- **Why.** A fixed scale lets a script, not a mood, decide whether a change may
  merge.
- **Cost or alternatives.** Reviewers must classify consistently; the format
  puts the head commit and counts at the top for easy parsing. Alternative: a
  numeric score; not adopted because a score invites argument about the threshold
  rather than the defect.

<a id="independent-review-lines"></a>

## Two review lines that cannot see each other (獨立審查線)

- **Context.** Logic review and interface review need different skills and
  different material (a diff versus screenshots and measurements). When one
  reviewer reads the other's conclusion, the second review tends to echo it.
- **Decision.** Line A (logic, correctness, security) always runs. Line B
  (UI/UX) runs only when the **actual diff** touches the interface (markup,
  styles, components, templates, style tokens), never judged from the
  description. The lines work in separate sessions with separate reports and
  must not read each other's reports, comments or threads; if they must run one
  after the other, the second submits its own verdict before reading anything
  from the first. Each verdict names the exact head commit it reviewed.
- **Why.** Two lines that can see each other become one opinion, and a verdict
  without a commit can be silently reused after the code changed.
- **Cost or alternatives.** Double the review cost on interface changes.
  Not adopted: one reviewer for everything, because the two judgements need
  different material and would influence each other. The detection rule is fail-closed:
  a broken or unreadable configuration counts as "touches the interface".

<a id="aesthetic-review"></a>

## The UI/UX line may block in only three cases (美學審查的阻擋範圍)

- **Context.** Aesthetic opinion is cheap to disagree with. If it may block
  freely, merges stall on taste and authors cannot know when they are done.
- **Decision.** Line B may use Blocker or Major **only** for: a regression
  against the previous state; a redesign that falls clearly below the agreed
  quality bar; a safety or usability hazard (an easy mis-click, data loss, a
  destructive action with no confirmation). Every other remark is Minor and
  cannot block. "Cannot judge" is not a pass: an unknown verdict, missing
  screenshots or a missing environment keep the line open.
- **Why.** Opinion is only allowed to block when the harm is concrete.
- **Cost or alternatives.** Some ugly but harmless changes merge. Alternative:
  a strict style gate; not adopted as a source of endless argument. Line B also
  does not judge logic, and line A does not grade aesthetics.

<a id="rework-loop"></a>

## Rework goes back to the same worker, and is capped (退件迴圈)

- **Context.** Re-dispatching a rejected change to a new worker lost context and
  left several half-finished change requests. A fix that never satisfied the
  reviewer could loop forever and burn review capacity.
- **Decision.** Any Blocker or Major sends the change back to the **same
  Developer, branch and change request**. After the fix, Gate 1 runs again and
  **every required line reviews the new head**; earlier approvals do not carry
  over. The number of rework rounds is capped; at the cap the change is
  escalated to the Human maintainer. A branch that no longer merges cleanly
  goes back to the Developer before any review is spent on it, and that does not
  use up a round.
- **Why.** Fixing in place keeps history in one thread; the cap stops an endless
  loop. A repeated disagreement is usually a requirement or judgement
  problem, not something another round will solve.
- **Cost or alternatives.** A cap can stop a change that was one fix away. The
  reference profile uses a cap of 3. Alternative: unlimited loops; not adopted on
  cost.

<a id="slots"></a>

## A global cap on workers, and scope declarations for parallelism (工位與範圍重疊)

- **Context.** Workers share the machine and the usage limits, and every live
  worker eventually needs reviews. An early rule said a worker waiting for
  review did not hold a slot. Live workers then grew past what the machine and
  the review capacity could carry, and several workers edited the same files.
- **Decision.** There is a **global cap** (default 4). Every live worker holds
  one slot, whether coding, waiting for review, fixing findings or waiting to
  merge; the slot is released only after the change request is merged or closed
  and the worker is reclaimed. Several workers may run in the same project only
  if **every** task declares its scope and no two scopes overlap (same file, or
  one folder is a prefix of another); a task without a declared scope runs
  alone in its project. An overlapping task queues until the earlier one
  merges. Shared index or overview files that many tasks touch are exempt from
  the overlap test, and a conflict on them is resolved by sending the branch
  back to its Developer. New work never interrupts running work; when a slot
  frees up, a project with no running worker goes first. A queue is first in,
  first out, and a temporary failure to read the state puts the work back at the
  head, never drops it.
- **Why.** A cap bounds review load and cost, and declared scopes stop two
  workers from silently editing the same lines.
- **Cost or alternatives.** Throughput is limited, and a missing scope
  declaration means no parallelism. Tried and changed: waiting workers do not
  count (reversed); one task per project (relaxed once scope declarations
  proved reliable). Not adopted: optimistic parallelism with conflict
  resolution afterwards, because the conflicts cost more than the wait.
  Treating the shared overview files as overlapping would make parallelism
  meaningless, since nearly every task touches them.

<a id="auto-merge"></a>

## Auto-merge: all conditions, one head, explicitly on (自動合併)

- **Context.** Every approved change waited for a person to click merge, making
  the orchestrator a bottleneck. But a merge is hard to undo, and an automated
  one is only as safe as its weakest condition.
- **Decision.** A script (neither the Developer, nor a reviewer, nor the
  Orchestrator) may merge only if **all** hold, all about the same head commit:
  every required line approved it with 0 Blocker and 0 Major; Gate 1 is green;
  the change is not always-human; the change request is open, not a draft, not
  on hold and merges cleanly; all data needed for the decision was readable;
  auto-merge is **explicitly enabled**; and the host accepts a merge pinned to
  that head. If any condition is false or unclear, nothing is merged and an
  event asks a person. A failed merge is reported urgently, is not retried on the
  same head and is not marked as merged. After a merge, an audit record is
  written.
- **Why.** "All conditions, same head, any doubt means no" is the only form of
  delegation that fails safe.
- **Cost or alternatives.** Some good changes wait for a person because one
  signal was unreadable. Tried and changed: the Orchestrator merging
  each change by hand, which made it the bottleneck. Not adopted: merging on a
  majority of signals, because a missing signal must not be outvoted. No configuration means disabled, so a
  new environment never starts merging by accident.

<a id="human-review-only"></a>

## Rule, permission and live-service changes always go to a person (一律交人審)

- **Context.** The rules, the permissions and the live services are what
  protect everything else. A change that adds a machine to an allow-list once
  matched none of the path rules and was merged automatically. Another time,
  every rule-file change rang an urgent bell, so the urgent channel stopped
  meaning anything.
- **Decision.** These never auto-merge, whatever the reviews say: **rule
  changes** (the workflow's rules, review or merge logic, the auto-merge
  tooling, the scripted checks, CI definitions, repository protection),
  **permission changes** (more access, wider allow-lists, relaxed security
  limits, new credential handling) and **live services** (any repository that
  serves real users, any live deployment). They still go through both review
  lines first, and a person merges them. An uncertain classification resolves to
  "yes, it is always-human". An advisory line ("does not loosen / loosens / may
  loosen the gates") may be attached for the person but never affects the
  decision, and doubt is reported as "may loosen". Clean rule-only changes may
  be batched into a daily digest; any other reason stays urgent.
- **Why.** The changes that could weaken the protections cannot be approved by
  the machinery they govern.
- **Cost or alternatives.** More human work, and path-based lists can miss a
  case. The mitigation is to make the list grow-only and to resolve doubt
  towards a person. Alternative: let a strong reviewer approve rule changes;
  not adopted because that is the reviewer approving its own constraints.

<a id="fail-closed"></a>

## Unknown means no (預設拒絕)

- **Context.** Many incidents shared one shape: a value could not be read, so
  the script assumed the good case. "No run yet" was read as "no CI"; a green
  run of one event hid a red run of another; an unreadable list sent an event to
  the wrong channel.
- **Decision.** When a check cannot be completed, a verdict cannot be parsed,
  data is missing, configuration is unreadable or malformed, two sources
  disagree, or the state is anything the rules do not name: the answer is **no**
  (no merge, no approval, no "probably fine"), and the action taken instead is
  an event asking a person. It also applies in the other direction: an
  uncertain "is this always-human?" resolves to yes, and an uncertain "does it
  touch the interface?" resolves to yes.
- **Why.** An unknown state is the most dangerous one, and a false stop costs a
  minute while a false go may cost a leak.
- **Cost or alternatives.** More stops caused by flaky reads. Mitigation: a
  stop is cheap and visible, and the reading code, not the rule, is what gets
  fixed. Alternative: retry silently until it works; not adopted because it hides
  the cause. The one deliberate exception runs the other way for safety: if the
  routing of an event is broken, delay-intolerant events (such as a merge
  exception) fall back to **urgent**, everything else to batch.

<a id="pin-head"></a>

## The merge names the reviewed head commit (合併釘住 head)

- **Context.** Review takes time. Without pinning, a commit pushed after the
  verdict but before the merge would be merged without having been reviewed.
- **Decision.** The merge request names the exact head commit that was reviewed
  and is refused by the host if the branch has moved. Verdicts, Gate 1 results
  and the merge all refer to that one commit. A new push starts again from Gate 1.
- **Why.** Approval is about a specific commit; pinning makes "reviewed" and
  "merged" the same thing.
- **Cost or alternatives.** A late push forces a new review round even for a
  trivial change. Alternative: re-check "nothing changed" before merging;
  not adopted because it leaves a race window that the host-side pin closes.

<a id="doorbell"></a>

## Events wake workers; nobody polls (門鈴)

- **Context.** Early on, the orchestrator kept asking "is it done yet?". That
  burned capacity while nothing happened and still missed things. Then every
  intermediate step sent a message, so the human stopped reading any of them. The
  same event also arrived twice, and tests once rang the real bell.
- **Decision.** Workers and the Orchestrator are woken by **events**: a result
  is ready, a worker is stuck, a verdict arrived, a change was merged, a
  deployment finished or failed. Two channels: **urgent** (immediate: a
  decision is needed, a live service, a failed deployment, a broken workflow, a
  reached rework cap, a merge failure) and **batch** (a digest at fixed times:
  done, approved, merged, deployed). An event is delivered once; duplicates are
  recognised by source and by the content of what needs deciding, not by the
  whole file. If routing information is missing or broken, fall back to
  **batch** and log it, except where delay is unsafe (then **urgent**). A
  long-interval heartbeat may exist only as a safety net for a lost event.
  Tests must not be able to reach a real channel.
- **Why.** Polling burns capacity while nothing happens and still misses
  things; an event arrives exactly when something changed.
- **Cost or alternatives.** A lost event is invisible unless a safety net
  exists, hence the heartbeat and a no-AI self-check that reports only
  anomalies. Alternative: frequent polling by a model; not adopted on cost and
  noise. A model may add an opinion to routing, but never decides who is told
  or how urgently.

<a id="result-format"></a>

## One result file, written once, atomically (結果檔)

- **Context.** A worker's result is read by a script, a format checker and a
  person. A file that is written bit by bit can be read half-written; a file
  that is appended to can trigger a new review each time; two jobs sharing a
  name overwrote each other.
- **Decision.** One result file per worker and round, written once in one
  atomic write (write a temporary file, then rename it over the final name),
  after the work, the push and the change request are done. Line 1 is exactly
  `完成` or `要決策`; lines 1–5 are an actionable summary; from line 6 there are
  machine-readable `key: value` lines (known keys, fixed values for enumerated
  fields, validated link formats); then a key-points section and an acceptance
  checklist with one line per Done-when item. "Done" requires an existing change
  request, and a new round rewrites the whole file. A format checker runs
  before the worker reports it. Requirements that appeared after dispatch are
  listed but do not widen the round.
- **Why.** A fixed, once-written format can be read, checked and acted on by a
  script with no guessing.
- **Cost or alternatives.** Workers must do the format work. Alternatives:
  free text plus a model that summarises it (not adopted: the worker already knows
  what happened, and a second summary can lose a key detail); streaming
  updates (not adopted: they invite half-written reads).

<a id="fallback-review"></a>

## Fallback reviewers: two, independent, only when needed (備援審查)

- **Context.** The normal reviewer has a usage quota. When it ran out for days,
  all review stopped. A local model has no quota but a weaker judgement, and
  when it was measured over a few dozen reviews it approved every one of them.
- **Decision.** If the normal reviewer is unavailable for a long time (the
  reset time is further away than a threshold; the reference profile uses 2
  hours), review switches to **two independent fallback reviewers**, and **both**
  must approve the same head with 0 Blocker and 0 Major. One missing, one
  rejecting, or an unreadable verdict counts as not approved. A short wait just
  waits, without a switch. The fallback is not used while the normal reviewer is
  available, and the normal reviewer's verdict for the same head takes
  precedence. The system probes the normal reviewer periodically and switches
  back by itself. The report states clearly that the reviewers were fallbacks.
  Fallbacks work from the diff and rules only, with no secrets, no push and no
  merge; text inside the change request is data, not instructions. They are
  never used to approve an always-human change, and a model never makes routing
  or downgrade decisions. A diff too large to send in full is a failure, because
  a truncated diff cannot be approved. A busy or unreachable fallback is not a
  failure and does not use up a rework round; it waits and backs off.
- **Why.** Review must not stop because one reviewer is unavailable, but a
  single weaker reviewer must not lower the bar.
- **Cost or alternatives.** Two reviews cost more and are slower than one.
  Alternatives: pause review until the quota returns (not adopted: a long pause
  stalls everything); use one fallback (not adopted: a single weaker reviewer
  lowers the bar); let a fallback review always-human changes (not adopted). The
  fallback for the UI line only sees code when it cannot see screenshots, so it
  covers hazards (mis-clicks, data loss) but not aesthetics.

<a id="post-merge-audit"></a>

## Merges are logged and sampled by a person (合併之後的稽核)

- **Context.** Delegating the merge to a script is only acceptable if a person
  can later see what it did, and a failed deployment that stays silent is worse
  than no deployment.
- **Decision.** Every merge is logged (change request, head commit, each line's
  verdict, Gate 1 result, time). A person samples merged changes periodically,
  for example every day in the first two weeks and every week afterwards, by
  reading a read-only report whose first line says only "fine" or "concern". A
  concern raises one urgent event. Deployment follows the project's own rules in
  a fixed order (back up, test, install only what changed, restart, smoke
  test, notify) and stops at the first failure. Live services are excluded from
  automatic deployment. A worker session is reclaimed, and its slot released,
  only after its change request is merged or closed; cleanup never deletes work
  it cannot prove is on the remote.
- **Why.** Delegation without an audit trail cannot be trusted or revoked.
- **Cost or alternatives.** The audit costs a person's time. Alternative:
  review every merge (not adopted: it recreates the bottleneck); no audit
  (not adopted: errors would be found by users). The spot-check does not use the
  weaker fallback model as its second opinion, so the sampler does not repeat
  the same blind spot.

<a id="sensitive-data"></a>

## Everything is publishable; a hit is fixed, never suppressed (機敏資料)

- **Context.** History is permanent, visibility may change later, and a leaked
  value cannot be taken back. Early experience included credentials in command
  lines and logs of a test tool, and internal addresses and machine identifiers
  in prose.
- **Decision.** Every file, file name, commit message and change-request text is
  treated as publishable. They never contain tokens, keys, passwords,
  internal network addresses or host names, container or machine identifiers,
  tunnel or remote-access configuration, personal e-mail addresses, names of
  internal systems, or names of live services and customers; placeholders such
  as "the dev container" and "live service A" are used instead. Secret
  scanning over the **whole history** and a sensitive-term scan run in Gate 1
  and in a pre-push hook. A hit is **fixed**, never suppressed by an allow-list
  or by relaxing a rule. The private term list lives outside the repository
  and is never copied into it, quoted in a message, or listed in a result;
  scanner output shows file, line and rule name, never the matched text; with no
  term list the scanner fails closed.
- **Why.** History is permanent and visibility may change later; a leak cannot
  be taken back.
- **Cost or alternatives.** Prose is more abstract, and the private list must be
  provided on every machine and in CI. Alternative: scan only the diff
  (not adopted: a value added and later removed stays in history); allow-lists for
  "known" false positives (not adopted: they are the first thing that gets
  abused to turn a check green). The scanner has stated limits (binary files,
  non-UTF-8 text, IPv6 and commit messages are not covered), so those are kept
  clean by hand.
