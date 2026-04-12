import { describe, expect, it, vi } from 'vitest'
import { createTestConfig } from '../src/config.js'
import {
  buildCompanySearchRequest,
  buildPeopleSearchRequest,
  ExaClient,
} from '../src/lib/exa-client.js'
import { InMemoryTtlCache } from '../src/lib/cache.js'

describe('exa client', () => {
  it('builds people search requests with linkedin domains', () => {
    const request = buildPeopleSearchRequest({
      query: 'vp product',
      company: 'Figma',
      limit: 3,
    })

    expect(request.category).toBe('people')
    expect(request.includeDomains).toEqual(['linkedin.com', 'www.linkedin.com'])
  })

  it('builds company search requests without people-domain restrictions', () => {
    const request = buildCompanySearchRequest({
      query: 'AI startups',
      limit: 3,
    })

    expect(request.category).toBe('company')
    expect(request.includeDomains).toBeUndefined()
  })

  it('caches identical requests', async () => {
    const fetchImplementation = vi.fn(async () =>
      new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ) as typeof fetch

    const client = new ExaClient(
      createTestConfig(),
      fetchImplementation,
      new InMemoryTtlCache(60_000),
    )

    await client.searchPeople({ query: 'vp product', limit: 3 })
    await client.searchPeople({ query: 'vp product', limit: 3 })

    expect(fetchImplementation).toHaveBeenCalledTimes(1)
  })
})
