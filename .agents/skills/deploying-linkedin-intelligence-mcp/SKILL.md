---
name: deploying-linkedin-intelligence-mcp
description: Deploys the LinkedIn Intelligence MCP Worker to a user's Cloudflare account with the user's own EXA_API_KEY values. Use when asked to self-host, deploy staging or production, or automate rollout for this project.
---

# Deploying LinkedIn Intelligence MCP

Deploys this project for a user who is hosting their own copy.

## Use This Skill When

- The user wants this project deployed in their own Cloudflare account.
- The user wants an agent to handle staging, smoke checks, dark launch, and production enablement.
- The user wants a repeatable self-hosting workflow for this repo.

## Non-Negotiables

- Use the user's own `EXA_API_KEY` values. Never deploy a shared public Worker with a maintainer key.
- Treat missing or empty `EXA_API_KEY_STAGING` and `EXA_API_KEY_PRODUCTION` as blockers for real remote deploys.
- Run `npm run whoami`, `npm run typecheck`, `npm test`, `npm run preflight:staging`, and `npm run preflight:production` before real deploys.
- Deploy staging first.
- Deploy production in dark-launch mode first.
- Only enable production after staging smoke is green and production dark launch returns `GET /health -> 200` and `POST /mcp -> 403`.
- Prefer the checked-in deploy helpers over raw `wrangler secret put` because the deploy helpers attach secrets to the same deployment with an ephemeral `--secrets-file`.

## Important Repo Facts

- This repo is a standalone LinkedIn intelligence Worker.
- `staging` and `production` are already defined in `wrangler.jsonc`.
- `production` defaults to `MCP_DISABLED=true` for safe dark launch.
- Both environments use `workers.dev` until the user chooses custom routes.
- If `ALLOWED_BROWSER_ORIGINS` is unset, browser requests with an `Origin` header are blocked while CLI and server-to-server requests without an `Origin` header still work.

## Deployment Workflow

### 1. Confirm Prerequisites

Run:

```bash
npm run whoami
npm run typecheck
npm test
npm run preflight:staging
npm run preflight:production
```

Stop and ask one short question if any of these fail.

### 2. Confirm User Secrets

For real deploys, confirm the shell has:

- `EXA_API_KEY_STAGING`
- `EXA_API_KEY_PRODUCTION`

Optional values:

- `ALLOWED_BROWSER_ORIGINS` if the user wants browser access from a known set of origins

If the user only has one key, ask whether it should be reused for both environments before deploying.

### 3. Deploy Staging

Run:

```bash
npm run deploy:staging
```

Capture the `workers.dev` URL from Wrangler output.

Smoke test it:

```bash
npm run smoke -- --base-url https://<staging-url>
```

If the user wants one live tool call too:

```bash
npm run smoke -- --base-url https://<staging-url> --with-tool-call --tool-name search_people
```

### 4. Deploy Production Dark Launch

Run:

```bash
npm run deploy:production
```

Then verify:

```bash
curl -i https://<production-url>/health
curl -i \
  -X POST https://<production-url>/mcp \
  -H 'accept: application/json, text/event-stream' \
  -H 'content-type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Expected result:

- `/health` returns `200`
- `/mcp` returns `403`

### 5. Enable Production

Run:

```bash
npm run deploy:production:live
```

Then smoke test production:

```bash
npm run smoke -- --base-url https://<production-url>
```

Optional live tool call:

```bash
npm run smoke -- --base-url https://<production-url> --with-tool-call --tool-name search_people
```

## Failure Handling

- If deploy output is fine but the remote Worker returns Cloudflare `1101`, tail the service with `npx wrangler tail --env <env> --format pretty` and replay the failing request.
- If the Worker says `EXA_API_KEY is required`, the deployed secret is missing or empty. Stop and get a real user key instead of retrying blindly.
- If only production is unhealthy, re-dark-launch with `npm run deploy:production`.

## Local Rehearsal

For named environments, local dev should use `--env-file` rather than relying on a plain shell export.

Example:

```bash
printf 'EXA_API_KEY=test-key\n' > /tmp/linkedin-intel.env
npx wrangler dev --env staging --env-file /tmp/linkedin-intel.env --port 8787
```

## What To Tell The User

- They should deploy their own copy with their own API key.
- If they publish a Worker with their own key, callers spend their API quota.
- The safest open-source setup is self-hosting in their own Cloudflare account.

## Example Triggers

- "Deploy this LinkedIn intelligence tool to my Cloudflare account"
- "Set this repo up for me with my own API key"
- "Roll out staging, smoke it, then dark-launch production"
