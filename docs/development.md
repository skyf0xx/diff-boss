# Development

To build and install from source:

```sh
pnpm install
pnpm package
code --install-extension diff-boss.vsix --force
cp agent-skill/SKILL.md ~/.claude/skills/diff-boss/SKILL.md
```

Then run **Developer: Reload Window** in VS Code.

```sh
pnpm build             # bundle the host (dist/extension.js) and the webview (dist/webview/)
pnpm test              # unit tests (vitest)
pnpm test:integration  # tests inside a real VS Code instance
pnpm package           # build and write diff-boss.vsix
node scripts/check-vsix.mjs   # check the .vsix contents
```

## Release

Set the version in `package.json`, give it a heading in `CHANGELOG.md`, and merge to `main`. Then push a matching tag:

```sh
git tag v0.3.1 && git push origin v0.3.1
```

[The publish workflow](../.github/workflows/publish.yml) tests, packages and publishes to the Marketplace through Trusted Publishing, so the repository holds no token.
