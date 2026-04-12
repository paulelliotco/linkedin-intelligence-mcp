import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { AppConfig } from './config.js'
import type { ExaClientLike } from './lib/exa-client.js'
import type { AppLogger } from './lib/log.js'
import { summarizeError, summarizeToolInput } from './lib/log.js'
import { toToolErrorResult } from './lib/errors.js'
import { runMapCompanyPeople, mapCompanyPeopleInputSchema, mapCompanyPeopleToolOutputSchema } from './tools/map-company-people.js'
import { runResearchCompany, researchCompanyInputSchema, researchCompanyToolOutputSchema } from './tools/research-company.js'
import { runResearchPerson, researchPersonInputSchema, researchPersonToolOutputSchema } from './tools/research-person.js'
import { executeSearchCompanies, searchCompaniesInputSchema, searchCompaniesToolOutputSchema } from './tools/search-companies.js'
import { executeSearchPeople, searchPeopleInputSchema, searchPeopleToolOutputSchema } from './tools/search-people.js'
import { toSuccessResult } from './tools/shared.js'

export interface AppServices {
  exaClient: ExaClientLike
}

export function createMcpServer(config: AppConfig, services: AppServices, logger: AppLogger): McpServer {
  const server = new McpServer(
    {
      name: 'linkedin-intelligence-mcp',
      version: '0.1.0',
    },
    { capabilities: { logging: {} } },
  )

  server.registerTool(
    'search_people',
    {
      description:
        'Find likely relevant LinkedIn people profiles using a LinkedIn-focused people search.',
      inputSchema: searchPeopleInputSchema,
      outputSchema: searchPeopleToolOutputSchema,
    },
    async input => {
      const inputSummary = summarizeToolInput(input as Record<string, unknown>)

      try {
        const { output, meta } = await executeSearchPeople(
          services.exaClient,
          config,
          input as z.output<z.ZodObject<typeof searchPeopleInputSchema>>,
        )

        logger.info('tool.completed', {
          toolName: 'search_people',
          input: inputSummary,
          effectiveLimit: meta.effectiveLimit,
          resultCount: output.resultCount,
          normalization: meta.normalization,
        })

        return toSuccessResult(output)
      } catch (error) {
        logger.warn('tool.failed', {
          toolName: 'search_people',
          input: inputSummary,
          ...summarizeError(error),
        })
        return toToolErrorResult(error)
      }
    },
  )

  server.registerTool(
    'search_companies',
    {
      description:
        'Find LinkedIn company pages using a LinkedIn-focused company search with strict company URL filtering.',
      inputSchema: searchCompaniesInputSchema,
      outputSchema: searchCompaniesToolOutputSchema,
    },
    async input => {
      const inputSummary = summarizeToolInput(input as Record<string, unknown>)

      try {
        const { output, meta } = await executeSearchCompanies(
          services.exaClient,
          config,
          input as z.output<z.ZodObject<typeof searchCompaniesInputSchema>>,
        )

        logger.info('tool.completed', {
          toolName: 'search_companies',
          input: inputSummary,
          effectiveLimit: meta.effectiveLimit,
          resultCount: output.resultCount,
          normalization: meta.normalization,
        })

        return toSuccessResult(output)
      } catch (error) {
        logger.warn('tool.failed', {
          toolName: 'search_companies',
          input: inputSummary,
          ...summarizeError(error),
        })
        return toToolErrorResult(error)
      }
    },
  )

  server.registerTool(
    'map_company_people',
    {
      description:
        'Map a company to likely relevant stakeholders by composing company resolution and LinkedIn-grounded people search.',
      inputSchema: mapCompanyPeopleInputSchema,
      outputSchema: mapCompanyPeopleToolOutputSchema,
    },
    async input => {
      const inputSummary = summarizeToolInput(input as Record<string, unknown>)

      try {
        const result = await runMapCompanyPeople(services.exaClient, config, input as z.output<z.ZodObject<typeof mapCompanyPeopleInputSchema>>)
        logger.info('tool.completed', {
          toolName: 'map_company_people',
          input: inputSummary,
          resultCount: result.people.length,
          resolvedCompany: result.company?.linkedinUrl ?? null,
        })
        return toSuccessResult(result)
      } catch (error) {
        logger.warn('tool.failed', {
          toolName: 'map_company_people',
          input: inputSummary,
          ...summarizeError(error),
        })
        return toToolErrorResult(error)
      }
    },
  )

  server.registerTool(
    'research_person',
    {
      description:
        'Validate and summarize a person using only LinkedIn-grounded public profile evidence.',
      inputSchema: researchPersonInputSchema,
      outputSchema: researchPersonToolOutputSchema,
    },
    async input => {
      const inputSummary = summarizeToolInput(input as Record<string, unknown>)

      try {
        const result = await runResearchPerson(services.exaClient, config, input as z.output<z.ZodObject<typeof researchPersonInputSchema>>)
        logger.info('tool.completed', {
          toolName: 'research_person',
          input: inputSummary,
          groundedOnLinkedIn: result.groundedOnLinkedIn,
          resolvedProfile: result.person.linkedinUrl,
        })
        return toSuccessResult(result)
      } catch (error) {
        logger.warn('tool.failed', {
          toolName: 'research_person',
          input: inputSummary,
          ...summarizeError(error),
        })
        return toToolErrorResult(error)
      }
    },
  )

  server.registerTool(
    'research_company',
    {
      description:
        'Validate and summarize a company using only LinkedIn-grounded public company evidence.',
      inputSchema: researchCompanyInputSchema,
      outputSchema: researchCompanyToolOutputSchema,
    },
    async input => {
      const inputSummary = summarizeToolInput(input as Record<string, unknown>)

      try {
        const result = await runResearchCompany(services.exaClient, config, input as z.output<z.ZodObject<typeof researchCompanyInputSchema>>)
        logger.info('tool.completed', {
          toolName: 'research_company',
          input: inputSummary,
          groundedOnLinkedIn: result.groundedOnLinkedIn,
          resolvedCompany: result.company.linkedinUrl,
        })
        return toSuccessResult(result)
      } catch (error) {
        logger.warn('tool.failed', {
          toolName: 'research_company',
          input: inputSummary,
          ...summarizeError(error),
        })
        return toToolErrorResult(error)
      }
    },
  )

  return server
}
