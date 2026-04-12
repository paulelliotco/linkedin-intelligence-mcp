import { z } from 'zod'
import {
  isAllowedLinkedInHostname,
  isLinkedInCompanyPath,
  isLinkedInPersonPath,
  normalizeLinkedInCompanyUrl,
  normalizeLinkedInPersonUrl,
} from './linkedin-url.js'

export interface ExaEntity {
  properties?: Record<string, unknown>
}

export interface ExaSearchResult {
  title?: string
  url: string
  summary?: string
  text?: string
  highlights?: string[]
  entities?: ExaEntity[]
}

export interface ExaSearchResponse {
  results: ExaSearchResult[]
}

export const personResultSchema = z.object({
  name: z.string(),
  headline: z.string().nullable(),
  currentCompany: z.string().nullable(),
  location: z.string().nullable(),
  linkedinUrl: z.url(),
  whyMatched: z.string(),
  snippet: z.string().nullable(),
})

export const companyResultSchema = z.object({
  name: z.string(),
  linkedinUrl: z.url(),
  description: z.string().nullable(),
  hq: z.string().nullable(),
  sizeHint: z.string().nullable(),
  whyMatched: z.string(),
  snippet: z.string().nullable(),
})

export const searchPeopleOutputSchema = z.object({
  query: z.string(),
  resultCount: z.number().int().nonnegative(),
  results: z.array(personResultSchema),
})

export const searchCompaniesOutputSchema = z.object({
  query: z.string(),
  resultCount: z.number().int().nonnegative(),
  results: z.array(companyResultSchema),
})

export const mapCompanyPeopleOutputSchema = z.object({
  companyQuery: z.string(),
  targetRole: z.string(),
  company: companyResultSchema.nullable(),
  people: z.array(personResultSchema),
  mappingNote: z.string(),
})

export const researchPersonOutputSchema = z.object({
  person: personResultSchema,
  groundedOnLinkedIn: z.literal(true),
  validationNote: z.string(),
})

export const researchCompanyOutputSchema = z.object({
  company: companyResultSchema,
  groundedOnLinkedIn: z.literal(true),
  validationNote: z.string(),
})

export interface NormalizationStats {
  acceptedCount: number
  droppedMalformedUrl: number
  droppedNonLinkedInHost: number
  droppedInvalidLinkedInPath: number
  droppedDuplicateCanonicalUrl: number
}

function toSnippet(result: ExaSearchResult): string | null {
  return result.highlights?.[0] ?? result.summary ?? result.text?.slice(0, 240) ?? null
}

function createNormalizationStats(): NormalizationStats {
  return {
    acceptedCount: 0,
    droppedMalformedUrl: 0,
    droppedNonLinkedInHost: 0,
    droppedInvalidLinkedInPath: 0,
    droppedDuplicateCanonicalUrl: 0,
  }
}

function classifyLinkedInUrl(
  input: string,
  pathValidator: (pathname: string) => boolean,
  normalizer: (input: string) => string | null,
): { canonicalUrl?: string; reason?: keyof Omit<NormalizationStats, 'acceptedCount'> } {
  try {
    const url = new URL(input)

    if (!isAllowedLinkedInHostname(url.hostname)) {
      return { reason: 'droppedNonLinkedInHost' }
    }

    if (!pathValidator(url.pathname)) {
      return { reason: 'droppedInvalidLinkedInPath' }
    }

    const canonicalUrl = normalizer(input)
    return canonicalUrl
      ? { canonicalUrl }
      : { reason: 'droppedInvalidLinkedInPath' }
  } catch {
    return { reason: 'droppedMalformedUrl' }
  }
}

function cleanLinkedInTitle(title: string | undefined): string {
  return (title ?? '').replace(/\s*\|\s*LinkedIn$/i, '').trim()
}

function parsePersonTitle(title: string | undefined): {
  name: string
  headline: string | null
  currentCompany: string | null
} {
  const cleaned = cleanLinkedInTitle(title)
  const segments = cleaned
    .split(/\s+-\s+/)
    .map(segment => segment.trim())
    .filter(Boolean)

  if (segments.length === 0) {
    return {
      name: 'Unknown person',
      headline: null,
      currentCompany: null,
    }
  }

  if (segments.length === 1) {
    return {
      name: segments[0],
      headline: null,
      currentCompany: null,
    }
  }

  if (segments.length === 2) {
    return {
      name: segments[0],
      headline: segments[1],
      currentCompany: null,
    }
  }

  return {
    name: segments[0],
    headline: segments.slice(1).join(' - '),
    currentCompany: segments.at(-1) ?? null,
  }
}

function entityProperties(result: ExaSearchResult): Record<string, unknown> {
  return (result.entities?.[0]?.properties as Record<string, unknown> | undefined) ?? {}
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function toCompanyHq(properties: Record<string, unknown>): string | null {
  const headquarters = asRecord(properties.headquarters)

  if (!headquarters) {
    return null
  }

  const city = typeof headquarters.city === 'string' ? headquarters.city : null
  const country = typeof headquarters.country === 'string' ? headquarters.country : null
  return [city, country].filter(Boolean).join(', ') || null
}

function toCompanySizeHint(properties: Record<string, unknown>): string | null {
  const workforce = asRecord(properties.workforce)

  if (!workforce) {
    return null
  }

  const total = typeof workforce.total === 'number' ? workforce.total : null
  return total != null ? `${total} employees` : null
}

export function normalizePeopleResults(query: string, response: ExaSearchResponse) {
  return normalizePeopleResultsWithMeta(query, response).output
}

export function normalizePeopleResultsWithMeta(query: string, response: ExaSearchResponse) {
  const stats = createNormalizationStats()
  const seen = new Set<string>()
  const results = response.results
    .flatMap(result => {
      const classified = classifyLinkedInUrl(
        result.url,
        isLinkedInPersonPath,
        normalizeLinkedInPersonUrl,
      )

      if (!classified.canonicalUrl) {
        if (classified.reason) {
          stats[classified.reason] += 1
        }
        return []
      }

      if (seen.has(classified.canonicalUrl)) {
        stats.droppedDuplicateCanonicalUrl += 1
        return []
      }

      seen.add(classified.canonicalUrl)
      stats.acceptedCount += 1

      const parsed = parsePersonTitle(result.title)

      return [
        {
          name: parsed.name,
          headline: parsed.headline,
          currentCompany: parsed.currentCompany,
          location: null,
          linkedinUrl: classified.canonicalUrl,
          whyMatched: `Matched a LinkedIn-focused people search for "${query}" and passed LinkedIn profile URL validation.`,
          snippet: toSnippet(result),
        },
      ]
    })

  return {
    output: searchPeopleOutputSchema.parse({
      query,
      resultCount: results.length,
      results,
    }),
    stats,
  }
}

export function normalizeCompanyResults(query: string, response: ExaSearchResponse) {
  return normalizeCompanyResultsWithMeta(query, response).output
}

export function normalizeCompanyResultsWithMeta(query: string, response: ExaSearchResponse) {
  const stats = createNormalizationStats()
  const seen = new Set<string>()
  const results = response.results
    .flatMap(result => {
      const classified = classifyLinkedInUrl(
        result.url,
        isLinkedInCompanyPath,
        normalizeLinkedInCompanyUrl,
      )

      if (!classified.canonicalUrl) {
        if (classified.reason) {
          stats[classified.reason] += 1
        }
        return []
      }

      if (seen.has(classified.canonicalUrl)) {
        stats.droppedDuplicateCanonicalUrl += 1
        return []
      }

      seen.add(classified.canonicalUrl)
      stats.acceptedCount += 1

      const properties = entityProperties(result)
      const name =
        typeof properties.name === 'string'
          ? properties.name
          : cleanLinkedInTitle(result.title).split(' - ')[0] || 'Unknown company'

      const description =
        typeof properties.description === 'string'
          ? properties.description
          : toSnippet(result)

      return [
        {
          name,
          linkedinUrl: classified.canonicalUrl,
          description,
          hq: toCompanyHq(properties),
          sizeHint: toCompanySizeHint(properties),
          whyMatched: `Matched a LinkedIn-focused company search for "${query}" and passed LinkedIn company URL validation.`,
          snippet: toSnippet(result),
        },
      ]
    })

  return {
    output: searchCompaniesOutputSchema.parse({
      query,
      resultCount: results.length,
      results,
    }),
    stats,
  }
}
