# scripts

Repository tooling. Everything here is zero-dependency (Node.js >= 20, bash).

## scan-sensitive

Scans tracked files (contents and file names) and exits non-zero on a hit.
It reads file versions from the git object database, never from the working
tree, so unstaged edits or deletions cannot hide a hit.

```
node scripts/scan-sensitive [--denylist <file>] [--root <dir>] [source option]
```

Source options:

| option | what is scanned |
| --- | --- |
| (none) | every file in the index (what the next commit would record), including symlink targets |
| `--history` | every file version added by any commit reachable from `HEAD`, so a value that was added and later removed is still found |
| `--objects <rev>` | every file version added by commits reachable from `<rev>` (works for a ref that is not checked out) |
| `--exclude <rev>`, `--exclude-remote <name>` | with `--objects`: skip commits already reachable from `<rev>` or from the tracking refs of remote `<name>` |

Built-in rules (public, safe to read):

| rule | what it flags |
| --- | --- |
| `private-ipv4` | private and shared-address IPv4: 10/8, 172.16/12, 192.168/16, 100.64/10 |
| `email` | email addresses, except `example.com`, `example.org`, `example.invalid` and the exact local parts `noreply` and `no-reply` |
| `container-id` | container or VM numbering: `CT`, `VM`, `LXC` or `VMID` followed by 3 to 4 digits (optionally after `:` or `=`) |
| `vpn-tunnel` | VPN and tunnel service names and domains |
| `token-like` | private key headers, common cloud and code-host token formats, `key = long-value` assignments |
| `denylist` | any term from the private denylist (case-insensitive substring) |

Private denylist: one term per line, `#` starts a comment. Read from the
`SENSITIVE_DENYLIST` environment variable and/or `--denylist <file>` (merged).
The terms are never stored in this repository. If no term is available the
scanner **fails closed** (exit 2) instead of reporting a pass.

Output contains only file name, line number and rule name, never the matched
text. A file whose own name matches a rule is shown as `<tracked file #N>`
(N is its position in the scanned list).

Exit codes: `0` clean, `1` hits, `2` usage error, unknown revision, a file
version too large to scan (over 256 MiB), or fail closed.

Not covered: commit messages, branch names, PR and issue text (keep those
generic by hand); binary files (a NUL byte in the first 8000 bytes) and
non-UTF-8 text such as UTF-16; IPv6 addresses.

## pre-push

Runs `gitleaks git --redact .` (full history) and `scan-sensitive --objects <pushed commit>`
for every ref being pushed, excluding commits the remote already has. It scans
the commits that are pushed, not the checked-out working tree. Requires
`gitleaks` in `PATH` and a private denylist; otherwise the push is blocked.

Install once per clone (all worktrees share it; each worktree uses its own
checked-out copy of `scripts/pre-push`, so removing a worktree never leaves a
dangling hook):

```
git config core.hooksPath scripts
```

Git only runs hooks it finds in that directory, and `pre-push` is the only
hook file there. A branch that does not contain `scripts/pre-push` runs no
hook, so check `git config core.hooksPath` after switching to an old branch.

Denylist source, first match wins: `SENSITIVE_DENYLIST` (env, one term per line),
then the file named by `SENSITIVE_DENYLIST_FILE`, then
`~/.config/agent-workflow/denylist.txt`.

## CI

`.github/workflows/ci.yml` runs `npm test`, gitleaks over the full history and
`scan-sensitive` (index and `--history`). The denylist comes from the repo secret `SENSITIVE_DENYLIST`;
if it is missing or empty the job fails. Because a pull request runs its own
copy of the workflow and scanner, changes to `.github/**` and `scripts/**`
need a human review before merge.

While the repository is private the jobs run on a self-hosted runner (`[self-hosted, Linux]`); change `runs-on` back to `ubuntu-latest` before the repository goes public (a self-hosted runner must not serve a public repository).
