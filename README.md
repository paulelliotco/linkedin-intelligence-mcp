# LinkedIn Intelligence MCP

This project is a Cloudflare Worker that gives MCP clients a clean set of tools for LinkedIn research.

It is meant to feel like a standalone LinkedIn intelligence service that you can run yourself.

## What You Get

The Worker exposes these tools:

- `search_people`
- `search_companies`
- `map_company_people`
- `research_person`
- `research_company`

It also exposes:

- `GET /health`
- `POST /mcp`

## Bring Your Own API Key

This project requires:

- `EXA_API_KEY`

For staged deploys, use:

- `EXA_API_KEY_STAGING`
- `EXA_API_KEY_PRODUCTION`

Each user should deploy their own copy with their own keys and their own Cloudflare account.

If you publish one public Worker with your own key, other people can burn through your API quota.

## Quick Start

Install the project:

```bash
npm install
```

Run the checks:

```bash
npm run typecheck
npm test
```

Run the Worker locally:

```bash
EXA_API_KEY=your_key_here npm run dev
```

Run the smoke test:

```bash
npm run smoke -- --base-url http://127.0.0.1:8787
```

If you want one live tool call too:

```bash
npm run smoke -- --base-url http://127.0.0.1:8787 --with-tool-call --tool-name search_people
```

## Manual Deploy

### 1. Log In To Cloudflare

```bash
npm run whoami
```

If that fails, run:

```bash
npx wrangler login
```

### 2. Run Safe Preflight Checks

```bash
npm run typecheck
npm test
npm run preflight:staging
npm run preflight:production
```

### 3. Export Your Keys

```bash
export EXA_API_KEY_STAGING=your_staging_key
export EXA_API_KEY_PRODUCTION=your_production_key
```

### 4. Deploy Staging

```bash
npm run deploy:staging
```

Wrangler prints the `workers.dev` URL after deploy. Smoke test that URL:

```bash
npm run smoke -- --base-url https://<staging-base-url>
```

Optional live tool call:

```bash
npm run smoke -- --base-url https://<staging-base-url> --with-tool-call --tool-name search_people
```

### 5. Deploy Production In Dark Launch

```bash
npm run deploy:production
```

This keeps `MCP_DISABLED=true` for the first production deploy.

Check it:

```bash
curl -i https://<production-base-url>/health
curl -i \
  -X POST https://<production-base-url>/mcp \
  -H 'accept: application/json, text/event-stream' \
  -H 'content-type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Expected result:

- `/health` returns `200`
- `/mcp` returns `403`

### 6. Enable Production

```bash
npm run deploy:production:live
```

Then smoke test production:

```bash
npm run smoke -- --base-url https://<production-base-url>
```

Optional live tool call:

```bash
npm run smoke -- --base-url https://<production-base-url> --with-tool-call --tool-name search_people
```

## Local Named-Environment Rehearsal

Named environments in local Wrangler dev should use `--env-file` instead of a plain shell export.

Example:

```bash
printf 'EXA_API_KEY=test-key\n' > /tmp/linkedin-intel.env
npx wrangler dev --env staging --env-file /tmp/linkedin-intel.env --port 8787
```

You can do the same for production on a different port.

## Configuration

Required:

- `EXA_API_KEY`

Optional runtime controls:

- `MAX_RESULTS`
- `DEFAULT_RESULTS`
- `EXA_TIMEOUT_MS`
- `CACHE_TTL_MS`
- `RATE_LIMIT_WINDOW_MS`
- `RATE_LIMIT_MAX_REQUESTS`
- `ALLOWED_BROWSER_ORIGINS`
- `MCP_DISABLED`

Notes:

- `MCP_DISABLED=true` is the operator kill switch.
- If `ALLOWED_BROWSER_ORIGINS` is unset, browser requests with an `Origin` header are blocked.
- CLI and server-to-server requests without an `Origin` header still work.

## Inspector Check

Manual inspector smoke test:

```bash
npx @modelcontextprotocol/inspector@latest http://127.0.0.1:8787/mcp
```

Use that after local boot or against the deployed `/mcp` URL.

## Observability

The Worker emits structured logs for:

- request receipt and completion
- request failures
- tool completion with normalized request shape
- capped result counts for primitive search tools
- dropped-result reasons from filtering and dedupe

Secrets are not logged.
