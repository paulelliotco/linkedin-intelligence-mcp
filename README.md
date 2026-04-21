# LinkedIn Intelligence MCP

[![CI](https://github.com/paulelliotco/linkedin-intelligence-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/paulelliotco/linkedin-intelligence-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/paulelliotco/linkedin-intelligence-mcp?style=social)](https://github.com/paulelliotco/linkedin-intelligence-mcp/stargazers)

LinkedIn Intelligence MCP is a Cloudflare Worker MCP server for LinkedIn-grounded people and company research with strict URL validation, canonical deduping, and public-beta safety controls.

If this repo saves you time, please star it. That helps more operators, builders, and GTM teams find it.

## Why This Exists

Most "LinkedIn research" tools are really broad web search wrappers. This repo is intentionally narrower.

It is built to help MCP clients do five things well:

- find likely LinkedIn people profiles
- find likely LinkedIn company pages
- map a company to likely stakeholders
- validate a person against public LinkedIn evidence
- validate a company against public LinkedIn evidence

## What Makes It Different

- LinkedIn-only filtering rejects non-LinkedIn hosts and invalid LinkedIn paths before results are returned.
- Canonical deduping collapses duplicate profile and company URLs into one clean result set.
- Tool outputs are normalized into predictable JSON contracts that are easy for agents to consume.
- Public-beta controls include a health endpoint, rate limits, browser-origin allowlists, and an operator kill switch.
- The project has test coverage for tool contracts, normalization behavior, limits, config parsing, and MCP integration.

## Tools

The Worker exposes these MCP tools:

- `search_people`
- `search_companies`
- `map_company_people`
- `research_person`
- `research_company`

It also exposes:

- `GET /health`
- `POST /mcp`

## Fastest Local Start

### 1. Install dependencies

```bash
npm install
```

### 2. Create local credentials

```bash
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars` and add your Exa key:

```bash
EXA_API_KEY=your_key_here
```

Wrangler automatically reads `.dev.vars` during local development.

### 3. Verify the repo

```bash
npm run typecheck
npm test
```

### 4. Run the Worker locally

```bash
npm run dev
```

### 5. Smoke test the local MCP endpoint

```bash
npm run smoke -- --base-url http://127.0.0.1:8787
```

Optional live tool call:

```bash
npm run smoke -- --base-url http://127.0.0.1:8787 --with-tool-call --tool-name search_people
```

### 6. Inspect the server manually

```bash
npx @modelcontextprotocol/inspector@latest http://127.0.0.1:8787/mcp
```

## Example Workflows

Use prompts like these from your MCP client:

- "Find likely VP Product and Head of Design profiles at Figma."
- "Resolve the LinkedIn company page for Ramp and return a short company summary."
- "Map likely RevOps stakeholders at Vercel in London."
- "Validate whether this person is a real LinkedIn profile: Jane Doe, VP Product at Figma."
- "Validate this company page and summarize what it appears to do: `https://www.linkedin.com/company/figma`."

## Tool Inputs And Outputs

The outputs below match the actual tool contracts in the codebase.

### `search_people`

Use when you want likely LinkedIn people profiles from a constrained query.

Input:

```json
{
  "query": "vp product at figma",
  "company": "Figma",
  "role": "VP Product",
  "limit": 3
}
```

Output shape:

```json
{
  "query": "vp product at figma",
  "resultCount": 1,
  "results": [
    {
      "name": "Jane Doe",
      "headline": "VP Product - Figma",
      "currentCompany": "Figma",
      "location": null,
      "linkedinUrl": "https://www.linkedin.com/in/jane-doe",
      "whyMatched": "Matched a LinkedIn-focused people search for \"vp product at figma\" and passed LinkedIn profile URL validation.",
      "snippet": "VP Product at Figma"
    }
  ]
}
```

### `search_companies`

Use when you want likely LinkedIn company pages only.

Input:

```json
{
  "query": "figma",
  "industry": "design software",
  "limit": 3
}
```

Output shape:

```json
{
  "query": "figma",
  "resultCount": 1,
  "results": [
    {
      "name": "Figma",
      "linkedinUrl": "https://www.linkedin.com/company/figma",
      "description": "Design platform",
      "hq": null,
      "sizeHint": null,
      "whyMatched": "Matched a LinkedIn-focused company search for \"figma\" and passed LinkedIn company URL validation.",
      "snippet": null
    }
  ]
}
```

### `map_company_people`

Use when you want a resolved company plus likely stakeholders for a target role.

Input:

```json
{
  "company": "Figma",
  "targetRole": "Product leadership",
  "location": "San Francisco",
  "limit": 5
}
```

Output shape:

```json
{
  "companyQuery": "Figma",
  "targetRole": "Product leadership",
  "company": {
    "name": "Figma",
    "linkedinUrl": "https://www.linkedin.com/company/figma",
    "description": "Design platform",
    "hq": null,
    "sizeHint": null,
    "whyMatched": "Matched a LinkedIn-focused company search for \"Figma\" and passed LinkedIn company URL validation.",
    "snippet": null
  },
  "people": [
    {
      "name": "Jane Doe",
      "headline": "VP Product - Figma",
      "currentCompany": "Figma",
      "location": null,
      "linkedinUrl": "https://www.linkedin.com/in/jane-doe",
      "whyMatched": "Matched a LinkedIn-focused people search for \"Product leadership at Figma\" and passed LinkedIn profile URL validation.",
      "snippet": "VP Product at Figma"
    }
  ],
  "mappingNote": "Company-to-people mapping is derived from the resolved company plus a constrained LinkedIn-grounded people search."
}
```

### `research_person`

Use when you want one resolved profile plus a clear LinkedIn-grounded validation note.

Input:

```json
{
  "linkedinUrl": "https://www.linkedin.com/in/jane-doe"
}
```

Output shape:

```json
{
  "person": {
    "name": "Jane Doe",
    "headline": "VP Product - Figma",
    "currentCompany": "Figma",
    "location": null,
    "linkedinUrl": "https://www.linkedin.com/in/jane-doe",
    "whyMatched": "Matched a LinkedIn-focused people search for \"https://www.linkedin.com/in/jane-doe\" and passed LinkedIn profile URL validation.",
    "snippet": "VP Product at Figma"
  },
  "groundedOnLinkedIn": true,
  "validationNote": "Validation here means supporting public LinkedIn evidence was found for the resolved person profile."
}
```

### `research_company`

Use when you want one resolved company page plus a clear LinkedIn-grounded validation note.

Input:

```json
{
  "linkedinUrl": "https://www.linkedin.com/company/figma"
}
```

Output shape:

```json
{
  "company": {
    "name": "Figma",
    "linkedinUrl": "https://www.linkedin.com/company/figma",
    "description": "Design platform",
    "hq": null,
    "sizeHint": null,
    "whyMatched": "Matched a LinkedIn-focused company search for \"https://www.linkedin.com/company/figma\" and passed LinkedIn company URL validation.",
    "snippet": null
  },
  "groundedOnLinkedIn": true,
  "validationNote": "Validation here means supporting public LinkedIn evidence was found for the resolved company page."
}
```

## Deployment

### Bring your own API key

This project requires your own Exa key.

For staged deploys, use:

- `EXA_API_KEY_STAGING`
- `EXA_API_KEY_PRODUCTION`

Each user should deploy their own copy with their own keys and their own Cloudflare account. Publishing one shared public Worker with your own key is an easy way to burn through quota.

### 1. Log in to Cloudflare

```bash
npm run whoami
```

If that fails:

```bash
npx wrangler login
```

### 2. Run safe preflight checks

```bash
npm run typecheck
npm test
npm run preflight:staging
npm run preflight:production
```

### 3. Export staged credentials

```bash
export EXA_API_KEY_STAGING=your_staging_key
export EXA_API_KEY_PRODUCTION=your_production_key
```

### 4. Deploy staging

```bash
npm run deploy:staging
```

Then smoke test it:

```bash
npm run smoke -- --base-url https://<staging-base-url>
```

Optional live tool call:

```bash
npm run smoke -- --base-url https://<staging-base-url> --with-tool-call --tool-name search_people
```

### 5. Deploy production in dark launch

```bash
npm run deploy:production
```

This keeps `MCP_DISABLED=true` for the first production deploy.

Validate that state:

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

### 6. Enable production

```bash
npm run deploy:production:live
```

Then smoke test production:

```bash
npm run smoke -- --base-url https://<production-base-url>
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

## Observability

The Worker emits structured logs for:

- request receipt and completion
- request failures
- tool completion with normalized request shape
- capped result counts for primitive search tools
- dropped-result reasons from filtering and dedupe

Secrets are not logged.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the local workflow and contribution guardrails.
