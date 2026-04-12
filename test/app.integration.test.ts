import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { createTestConfig } from '../src/config.js'
import type { ExaClientLike } from '../src/lib/exa-client.js'
import type { AppLogger } from '../src/lib/log.js'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

const integrationExaClient: ExaClientLike = {
  async searchPeople() {
    return {
      results: [
        {
          title: 'Jane Doe - VP Product - Figma | LinkedIn',
          url: 'https://www.linkedin.com/in/jane-doe',
          highlights: ['VP Product at Figma'],
        },
      ],
    }
  },
  async searchCompanies() {
    return {
      results: [
        {
          title: 'Figma | LinkedIn',
          url: 'https://www.linkedin.com/company/figma',
          entities: [{ properties: { name: 'Figma', description: 'Design platform' } }],
        },
      ],
    }
  },
}

async function mcpPost(app: ReturnType<typeof createApp>, body: unknown, headers: Record<string, string> = {}) {
  const response = await app.fetch(
    new Request('http://localhost/mcp', {
      method: 'POST',
      headers: {
        accept: 'application/json, text/event-stream',
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  )

  const text = await response.text()
  return {
    status: response.status,
    text,
    json: text ? JSON.parse(text) : null,
  }
}

async function initialize(app: ReturnType<typeof createApp>) {
  const init = await mcpPost(app, {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'vitest-client', version: '1.0.0' },
    },
  })

  expect(init.status).toBe(200)
  await mcpPost(app, {
    jsonrpc: '2.0',
    method: 'notifications/initialized',
    params: {},
  })
}

describe('app integration', () => {
  it('exposes health', async () => {
    const app = createApp({ config: createTestConfig(), exaClient: integrationExaClient })
    const response = await app.fetch(new Request('http://localhost/health'))
    expect(response.status).toBe(200)
  })

  it('lists all tools via MCP', async () => {
    const app = createApp({ config: createTestConfig(), exaClient: integrationExaClient })
    await initialize(app)

    const list = await mcpPost(app, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
      params: {},
    })

    expect(list.status).toBe(200)
    const names = list.json.result.tools.map((tool: { name: string }) => tool.name)
    expect(names).toEqual([
      'search_people',
      'search_companies',
      'map_company_people',
      'research_person',
      'research_company',
    ])
  })

  it('calls search_people end-to-end through MCP', async () => {
    const app = createApp({ config: createTestConfig(), exaClient: integrationExaClient })
    await initialize(app)

    const result = await mcpPost(app, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'search_people',
        arguments: { query: 'vp product at figma' },
      },
    })

    expect(result.status).toBe(200)
    expect(result.json.result.structuredContent.results[0].linkedinUrl).toBe(
      'https://www.linkedin.com/in/jane-doe',
    )
  })

  it('rejects browser requests from non-allowlisted origins', async () => {
    const app = createApp({
      config: createTestConfig({ allowedBrowserOrigins: ['https://allowed.example'] }),
      exaClient: integrationExaClient,
    })

    const response = await app.fetch(
      new Request('http://localhost/mcp', {
        method: 'POST',
        headers: {
          accept: 'application/json, text/event-stream',
          'content-type': 'application/json',
          origin: 'https://blocked.example',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      }),
    )

    expect(response.status).toBe(403)
  })

  it('enforces public beta rate limits', async () => {
    const app = createApp({
      config: createTestConfig({ rateLimitMaxRequests: 1 }),
      exaClient: integrationExaClient,
      now: () => 0,
    })

    const first = await mcpPost(app, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'vitest-client', version: '1.0.0' },
      },
    })

    expect(first.status).toBe(200)

    const second = await mcpPost(app, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/list',
      params: {},
    })

    expect(second.status).toBe(429)
  })

  it('uses the MCP kill switch when disabled', async () => {
    const app = createApp({
      config: createTestConfig({ mcpDisabled: true }),
      exaClient: integrationExaClient,
    })

    const response = await app.fetch(
      new Request('http://localhost/mcp', {
        method: 'POST',
        headers: {
          accept: 'application/json, text/event-stream',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      }),
    )

    expect(response.status).toBe(403)
  })

  it('emits structured tool observability without logging raw arguments', async () => {
    const events: Array<{ level: string; event: string; data?: Record<string, unknown> }> = []
    const logger: AppLogger = {
      info(event, data) {
        events.push({ level: 'info', event, data })
      },
      warn(event, data) {
        events.push({ level: 'warn', event, data })
      },
      error(event, data) {
        events.push({ level: 'error', event, data })
      },
    }

    const app = createApp({
      config: createTestConfig(),
      exaClient: {
        async searchPeople() {
          return {
            results: [
              {
                title: 'Jane Doe - VP Product - Figma | LinkedIn',
                url: 'https://www.linkedin.com/in/jane-doe',
              },
              {
                title: 'Duplicate Jane Doe | LinkedIn',
                url: 'https://linkedin.com/in/jane-doe/?trk=public',
              },
              {
                title: 'Not LinkedIn',
                url: 'https://example.com/jane-doe',
              },
            ],
          }
        },
        searchCompanies: integrationExaClient.searchCompanies,
      },
      logger,
    })

    await initialize(app)
    const result = await mcpPost(app, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'search_people',
        arguments: { query: 'vp product at figma', limit: 99 },
      },
    })

    expect(result.status).toBe(200)

    const toolCompleted = events.find(entry => entry.event === 'tool.completed' && entry.data?.toolName === 'search_people')
    expect(toolCompleted?.data?.effectiveLimit).toBe(5)
    expect(toolCompleted?.data?.resultCount).toBe(1)
    expect(toolCompleted?.data?.normalization).toMatchObject({
      acceptedCount: 1,
      droppedDuplicateCanonicalUrl: 1,
      droppedNonLinkedInHost: 1,
    })
    expect(toolCompleted?.data?.input).toEqual({
      presentFields: ['limit', 'query'],
      requestedLimit: 99,
    })
  })

  it('binds the default runtime fetch before tool calls use it', async () => {
    let requestCount = 0

    vi.stubGlobal(
      'fetch',
      async function (this: typeof globalThis, _input: RequestInfo | URL, _init?: RequestInit) {
        if (this !== globalThis) {
          throw new TypeError('wrong this')
        }

        requestCount += 1

        return new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      } as typeof fetch,
    )

    vi.resetModules()

    const { createApp: createFreshApp } = await import('../src/app.js')
    const { createTestConfig: createFreshTestConfig } = await import('../src/config.js')

    const app = createFreshApp({ config: createFreshTestConfig() })
    await initialize(app)

    const result = await mcpPost(app, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'search_people',
        arguments: { query: 'vp product at figma', limit: 2 },
      },
    })

    expect(result.status).toBe(200)
    expect(result.json.error).toBeUndefined()
    expect(requestCount).toBe(1)
  })
})
