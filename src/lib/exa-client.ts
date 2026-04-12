import type { AppConfig } from '../config.js'
import { createRequestTimeoutSignal } from './limits.js'
import { makeCacheKey, type CacheStore } from './cache.js'
import { UpstreamServiceError } from './errors.js'
import type { ExaSearchResponse } from './output.js'

export interface SearchPeopleArgs {
  query: string
  company?: string
  role?: string
  function?: string
  seniority?: string
  location?: string
  limit: number
}

export interface SearchCompaniesArgs {
  query: string
  industry?: string
  location?: string
  sizeHint?: string
  limit: number
}

interface ExaSearchRequest {
  query: string
  type: 'auto'
  category: 'people' | 'company'
  numResults: number
  includeDomains?: string[]
  contents?: {
    highlights: {
      maxCharacters: number
      query?: string
    }
  }
}

export interface ExaClientLike {
  searchPeople(input: SearchPeopleArgs): Promise<ExaSearchResponse>
  searchCompanies(input: SearchCompaniesArgs): Promise<ExaSearchResponse>
}

type FetchImplementation = typeof fetch

export function buildPeopleQuery(input: Omit<SearchPeopleArgs, 'limit'>): string {
  return [input.query, input.role, input.function, input.company, input.seniority, input.location]
    .filter(Boolean)
    .join(', ')
}

export function buildCompanyQuery(input: Omit<SearchCompaniesArgs, 'limit'>): string {
  return [input.query, input.industry, input.location, input.sizeHint].filter(Boolean).join(', ')
}

export function buildPeopleSearchRequest(input: SearchPeopleArgs): ExaSearchRequest {
  const query = buildPeopleQuery(input)

  return {
    query,
    type: 'auto',
    category: 'people',
    numResults: input.limit,
    includeDomains: ['linkedin.com', 'www.linkedin.com'],
    contents: {
      highlights: {
        maxCharacters: 220,
        query,
      },
    },
  }
}

export function buildCompanySearchRequest(input: SearchCompaniesArgs): ExaSearchRequest {
  const query = buildCompanyQuery(input)

  return {
    query,
    type: 'auto',
    category: 'company',
    numResults: input.limit,
    contents: {
      highlights: {
        maxCharacters: 220,
        query,
      },
    },
  }
}

export class ExaClient implements ExaClientLike {
  constructor(
    private readonly config: Pick<AppConfig, 'exaApiKey' | 'exaTimeoutMs'>,
    private readonly fetchImplementation: FetchImplementation,
    private readonly cache?: CacheStore<ExaSearchResponse>,
  ) {}

  async searchPeople(input: SearchPeopleArgs): Promise<ExaSearchResponse> {
    const request = buildPeopleSearchRequest(input)
    return this.search(request)
  }

  async searchCompanies(input: SearchCompaniesArgs): Promise<ExaSearchResponse> {
    const request = buildCompanySearchRequest(input)
    return this.search(request)
  }

  private async search(request: ExaSearchRequest): Promise<ExaSearchResponse> {
    const cacheKey = makeCacheKey([
      request.category,
      request.query,
      request.numResults,
      request.includeDomains?.join(','),
    ])

    const cached = this.cache?.get(cacheKey)
    if (cached) {
      return cached
    }

    const response = await this.fetchImplementation('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.config.exaApiKey,
      },
      body: JSON.stringify(request),
      signal: createRequestTimeoutSignal(this.config.exaTimeoutMs),
    })

    if (!response.ok) {
      throw new UpstreamServiceError(
        `Exa search failed with status ${response.status}`,
        response.status,
      )
    }

    const parsed = (await response.json()) as ExaSearchResponse
    this.cache?.set(cacheKey, parsed)
    return parsed
  }
}
