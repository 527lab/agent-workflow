# core

Shared, profile-independent workflow rules. Everything here is written in
terms of **roles** (調度者、開發者、審查者…); no model, tool or vendor is named.
Anything specific to one person, team or toolset belongs in `profiles/`, never
here.

| File | Read it for |
| --- | --- |
| [roles.md](roles.md) | Who does what, and what each role must not do |
| [workflow.md](workflow.md) | The path of one change, from issue to merge |
| [rules.md](rules.md) | Severity scale, slots, auto-merge conditions, always-human changes, fail-closed, event notification, result format, sensitive data |

Suggested order: `roles.md` → `workflow.md` → `rules.md`. Every rule ends in a
one-line *Why* and links to its long-form reasoning in
[`docs/decisions.md`](../docs/decisions.md) (written by a separate issue; the
anchors used in the links are reserved there).
