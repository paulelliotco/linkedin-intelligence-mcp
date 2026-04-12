import { z } from 'zod'
import type { AppConfig } from '../config.js'
import type { ExaClientLike } from '../lib/exa-client.js'
import { mapCompanyPeopleOutputSchema } from '../lib/output.js'
import { runSearchCompanies } from './search-companies.js'
import { runSearchPeople } from './search-people.js'

export const mapCompanyPeopleInputSchema = {
  company: z.string().min(2),
  targetRole: z.string().min(2),
  location: z.string().optional(),
  limit: z.number().int().positive().optional(),
}

export const mapCompanyPeopleToolOutputSchema = mapCompanyPeopleOutputSchema

export type MapCompanyPeopleInput = z.output<z.ZodObject<typeof mapCompanyPeopleInputSchema>>

export async function runMapCompanyPeople(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: MapCompanyPeopleInput,
) {
  const companySearch = await runSearchCompanies(exaClient, config, {
    query: input.company,
    limit: 1,
  })

  const resolvedCompany = companySearch.results[0] ?? null
  const peopleSearch = await runSearchPeople(exaClient, config, {
    query: `${input.targetRole} at ${resolvedCompany?.name ?? input.company}`,
    company: resolvedCompany?.name ?? input.company,
    role: input.targetRole,
    location: input.location,
    limit: input.limit,
  })

  return mapCompanyPeopleOutputSchema.parse({
    companyQuery: input.company,
    targetRole: input.targetRole,
    company: resolvedCompany,
    people: peopleSearch.results,
    mappingNote:
      'Company-to-people mapping is derived from the resolved company plus a constrained LinkedIn-grounded people search.',
  })
}
