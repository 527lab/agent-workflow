# scripts

Repository tooling. Everything here is zero-dependency (Node.js >= 20, bash).

## scan-sensitive

Scans every **tracked** file (contents and file names) and exits non-zero on a hit.

```
node scripts/scan-sensitive [--denylist <file>] [--root <dir>]
```

Built-in rules (public, safe to read):

| rule | what it flags |
| --- | --- |
| `private-ipv4` | private and shared-address IPv4: 10/8, 172.16/12, 192.168/16, 100.64/10 |
| `email` | email addresses, except `example.com`, `example.org`, `example.invalid` and local parts ending in `noreply` |
| `container-id` | container or VM numbering: `CT`, `VM`, `LXC` or `VMID` followed by 3 to 4 digits |
| `vpn-tunnel` | VPN and tunnel service names and domains |
| `token-like` | private key headers, common cloud and code-host token formats, `key = long-value` assignments |
| `denylist` | any term from the private denylist (case-insensitive substring) |

Private denylist: one term per line, `#` starts a comment. Read from the
`SENSITIVE_DENYLIST` environment variable and/or `--denylist <file>` (merged).
The terms are never stored in this repository. If no term is available the
scanner **fails closed** (exit 2) instead of reporting a pass.

Output contains only file name, line number and rule name, never the matched
text. A file whose own name matches a rule is shown as `<tracked file #N>`
(N is its position in `git ls-files`).

Exit codes: `0` clean, `1` hits, `2` usage error, read error or fail closed.

Not covered: commit messages, branch names, PR and issue text. Keep those generic by hand.

## pre-push

Runs `gitleaks git --redact .` (full history) and `scan-sensitive`.
Requires `gitleaks` in `PATH` and a private denylist.

Install (works in worktrees too):

```
ln -sf "$(git rev-parse --show-toplevel)/scripts/pre-push" "$(git rev-parse --git-path hooks)/pre-push"
```

Denylist source, first match wins: `SENSITIVE_DENYLIST` (env, one term per line),
then the file named by `SENSITIVE_DENYLIST_FILE`, then
`~/.config/agent-workflow/denylist.txt`.

## CI

`.github/workflows/ci.yml` runs `npm test`, gitleaks over the full history and
`scan-sensitive`. The denylist comes from the repo secret `SENSITIVE_DENYLIST`;
if it is missing or empty the job fails. Because a pull request runs its own
copy of the workflow and scanner, changes to `.github/**` and `scripts/**`
need a human review before merge.

While the repository is private the jobs run on a self-hosted runner (`[self-hosted, Linux]`); change `runs-on` back to `ubuntu-latest` before the repository goes public (a self-hosted runner must not serve a public repository).
