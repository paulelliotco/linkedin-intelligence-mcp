import { z } from 'zod'
import type { AppConfig } from '../config.js'
import type { ExaClientLike } from '../lib/exa-client.js'
import {
  normalizePeopleResults,
  normalizePeopleResultsWithMeta,
  type NormalizationStats,
  searchPeopleOutputSchema,
} from '../lib/output.js'
import { clampRequestedLimit } from '../lib/limits.js'

export const searchPeopleInputSchema = {
  query: z.string().min(2),
  company: z.string().optional(),
  role: z.string().optional(),
  function: z.string().optional(),
  seniority: z.string().optional(),
  location: z.string().optional(),
  limit: z.number().int().positive().optional(),
}

export const searchPeopleToolOutputSchema = searchPeopleOutputSchema

export type SearchPeopleInput = z.output<z.ZodObject<typeof searchPeopleInputSchema>>

export interface SearchPeopleExecutionMeta {
  effectiveLimit: number
  normalization: NormalizationStats
}

export async function executeSearchPeople(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: SearchPeopleInput,
) {
  const effectiveLimit = clampRequestedLimit(input.limit, config)
  const response = await exaClient.searchPeople({
    query: input.query,
    company: input.company,
    role: input.role,
    function: input.function,
    seniority: input.seniority,
    location: input.location,
    limit: effectiveLimit,
  })

  const normalized = normalizePeopleResultsWithMeta(input.query, response)

  return {
    output: searchPeopleOutputSchema.parse(normalized.output),
    meta: {
      effectiveLimit,
      normalization: normalized.stats,
    } satisfies SearchPeopleExecutionMeta,
  }
}

export async function runSearchPeople(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: SearchPeopleInput,
) {
  const { output } = await executeSearchPeople(exaClient, config, input)
  return searchPeopleOutputSchema.parse(output)
}
