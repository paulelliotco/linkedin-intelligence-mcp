import { describe, expect, it } from 'vitest'
import { InMemoryRateLimiter } from '../src/lib/rate-limit.js'

describe('rate limiting', () => {
  it('blocks once the request budget is exhausted', async () => {
    let now = 0
    const limiter = new InMemoryRateLimiter(() => now)
    const config = { rateLimitWindowMs: 1000, rateLimitMaxRequests: 2 }

    await expect(limiter.consume('ip', config)).resolves.toEqual({ allowed: true })
    await expect(limiter.consume('ip', config)).resolves.toEqual({ allowed: true })

    const blocked = await limiter.consume('ip', config)
    expect(blocked.allowed).toBe(false)

    now = 2000
    await expect(limiter.consume('ip', config)).resolves.toEqual({ allowed: true })
  })
})
