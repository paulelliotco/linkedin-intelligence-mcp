import { describe, expect, it } from 'vitest'
import {
  normalizeCompanyResults,
  normalizePeopleResults,
} from '../src/lib/output.js'

describe('output normalization', () => {
  it('drops non-linkedin people results and dedupes canonical urls', () => {
    const normalized = normalizePeopleResults('vp product', {
      results: [
        {
          title: 'Jane Doe - VP Product - Figma | LinkedIn',
          url: 'https://linkedin.com/in/jane-doe/?trk=public',
          highlights: ['VP Product at Figma'],
        },
        {
          title: 'Jane Doe - VP Product - Figma | LinkedIn',
          url: 'https://www.linkedin.com/in/jane-doe',
          highlights: ['Duplicate'],
        },
        {
          title: 'Random site',
          url: 'https://example.com/jane',
        },
      ],
    })

    expect(normalized.resultCount).toBe(1)
    expect(normalized.results[0]).toMatchObject({
      name: 'Jane Doe',
      linkedinUrl: 'https://www.linkedin.com/in/jane-doe',
      currentCompany: 'Figma',
    })
  })

  it('drops non-linkedin company results', () => {
    const normalized = normalizeCompanyResults('anthropic', {
      results: [
        {
          title: 'Anthropic | LinkedIn',
          url: 'https://www.linkedin.com/company/anthropic/',
          entities: [
            {
              properties: {
                name: 'Anthropic',
                description: 'AI research company',
                headquarters: { city: 'San Francisco', country: 'United States' },
                workforce: { total: 1200 },
              },
            },
          ],
        },
        {
          title: 'Anthropic official site',
          url: 'https://anthropic.com',
        },
      ],
    })

    expect(normalized.resultCount).toBe(1)
    expect(normalized.results[0]).toMatchObject({
      name: 'Anthropic',
      linkedinUrl: 'https://www.linkedin.com/company/anthropic',
      hq: 'San Francisco, United States',
      sizeHint: '1200 employees',
    })
  })
})
