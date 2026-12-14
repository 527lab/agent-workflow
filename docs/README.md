# docs

Long-form documentation: why the workflow looks the way it does. The rules
themselves are in [`core/`](../core/README.md); these pages explain their
history, reasoning and sources.

| File | Read it for |
| --- | --- |
| [evolution.md](evolution.md) | A timeline: the phases the workflow went through, what went wrong in each, and what changed |
| [decisions.md](decisions.md) | One record per rule (context, decision, why, cost or alternatives), each with a stable anchor that `core/` links to |
| [references.md](references.md) | The external projects and tools the workflow builds on, with a link and what was taken from each |

Suggested order: `core/` first (what must hold), then `decisions.md` for any
rule you want to challenge, `evolution.md` for the story, `references.md` for
the tools behind it.

Anchors in `decisions.md` are part of the interface: `core/` and the profiles
link to them, so an anchor is not renamed without updating those links. A new
rule gets a new anchor.
