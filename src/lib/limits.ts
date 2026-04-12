import type { AppConfig } from '../config.js'
import { BadRequestError, ForbiddenError } from './errors.js'

export function clampRequestedLimit(
  requested: number | undefined,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
): number {
  if (requested == null) {
    return config.defaultResults
  }

  if (!Number.isInteger(requested) || requested < 1) {
    throw new BadRequestError('limit must be a positive integer')
  }

  return Math.min(requested, config.maxResults)
}

export function assertMcpEnabled(config: Pick<AppConfig, 'mcpDisabled'>): void {
  if (config.mcpDisabled) {
    throw new ForbiddenError('MCP server is temporarily disabled')
  }
}

export function createRequestTimeoutSignal(timeoutMs: number): AbortSignal {
  return AbortSignal.timeout(timeoutMs)
}
