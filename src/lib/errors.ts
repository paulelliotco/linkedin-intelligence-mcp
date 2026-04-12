import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'

export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryable = false,
  ) {
    super(message)
    this.name = this.constructor.name
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super(message, 500, 'CONFIGURATION_ERROR')
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400, 'BAD_REQUEST')
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string) {
    super(message, 403, 'FORBIDDEN')
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, 'NOT_FOUND')
  }
}

export class RateLimitExceededError extends AppError {
  constructor(message: string, readonly retryAfterSeconds: number) {
    super(message, 429, 'RATE_LIMIT_EXCEEDED', true)
  }
}

export class UpstreamServiceError extends AppError {
  constructor(message: string, readonly upstreamStatus: number) {
    super(message, 502, 'UPSTREAM_SERVICE_ERROR', true)
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError
}

export function normalizeError(error: unknown): AppError {
  if (isAppError(error)) {
    return error
  }

  if (error instanceof Error) {
    return new AppError(error.message, 500, 'INTERNAL_ERROR')
  }

  return new AppError('Unknown internal error', 500, 'INTERNAL_ERROR')
}

export function toToolErrorResult(error: unknown): CallToolResult {
  const appError = normalizeError(error)

  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify(
          {
            error: appError.message,
            code: appError.code,
            retryable: appError.retryable,
          },
          null,
          2,
        ),
      },
    ],
  }
}

export function toJsonRpcErrorResponse(error: unknown, id: unknown = null): Response {
  const appError = normalizeError(error)

  return Response.json(
    {
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: appError.message,
        data: {
          code: appError.code,
          retryable: appError.retryable,
        },
      },
      id,
    },
    { status: appError.status },
  )
}
