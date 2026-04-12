import { describe, expect, it } from 'vitest'
import { createTestConfig } from '../src/config.js'
import { clampRequestedLimit } from '../src/lib/limits.js'

describe('limits', () => {
  it('uses the default limit when omitted', () => {
    expect(clampRequestedLimit(undefined, createTestConfig())).toBe(3)
  })

  it('caps oversized requests', () => {
    expect(clampRequestedLimit(99, createTestConfig())).toBe(5)
  })

  it('rejects invalid limits', () => {
    expect(() => clampRequestedLimit(0, createTestConfig())).toThrow(/positive integer/)
  })
})
