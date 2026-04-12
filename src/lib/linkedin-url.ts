const ALLOWED_LINKEDIN_HOSTS = new Set(['linkedin.com', 'www.linkedin.com'])

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }

  return pathname
}

function isAllowedHost(hostname: string): boolean {
  return ALLOWED_LINKEDIN_HOSTS.has(hostname.toLowerCase())
}

export function isAllowedLinkedInHostname(hostname: string): boolean {
  return isAllowedHost(hostname)
}

export function isLinkedInPersonPath(pathname: string): boolean {
  return /^\/(in|pub)\/[^/?#]+$/i.test(normalizePathname(pathname))
}

export function isLinkedInCompanyPath(pathname: string): boolean {
  return /^\/(company|school|showcase)\/[^/?#]+$/i.test(normalizePathname(pathname))
}

function canonicalizeUrl(url: URL): string {
  const normalized = new URL(url.toString())
  normalized.protocol = 'https:'
  normalized.hostname = 'www.linkedin.com'
  normalized.hash = ''
  normalized.search = ''
  normalized.pathname = normalizePathname(normalized.pathname)
  return normalized.toString()
}

export function normalizeLinkedInUrl(input: string): string | null {
  try {
    const url = new URL(input)

    if (!isAllowedHost(url.hostname)) {
      return null
    }

    return canonicalizeUrl(url)
  } catch {
    return null
  }
}

export function normalizeLinkedInPersonUrl(input: string): string | null {
  const normalized = normalizeLinkedInUrl(input)

  if (!normalized) {
    return null
  }

  const url = new URL(normalized)
  return isLinkedInPersonPath(url.pathname) ? normalized : null
}

export function normalizeLinkedInCompanyUrl(input: string): string | null {
  const normalized = normalizeLinkedInUrl(input)

  if (!normalized) {
    return null
  }

  const url = new URL(normalized)
  return isLinkedInCompanyPath(url.pathname) ? normalized : null
}
