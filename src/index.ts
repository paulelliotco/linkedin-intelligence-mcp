import type { ExecutionContext } from '@cloudflare/workers-types'
import { createApp, createConsoleLogger } from './app.js'
import { parseConfig, type EnvBindings } from './config.js'
import { InMemoryRateLimiter } from './lib/rate-limit.js'

const sharedRateLimiter = new InMemoryRateLimiter()
const logger = createConsoleLogger()

const worker = {
  async fetch(request: Request, env: EnvBindings, ctx: ExecutionContext) {
    const config = parseConfig(env)
    const app = createApp({
      config,
      logger,
      rateLimiter: sharedRateLimiter,
    })

    return app.fetch(request, undefined, ctx)
  },
}

export default worker
