import { describe, expect, it } from 'vitest'
import { createTestConfig } from '../src/config.js'
import type { ExaClientLike } from '../src/lib/exa-client.js'
import { runMapCompanyPeople } from '../src/tools/map-company-people.js'
import { runResearchCompany } from '../src/tools/research-company.js'
import { runResearchPerson } from '../src/tools/research-person.js'
import { runSearchCompanies } from '../src/tools/search-companies.js'
import { runSearchPeople } from '../src/tools/search-people.js'

const fakeExaClient: ExaClientLike = {
  async searchPeople() {
    return {
      results: [
        {
          title: 'Jane Doe - VP Product - Figma | LinkedIn',
          url: 'https://www.linkedin.com/in/jane-doe',
          highlights: ['VP Product at Figma'],
        },
      ],
    }
  },
  async searchCompanies() {
    return {
      results: [
        {
          title: 'Figma | LinkedIn',
          url: 'https://www.linkedin.com/company/figma',
          entities: [
            {
              properties: {
                name: 'Figma',
                description: 'Design platform',
              },
            },
          ],
        },
      ],
    }
  },
}

describe('tool contracts', () => {
  const config = createTestConfig()

  it('search_people returns normalized results', async () => {
    const result = await runSearchPeople(fakeExaClient, config, { query: 'vp product at figma' })
    expect(result.results[0].linkedinUrl).toBe('https://www.linkedin.com/in/jane-doe')
  })

  it('search_companies returns normalized company pages only', async () => {
    const result = await runSearchCompanies(fakeExaClient, config, { query: 'figma' })
    expect(result.results[0].linkedinUrl).toBe('https://www.linkedin.com/company/figma')
  })

  it('map_company_people composes company resolution and people search', async () => {
    const result = await runMapCompanyPeople(fakeExaClient, config, {
      company: 'Figma',
      targetRole: 'Product leadership',
    })

    expect(result.company?.name).toBe('Figma')
    expect(result.people).toHaveLength(1)
  })

  it('research_person stays linkedin-grounded', async () => {
    const result = await runResearchPerson(fakeExaClient, config, {
      linkedinUrl: 'https://www.linkedin.com/in/jane-doe',
    })

    expect(result.groundedOnLinkedIn).toBe(true)
    expect(result.person.linkedinUrl).toContain('linkedin.com/in/')
  })

  it('research_company stays linkedin-grounded', async () => {
    const result = await runResearchCompany(fakeExaClient, config, {
      linkedinUrl: 'https://www.linkedin.com/company/figma',
    })

    expect(result.groundedOnLinkedIn).toBe(true)
    expect(result.company.linkedinUrl).toContain('linkedin.com/company/')
  })
})
