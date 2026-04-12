import { describe, expect, it } from 'vitest'
import { createTestConfig, parseConfig } from '../src/config.js'

describe('config', () => {
  it('parses comma separated origins', () => {
    const config = parseConfig({
      EXA_API_KEY: 'key',
      ALLOWED_BROWSER_ORIGINS: 'https://a.example, https://b.example ',
    })

    expect(config.allowedBrowserOrigins).toEqual([
      'https://a.example',
      'https://b.example',
    ])
  })

  it('creates a test config with sane defaults', () => {
    expect(createTestConfig().maxResults).toBe(5)
  })
})
