import { describe, expect, it } from 'vitest'
import {
  isLinkedInCompanyPath,
  isLinkedInPersonPath,
  normalizeLinkedInCompanyUrl,
  normalizeLinkedInPersonUrl,
} from '../src/lib/linkedin-url.js'

describe('linkedin-url policy', () => {
  it('normalizes valid people profile urls', () => {
    expect(
      normalizeLinkedInPersonUrl('https://linkedin.com/in/example-person/?trk=foo'),
    ).toBe('https://www.linkedin.com/in/example-person')
  })

  it('rejects invalid people paths', () => {
    expect(
      normalizeLinkedInPersonUrl('https://www.linkedin.com/company/example-company'),
    ).toBeNull()
  })

  it('normalizes valid company urls', () => {
    expect(
      normalizeLinkedInCompanyUrl('https://linkedin.com/company/example-company/?trk=bar'),
    ).toBe('https://www.linkedin.com/company/example-company')
  })

  it('rejects non-linkedin hosts', () => {
    expect(normalizeLinkedInCompanyUrl('https://example.com/company/foo')).toBeNull()
  })

  it('supports recognized linkedin path classes', () => {
    expect(isLinkedInPersonPath('/in/alice')).toBe(true)
    expect(isLinkedInCompanyPath('/school/mit')).toBe(true)
    expect(isLinkedInCompanyPath('/posts/foo')).toBe(false)
  })
})
