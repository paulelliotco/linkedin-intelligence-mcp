# Contributing

Thanks for improving LinkedIn Intelligence MCP.

## Local Workflow

1. Install dependencies with `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars` and add your `EXA_API_KEY`.
3. Run `npm run typecheck`.
4. Run `npm test`.
5. Start local development with `npm run dev`.
6. Optionally smoke test with `npm run smoke -- --base-url http://127.0.0.1:8787`.

## Scope

- Keep pull requests focused.
- Do not mix unrelated refactors with behavior changes.
- Keep tool contracts stable unless the change explicitly requires a contract update.

## Quality Bar

- Keep the MCP tools LinkedIn-grounded.
- Preserve URL validation and canonical deduping behavior.
- Add or update tests when behavior changes.
- Avoid logging secrets or raw credential material.

## Before Opening A Pull Request

Run:

```bash
npm run typecheck
npm test
```

If you changed deployment behavior, also run the relevant preflight or smoke checks documented in the README.
