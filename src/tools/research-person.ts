import { z } from 'zod'
import type { AppConfig } from '../config.js'
import type { ExaClientLike } from '../lib/exa-client.js'
import { NotFoundError } from '../lib/errors.js'
import {
  normalizeLinkedInPersonUrl,
} from '../lib/linkedin-url.js'
import { researchPersonOutputSchema } from '../lib/output.js'
import { runSearchPeople } from './search-people.js'

export const researchPersonInputSchema = {
  linkedinUrl: z.url().optional(),
  name: z.string().optional(),
  company: z.string().optional(),
  title: z.string().optional(),
  location: z.string().optional(),
}

export const researchPersonToolOutputSchema = researchPersonOutputSchema

export type ResearchPersonInput = z.output<z.ZodObject<typeof researchPersonInputSchema>>

function buildResearchPersonQuery(input: ResearchPersonInput): string {
  if (input.linkedinUrl) {
    const normalized = normalizeLinkedInPersonUrl(input.linkedinUrl)
    if (normalized) {
      return normalized
    }
  }

  return [input.name, input.title, input.company, input.location]
    .filter(Boolean)
    .join(', ')
}

export async function runResearchPerson(
  exaClient: ExaClientLike,
  config: Pick<AppConfig, 'defaultResults' | 'maxResults'>,
  input: ResearchPersonInput,
) {
  const query = buildResearchPersonQuery(input)

  if (!query) {
    throw new NotFoundError('Provide a LinkedIn URL or enough person identity fields to resolve a profile')
  }

  const people = await runSearchPeople(exaClient, config, {
    query,
    company: input.company,
    role: input.title,
    location: input.location,
    limit: 1,
  })

  const person = people.results[0]

  if (!person) {
    throw new NotFoundError('No LinkedIn-grounded person match found')
  }

  return researchPersonOutputSchema.parse({
    person,
    groundedOnLinkedIn: true,
    validationNote:
      'Validation here means supporting public LinkedIn evidence was found for the resolved person profile.',
  })
}
