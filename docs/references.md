# References (參考來源)

External projects and tools that this workflow actually builds on, with what
was taken and where it is used. Only items with a traceable use in the
original working record or in this repository are listed; the rules in
`core/` are written with roles, and the tools below are what the example
[profile](../profiles/david/README.md) and the repository's own tooling use to
fill them.

## Security and quality checks (Gate 1)

| Project | Link | What was taken | Where it is used |
| --- | --- | --- | --- |
| gitleaks | <https://github.com/gitleaks/gitleaks> | Secret scanning over the whole git history; the full-history scan is the check that finds a value that was added and later removed. | This repository: `scripts/pre-push` and the `gitleaks` job in CI, pinned to a release with a verified checksum. Decision: [sensitive-data](decisions.md#sensitive-data). |
| Semgrep Community Edition | <https://github.com/semgrep/semgrep> | Rule-based static analysis; any finding fails the check. | The original workflow's reusable security gate. Not part of this repository's CI yet. Decision: [scripts-first](decisions.md#scripts-first). |
| actionlint | <https://github.com/rhysd/actionlint> | Linting of CI workflow files. | The original workflow's security gate, together with a check that every `uses:` is pinned to a commit. Not part of this repository's CI yet. |
| zizmor | <https://github.com/zizmorcore/zizmor> | Security audit of CI workflows (for example template injection), run offline. | The original workflow's security gate. Not part of this repository's CI yet. |
| Node.js built-in test runner | <https://nodejs.org/api/test.html> | `node --test`: tests with zero runtime dependencies. | This repository: `npm test`, including the tests of `scripts/scan-sensitive`. |

## Merge and review tooling

| Project | Link | What was taken | Where it is used |
| --- | --- | --- | --- |
| GitHub CLI (`gh pr merge`) | <https://cli.github.com/manual/gh_pr_merge> | The `--match-head-commit` option: the host refuses the merge if the branch head is not the stated commit. | The merge command that makes "reviewed" and "merged" the same commit. Decision: [pin-head](decisions.md#pin-head), [auto-merge](decisions.md#auto-merge). |
| Claude Code | <https://github.com/anthropics/claude-code> | A coding agent that runs in a terminal, including a non-interactive mode (`-p`) that can be started with no tools and no saved session. | Fills the Developer role in the example profile (one session per issue); the tool-less, fresh-session mode is used for the one-line "does it loosen the gates?" advisory and for one of the two fallback reviewers. Decisions: [roles](decisions.md#roles), [fallback-review](decisions.md#fallback-review), [human-review-only](decisions.md#human-review-only). |
| Claude Code issue: auto-continue after a usage limit does not fire in a detached terminal | <https://github.com/anthropics/claude-code/issues/91535> | The observation that the vendor's own "continue after the limit resets" behaviour does not happen when no client is attached. | The reason the workflow does not rely on it and instead detects the wait, protects the session and resumes after the reset. Decision: [slots](decisions.md#slots) (a waiting worker keeps its slot). |
| Antigravity CLI (`agy`) | <https://antigravity.google/docs/cli/reference> | A headless mode (`-p`) with a different model family from the Developer; extra directories can be granted to it for a linked git worktree. | Fills the Reviewer and UI/UX Reviewer roles in the example profile. Decisions: [independent-review-lines](decisions.md#independent-review-lines), [severity](decisions.md#severity). |

## Session and usage tooling (example profile only)

| Project | Link | What was taken | Where it is used |
| --- | --- | --- | --- |
| herdr | <https://github.com/ogulcancelik/herdr> | A terminal multiplexer that knows whether an agent in a pane is working, idle or blocked, with a socket API. | The terminal layer of the example profile: starting a worker per issue, reading its state to count slots and to detect "blocked on a dialog", sending a rejection back to the original session. Decisions: [slots](decisions.md#slots), [rework-loop](decisions.md#rework-loop). |
| token-monitor | <https://github.com/Javis603/token-monitor> | A collector and hub for token usage across coding agents, read through its read-only HTTP API. | The usage section of the status page in the original workflow, so that the dashboard needs no collector of its own. Not part of `core/`. |

## Notes

- Links were checked on 2026-12-14 (see the pull request that added this file
  for the method and the result).
- A link here means "this project or tool is used or was borrowed from", not an
  endorsement, and not a statement about its licence. Check each project's own
  licence before reusing its code.
- When a source cannot be traced to a public link, it is left out rather than
  guessed at.
