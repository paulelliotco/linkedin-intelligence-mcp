import { z } from 'zod'

const envSchema = z.object({
  EXA_API_KEY: z.string().min(1, 'EXA_API_KEY is required'),
  MAX_RESULTS: z.coerce.number().int().min(1).max(10).default(5),
  DEFAULT_RESULTS: z.coerce.number().int().min(1).max(10).default(3),
  EXA_TIMEOUT_MS: z.coerce.number().int().min(250).default(8000),
  CACHE_TTL_MS: z.coerce.number().int().min(0).default(300_000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(30),
  ALLOWED_BROWSER_ORIGINS: z.string().optional(),
  MCP_DISABLED: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform(value => value === 'true'),
})

export type EnvBindings = z.input<typeof envSchema>

export interface AppConfig {
  exaApiKey: string
  maxResults: number
  defaultResults: number
  exaTimeoutMs: number
  cacheTtlMs: number
  rateLimitWindowMs: number
  rateLimitMaxRequests: number
  allowedBrowserOrigins: string[]
  mcpDisabled: boolean
}

function parseAllowedOrigins(input?: string): string[] {
  if (!input) {
    return []
  }

  return input
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
}

export function parseConfig(env: EnvBindings): AppConfig {
  const parsed = envSchema.parse(env)

  return {
    exaApiKey: parsed.EXA_API_KEY,
    maxResults: parsed.MAX_RESULTS,
    defaultResults: Math.min(parsed.DEFAULT_RESULTS, parsed.MAX_RESULTS),
    exaTimeoutMs: parsed.EXA_TIMEOUT_MS,
    cacheTtlMs: parsed.CACHE_TTL_MS,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    rateLimitMaxRequests: parsed.RATE_LIMIT_MAX_REQUESTS,
    allowedBrowserOrigins: parseAllowedOrigins(parsed.ALLOWED_BROWSER_ORIGINS),
    mcpDisabled: parsed.MCP_DISABLED,
  }
}

export function createTestConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    exaApiKey: 'test-exa-key',
    maxResults: 5,
    defaultResults: 3,
    exaTimeoutMs: 8_000,
    cacheTtlMs: 300_000,
    rateLimitWindowMs: 60_000,
    rateLimitMaxRequests: 30,
    allowedBrowserOrigins: [],
    mcpDisabled: false,
    ...overrides,
  }
}
