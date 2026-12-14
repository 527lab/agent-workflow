# How the workflow evolved (演進歷程)

This is a timeline of how the rules in [`core/`](../core/README.md) came to be.
It was distilled from the working record of the workflow this repository was
extracted from. Events are told in general terms: no private repository
links, issue numbers, host names or service names. Each phase lists **what
hurt** (遇到的問題) and **what changed** (改了什麼). The reasoning behind each
rule is in [`decisions.md`](decisions.md); here you only see the order in which
the problems appeared.

The record spans roughly three and a half weeks (late November to mid
December 2026). Almost every rule below was added because something went wrong
once, not because it was planned up front.

| Phase | Period | Theme | Decisions it produced |
| --- | --- | --- | --- |
| [0](#phase-0--ground-rules-and-a-first-security-gate) | week 1 | Ground rules and a first security gate | [issue-driven](decisions.md#issue-driven), [scripts-first](decisions.md#scripts-first), [pin-head](decisions.md#pin-head), [sensitive-data](decisions.md#sensitive-data) |
| [1](#phase-1--automatic-review-and-a-frozen-scope) | week 2 | Automatic review, frozen requirements, event notification | [requirements-frozen](decisions.md#requirements-frozen), [doorbell](decisions.md#doorbell), [rework-loop](decisions.md#rework-loop) |
| [2](#phase-2--unattended-workers-need-guard-rails) | week 2 | Unattended workers need guard rails | [result-format](decisions.md#result-format), [post-merge-audit](decisions.md#post-merge-audit) |
| [3](#phase-3--queues-slots-and-a-fail-closed-ci-check) | week 3 | Queues, slots, a fail-closed CI check | [slots](decisions.md#slots), [fail-closed](decisions.md#fail-closed) |
| [4](#phase-4--independent-lines-auto-merge-and-the-fallback) | week 3 | Independent lines, auto-merge, fallback review | [independent-review-lines](decisions.md#independent-review-lines), [aesthetic-review](decisions.md#aesthetic-review), [auto-merge](decisions.md#auto-merge), [human-review-only](decisions.md#human-review-only), [fallback-review](decisions.md#fallback-review) |
| [5](#phase-5--tightening-after-real-incidents) | week 4 | Tightening after real incidents | refinements to the above |
| [6](#phase-6--extraction-into-this-repository) | week 4 | Extraction into a tool-neutral repository | [roles](decisions.md#roles), [human-final-say](decisions.md#human-final-say) |

## Phase 0 — ground rules and a first security gate

**Starting point.** A small team (one human, a few AI agents) wanted AI
agents to write code without the human reading every line. The first step was
not automation but a rulebook: every change starts from an issue, goes through
a branch and a reviewed change request, and nobody pushes to the main branch,
force-pushes or merges their own work.

**What hurt.**

- A reviewer's "looks good" did not say *which* version it had looked at. A
  later push could ride in under an old approval.
- Review capacity (quota) is limited and slow; early on it was spent on
  problems a linter or a test would have found in seconds.
- A tool that logs in to a test site for UI measurements leaked its test
  credentials into command lines, logs and error messages. It was fixed twice:
  once for the obvious paths and again for URL-encoded and query-string forms.
- Secret scanning ran only on the latest files, so a secret that was added and
  later deleted stayed in history.

**What changed.**

- Reviews must name the exact head commit, and the merge command must pin that
  commit (→ [pin-head](decisions.md#pin-head)).
- "Scripts first": tests and security scans must be green before any reviewer
  is engaged (→ [scripts-first](decisions.md#scripts-first)).
- A reusable security gate was added: secret scanning over the full history,
  static analysis, dependency audit, a check that every CI action is pinned to
  a commit, and workflow linting.
- Credentials are masked in every output path of a tool that handles them, and
  every tracked file is treated as publishable
  (→ [sensitive-data](decisions.md#sensitive-data)).
- A small experiment checked how the reviewer's command-line tool loads its
  skills in headless and interactive mode, before anything depended on it.

## Phase 1 — automatic review and a frozen scope

**What hurt.**

- The orchestrator had to start every review and every re-review by hand, and
  re-review after a fix was forgotten or late.
- Notifications fired for every intermediate step, so the human stopped
  reading them; the same event could also arrive twice.
- Developers kept absorbing new requests from issue comments mid-task, so the
  target moved and the acceptance list no longer matched what was built.
- A usage-limit message was sometimes misread, and a worker waiting for its
  quota could look finished.

**What changed.**

- Opening a change request automatically queues the first review; every new
  head gets an automatic re-review; the verdict is posted back to the change
  request, not only kept locally (→ [rework-loop](decisions.md#rework-loop)).
- A rejected change goes back to the **same worker, branch and change
  request**; no new dispatch.
- Notification was narrowed to "done" and "stuck", and de-duplicated by name
  and content (→ [doorbell](decisions.md#doorbell)).
- The task given to the worker became the only source of requirements for the
  round, with a per-repository acceptance checklist the worker reports against
  (→ [requirements-frozen](decisions.md#requirements-frozen)).
- Quota messages are parsed into a real reset time, and retry back-off is
  capped.

## Phase 2 — unattended workers need guard rails

**What hurt.**

- Workers run without anyone watching, so every permission prompt, "trust this
  folder" dialog or banner became a place where work silently stopped, and
  sometimes swallowed the first instruction.
- Two repositories with the same issue number wrote to the same result file
  and a dispatch could close the other repository's session.
- A worker that had committed but not opened a change request could be reaped,
  losing the work.
- Nobody could see, without opening each terminal, who was working, waiting or
  blocked.

**What changed.**

- Exact result and task file paths are pre-approved; known banners and trust
  dialogs are handled, unknown ones are reported once.
- Session and result names are qualified by repository
  (→ [result-format](decisions.md#result-format)); the result file is written
  once, completely.
- Cleanup of a finished session **never deletes** work it cannot prove is on
  the remote: it pushes and opens the change request instead, and keeps the
  session if that fails.
- A queue state file, a phone-readable status page, and a no-AI self-check
  that stays silent while healthy and rings only on anomalies (stuck, queue
  jumped, no change request opened, idle slot).
- Post-merge deployment became a fixed sequence (back up, test, install,
  smoke test, notify) that stops at the first failure
  (→ [post-merge-audit](decisions.md#post-merge-audit)).

## Phase 3 — queues, slots and a fail-closed CI check

**What hurt.**

- The first rule said a worker waiting for review did not hold a slot. That
  let the number of live workers exceed what the machine and the usage limits
  could carry, and review load piled up.
- A reviewer process started from a short-lived service was killed when that
  service finished, leaving an "interrupted" report and no verdict.
- Review quota ran out; retrying on a fixed timer wasted attempts and
  produced noise.
- A "green" CI could be read from the wrong run: a green push run hid a red
  pull-request run, and "no run yet" was read as "no CI".
- A change request with a merge conflict does not even start CI, so waiting for
  CI or spending a review on it was pointless.

**What changed.**

- **Every live worker holds a slot until its change request is merged or
  closed and the worker is reclaimed**; the global cap is a hard limit. The
  earlier "waiting does not count" rule was reversed
  (→ [slots](decisions.md#slots)).
- Work is dispatched in order of **declared scope**: overlapping tasks queue,
  non-overlapping ones run in parallel, a task without a declared scope runs
  alone. Same-repository parallelism started at one task per project and was
  widened only once scope declarations were reliable.
- A persistent review queue with its own concurrency cap, one review per
  (change request, head); quota exhaustion pauses the queue until the reported
  reset time instead of retrying on a timer.
- The CI check reads every workflow's latest run for the exact head plus the
  combined status, and **anything unreadable, missing or pending counts as not
  green** (→ [fail-closed](decisions.md#fail-closed)). A red CI is handed back to
  the worker with an explicit "do not silence the check" instruction.
- Merge conflicts are detected before a review is started and while waiting
  for CI, and sent back to the worker without using up a rework round.
- Workers open their own change requests; manual hold and unhold were added to
  release a slot while waiting for a human decision.

## Phase 4 — independent lines, auto-merge and the fallback

**What hurt.**

- The orchestrator became the bottleneck: every approved change waited for
  someone to click merge.
- Interface changes need a look at screenshots and measurements, not a diff,
  and deciding by hand whether a change touched the interface was easy to
  forget; yet a taste-based reviewer blocking merges on opinion was not
  acceptable either.
- When the normal reviewer's quota stayed exhausted for days, all review
  stopped.
- Urgent and routine events arrived in the same stream.

**What changed.**

- A second review line for interface changes, run in its own session with its
  own report and screenshots, **blind to the first line's conclusion**; it may
  block only for regressions, clearly sub-par redesigns and safety hazards
  (→ [independent-review-lines](decisions.md#independent-review-lines),
  [aesthetic-review](decisions.md#aesthetic-review)). Whether it runs is
  decided from the real diff, and a broken detection configuration counts as
  "yes, it touches the interface".
- A script (not an AI, not the developer, not a reviewer) merges when **all**
  conditions hold on the same head, with a fixed exception list that is always
  sent to a human, and a spot-check of merged changes afterwards
  (→ [auto-merge](decisions.md#auto-merge),
  [human-review-only](decisions.md#human-review-only),
  [post-merge-audit](decisions.md#post-merge-audit)).
- When quota is out for longer than a threshold, review switches to **two
  independent fallback reviewers that both must approve**; it switches back
  automatically (→ [fallback-review](decisions.md#fallback-review)).
- The doorbell split into an **urgent** and a **batch** channel with an
  adjustable routing list (→ [doorbell](decisions.md#doorbell)).
- An intake step turns a request into an issue and a task, and refuses to
  guess when unsure.

## Phase 5 — tightening after real incidents

**What hurt, and what changed.**

- *A permission change merged automatically.* A change that added a machine to
  an allow-list matched none of the path rules and was auto-merged. The path
  list was made grow-only, and the list was extended to cover privileged
  paths of the infrastructure repository. Lesson: the exception list has to be
  defined by what a change *does*, with doubt resolving to "human"
  (→ [human-review-only](decisions.md#human-review-only)).
- *Every rule-file change rang an urgent bell*, which made urgent meaningless.
  Clean rule-only changes (clean reviews, green CI, same head, verified by
  code) now go to one daily digest; anything else stays urgent. A one-line
  advisory from a tool-less model ("loosens / does not loosen / may loosen")
  helps the person decide but never affects the decision.
- *The batch channel itself failed unnoticed.* A rejected batch delivery now
  raises an urgent alert, and events that were meant to be downgraded to batch
  go urgent when routing breaks.
- *Local-model reviews were approving everything.* Measured over a few dozen
  reviews, the local fallback model approved all of them, so it was kept only
  as one of two required fallback reviewers and never used for routing,
  downgrading or spot-checks.
- *Fallback requests failed on a busy or unreachable gateway.* Busy or
  upstream-down is no longer counted as a failure or a rework round: wait,
  back off, probe before sending the full request. A diff too large to send
  whole fails, because a truncated diff cannot be approved.
- *Tests rang the real doorbell.* Tests are now isolated from every real
  channel, and the merge script no longer finds its notifier through the
  search path.
- *Scan scope drift.* In the old pipeline, secret scanning of a change request
  was narrowed to the changed range for speed, and the full-history job later
  needed a fix for stale references left on the runner. This repository scans
  the whole history on every run (→ [sensitive-data](decisions.md#sensitive-data)).
- *CI that failed for environmental reasons.* A CI run that failed because the
  runner lacked a package, and turned green on re-run of the same head, may
  continue without a new commit; the gates themselves did not change.

## Phase 6 — extraction into this repository

**What hurt.** The working record had grown into a very long document that
mixed rules (what must hold) with one environment's specifics (which tool,
which machine, which numbers). It was unreadable to outsiders and unsafe to
publish: it contained internal addresses, machine identifiers and the names of
live services.

**What changed.**

- A two-layer structure: [`core/`](../core/README.md) states rules in terms of
  **roles**; [`profiles/`](../profiles/david/README.md) say who fills each role
  and tune numbers, and may tighten but never loosen core
  (→ [roles](decisions.md#roles),
  [human-final-say](decisions.md#human-final-say)).
- The repository was written from scratch rather than copied, so no history
  carried over.
- Sensitive-data checks were built before any prose: a scanner with built-in
  rules and a **private term list that never enters the repository**, gitleaks
  over the full history, a pre-push hook and the same checks in CI
  (→ [sensitive-data](decisions.md#sensitive-data)).
- Every rule got a one-line *why* and a stable anchor in
  [`decisions.md`](decisions.md), which is the document you are meant to read
  next.
