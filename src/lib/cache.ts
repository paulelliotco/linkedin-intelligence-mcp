export interface CacheStore<T> {
  get(key: string): T | undefined
  set(key: string, value: T): void
}

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

export class InMemoryTtlCache<T> implements CacheStore<T> {
  private readonly entries = new Map<string, CacheEntry<T>>()

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  get(key: string): T | undefined {
    const entry = this.entries.get(key)

    if (!entry) {
      return undefined
    }

    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key)
      return undefined
    }

    return entry.value
  }

  set(key: string, value: T): void {
    this.entries.set(key, {
      value,
      expiresAt: this.now() + this.ttlMs,
    })
  }
}

export function makeCacheKey(parts: Array<string | number | undefined>): string {
  return parts.filter(part => part != null).join('::')
}
