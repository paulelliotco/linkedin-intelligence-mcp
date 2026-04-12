import { normalizeError } from './errors.js'

export interface AppLogger {
  info(event: string, data?: Record<string, unknown>): void
  warn(event: string, data?: Record<string, unknown>): void
  error(event: string, data?: Record<string, unknown>): void
}

const noop = () => undefined

export const noopLogger: AppLogger = {
  info: noop,
  warn: noop,
  error: noop,
}

function write(level: 'info' | 'warn' | 'error', event: string, data: Record<string, unknown>): void {
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    service: 'linkedin-intelligence-mcp',
    event,
    ...data,
  })

  if (level === 'error') {
    console.error(line)
    return
  }

  console.log(line)
}

export function createConsoleLogger(): AppLogger {
  return {
    info(event, data = {}) {
      write('info', event, data)
    },
    warn(event, data = {}) {
      write('warn', event, data)
    },
    error(event, data = {}) {
      write('error', event, data)
    },
  }
}

export function summarizeToolInput(input: Record<string, unknown>): Record<string, unknown> {
  const fields = Object.entries(input)
    .filter(([, value]) => value != null)
    .map(([key]) => key)
    .sort()

  const summary: Record<string, unknown> = {
    presentFields: fields,
  }

  if (typeof input.limit === 'number') {
    summary.requestedLimit = input.limit
  }

  return summary
}

export function summarizeError(error: unknown): Record<string, unknown> {
  const normalized = normalizeError(error)
  return {
    code: normalized.code,
    status: normalized.status,
    retryable: normalized.retryable,
    message: normalized.message,
  }
}
