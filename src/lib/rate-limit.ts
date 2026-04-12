import type { AppConfig } from '../config.js'

export interface RateLimitDecision {
  allowed: boolean
  retryAfterSeconds?: number
}

export interface RateLimiter {
  consume(key: string, config: Pick<AppConfig, 'rateLimitWindowMs' | 'rateLimitMaxRequests'>): Promise<RateLimitDecision>
}

interface CounterState {
  count: number
  resetAt: number
}

export class InMemoryRateLimiter implements RateLimiter {
  private readonly counters = new Map<string, CounterState>()

  constructor(private readonly now: () => number = () => Date.now()) {}

  async consume(
    key: string,
    config: Pick<AppConfig, 'rateLimitWindowMs' | 'rateLimitMaxRequests'>,
  ): Promise<RateLimitDecision> {
    const now = this.now()
    const current = this.counters.get(key)

    if (!current || current.resetAt <= now) {
      this.counters.set(key, {
        count: 1,
        resetAt: now + config.rateLimitWindowMs,
      })
      return { allowed: true }
    }

    if (current.count >= config.rateLimitMaxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
      }
    }

    current.count += 1
    return { allowed: true }
  }
}
