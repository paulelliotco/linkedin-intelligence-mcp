import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import type { ExecutionContext } from '@cloudflare/workers-types'
import { type AppConfig, createTestConfig } from './config.js'
import { InMemoryTtlCache } from './lib/cache.js'
import { ExaClient, type ExaClientLike } from './lib/exa-client.js'
import {
  assertMcpEnabled,
} from './lib/limits.js'
import {
  ForbiddenError,
  RateLimitExceededError,
  toJsonRpcErrorResponse,
} from './lib/errors.js'
import {
  createConsoleLogger,
  noopLogger,
  summarizeError,
} from './lib/log.js'
import type { ExaSearchResponse } from './lib/output.js'
import { InMemoryRateLimiter, type RateLimiter } from './lib/rate-limit.js'
import { createMcpServer } from './server.js'
import type { AppLogger } from './lib/log.js'

export interface CreateAppOptions {
  config?: AppConfig
  exaClient?: ExaClientLike
  rateLimiter?: RateLimiter
  fetchImplementation?: typeof fetch
  now?: () => number
  logger?: AppLogger
}

function clientIdentifier(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for') ??
    'anonymous-client'
  )
}

function isBrowserOriginAllowed(request: Request, config: Pick<AppConfig, 'allowedBrowserOrigins'>): boolean {
  const origin = request.headers.get('origin')

  if (!origin) {
    return true
  }

  return config.allowedBrowserOrigins.includes(origin)
}

async function describeRequestShape(request: Request): Promise<Record<string, unknown>> {
  if (request.method !== 'POST') {
    return {
      transport: 'http',
      method: request.method,
    }
  }

  try {
    const payload = (await request.clone().json()) as {
      method?: unknown
      params?: { name?: unknown } | undefined
    }

    return {
      transport: 'jsonrpc',
      method: typeof payload.method === 'string' ? payload.method : null,
      toolName:
        payload.method === 'tools/call' && typeof payload.params?.name === 'string'
          ? payload.params.name
          : null,
    }
  } catch {
    return {
      transport: 'jsonrpc',
      method: 'unparseable',
    }
  }
}

export function createApp(options: CreateAppOptions) {
  const config = options.config ?? createTestConfig()
  const now = options.now ?? (() => Date.now())
  const logger = options.logger ?? noopLogger
  const cache = new InMemoryTtlCache<ExaSearchResponse>(config.cacheTtlMs, now)
  const fetchImplementation = options.fetchImplementation ?? fetch.bind(globalThis)
  const exaClient =
    options.exaClient ??
    new ExaClient(config, fetchImplementation, cache)
  const rateLimiter = options.rateLimiter ?? new InMemoryRateLimiter(now)

  return {
    async fetch(request: Request, _env?: unknown, _ctx?: ExecutionContext): Promise<Response> {
      const url = new URL(request.url)
      const requestId = crypto.randomUUID()

      if (url.pathname === '/health') {
        return Response.json({
          ok: true,
          service: 'linkedin-intelligence-mcp',
          mode: 'public-beta',
        })
      }

      if (url.pathname !== '/mcp') {
        return new Response('Not found', { status: 404 })
      }

      try {
        logger.info('request.received', {
          requestId,
          path: url.pathname,
          shape: await describeRequestShape(request),
        })

        assertMcpEnabled(config)

        if (!isBrowserOriginAllowed(request, config)) {
          throw new ForbiddenError('Browser origin is not allowed for this public beta')
        }

        if (request.method === 'POST') {
          const decision = await rateLimiter.consume(clientIdentifier(request), config)

          if (!decision.allowed) {
            throw new RateLimitExceededError(
              'Rate limit exceeded for this public beta',
              decision.retryAfterSeconds ?? 1,
            )
          }
        }

        const server = createMcpServer(config, { exaClient }, logger)
        const transport = new WebStandardStreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
          enableJsonResponse: true,
        })

        await server.connect(transport)

        try {
          const response = await transport.handleRequest(request)
          logger.info('request.completed', {
            requestId,
            path: url.pathname,
            status: response.status,
          })
          return response
        } finally {
          await server.close()
          await transport.close()
        }
      } catch (error) {
        logger.warn('request.failed', {
          requestId,
          path: url.pathname,
          ...summarizeError(error),
        })
        return toJsonRpcErrorResponse(error)
      }
    },
  }
}

export { createConsoleLogger }
