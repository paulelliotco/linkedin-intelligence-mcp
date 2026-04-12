import { z } from 'zod'
import type { AppConfig } from '../config.js'
import type { ExaClientLike } from '../lib/exa-client.js'
import { NotFoundError } from '../lib/errors.js'
import { normalizeLinkedInCompanyUrl } from '../lib/linkedin-url.js'
import { researchCompanyOutputSchema } from '../lib/output.js'
import { runSearchCompanies } from './search-companies.js'

export const researchCompanyInputSchema = {
  linkedinUrl: z.url().optional(),
  name: z.string().optional(),
  domain: z.string().optional(),
  industry: z.string().optional(),
  location: z.string().optional(),
}

export const researchCompanyToolOutputSchema = researchCompanyOutputSchema

export type ResearchCompanyInput = z.output<z.ZodObject<typeof researchCompanyInputSchema>>

function buildResearchCompanyQuery(input: ResearchCompanyInput): string {
  if (input.linkedinUrl) {
    const normalized = normalizeLinkedInCompanyUrl(input.linkedinUrl)
    if (normalized) {
      return normalized
    }
  }

  return [input.name, input.domain, input.industry, input.location]
    .filter(Boolean)
    .join(', ')
}

export async function runResearchCompany(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: ResearchCompanyInput,
) {
  const query = buildResearchCompanyQuery(input)

  if (!query) {
    throw new NotFoundError('Provide a LinkedIn URL or enough company identity fields to resolve a company')
  }

  const companies = await runSearchCompanies(exaClient, config, {
    query,
    industry: input.industry,
    location: input.location,
    limit: 1,
  })

  const company = companies.results[0]

  if (!company) {
    throw new NotFoundError('No LinkedIn-grounded company match found')
  }

  return researchCompanyOutputSchema.parse({
    company,
    groundedOnLinkedIn: true,
    validationNote:
      'Validation here means supporting public LinkedIn evidence was found for the resolved company page.',
  })
}
