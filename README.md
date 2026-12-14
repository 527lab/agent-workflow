# agent-workflow

## CI / Contributing

Every pull request runs `npm test`, gitleaks over the full history and `scripts/scan-sensitive` (see `scripts/README.md`).

- While the repository is private, CI runs on a self-hosted runner (`runs-on: [self-hosted, Linux]`), because GitHub-hosted runners cost money for private repositories.
- **Before the repository is made public, change every `runs-on` in `.github/workflows/ci.yml` back to `ubuntu-latest`.** Public repositories get GitHub-hosted runners for free, and a self-hosted runner must not be used for a public repository: anyone could open a pull request and run code on that machine.
