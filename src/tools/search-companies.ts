import { z } from 'zod'
import type { AppConfig } from '../config.js'
import type { ExaClientLike } from '../lib/exa-client.js'
import { clampRequestedLimit } from '../lib/limits.js'
import {
  normalizeCompanyResults,
  normalizeCompanyResultsWithMeta,
  type NormalizationStats,
  searchCompaniesOutputSchema,
} from '../lib/output.js'

export const searchCompaniesInputSchema = {
  query: z.string().min(2),
  industry: z.string().optional(),
  location: z.string().optional(),
  sizeHint: z.string().optional(),
  limit: z.number().int().positive().optional(),
}

export const searchCompaniesToolOutputSchema = searchCompaniesOutputSchema

export type SearchCompaniesInput = z.output<z.ZodObject<typeof searchCompaniesInputSchema>>

export interface SearchCompaniesExecutionMeta {
  effectiveLimit: number
  normalization: NormalizationStats
}

export async function executeSearchCompanies(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: SearchCompaniesInput,
) {
  const effectiveLimit = clampRequestedLimit(input.limit, config)
  const response = await exaClient.searchCompanies({
    query: input.query,
    industry: input.industry,
    location: input.location,
    sizeHint: input.sizeHint,
    limit: effectiveLimit,
  })

  const normalized = normalizeCompanyResultsWithMeta(input.query, response)

  return {
    output: searchCompaniesOutputSchema.parse(normalized.output),
    meta: {
      effectiveLimit,
      normalization: normalized.stats,
    } satisfies SearchCompaniesExecutionMeta,
  }
}

export async function runSearchCompanies(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: SearchCompaniesInput,
) {
  const { output } = await executeSearchCompanies(exaClient, config, input)
  return searchCompaniesOutputSchema.parse(output)
}
