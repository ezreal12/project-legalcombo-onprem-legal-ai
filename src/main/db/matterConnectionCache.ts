/** The one capability the cache needs from a connection: the ability to close it. */
export interface OpenConnection {
  close(): void
}

export interface MatterConnectionCacheOptions<T extends OpenConnection> {
  /** Maximum number of connections kept open at once. */
  maxOpen: number
  /** Open (and schema-prepare) a fresh connection for a matterId. */
  open: (matterId: string) => T
}

/**
 * LRU cache of open per-matter connections.
 *
 * Keeps at most `maxOpen` connections alive so file handles (and the cost of
 * re-deriving each matter's key on open) do not accumulate without bound when a
 * user visits many matters — the AC#3 guarantee. Backed by an insertion-ordered
 * `Map`: the first key is the least-recently-used, a `get()` re-inserts to mark
 * most-recently-used, and opening beyond capacity evicts (closes) the LRU entry.
 */
export class MatterConnectionCache<T extends OpenConnection> {
  private readonly connections = new Map<string, T>()

  constructor(private readonly options: MatterConnectionCacheOptions<T>) {
    if (options.maxOpen < 1) {
      throw new Error('MatterConnectionCache maxOpen must be at least 1')
    }
  }

  /** Number of currently open connections. */
  get size(): number {
    return this.connections.size
  }

  /** Whether a connection for this matter is currently cached. */
  has(matterId: string): boolean {
    return this.connections.has(matterId)
  }

  /** Return the open connection for a matter, opening (and possibly evicting) as needed. */
  get(matterId: string): T {
    const existing = this.connections.get(matterId)
    if (existing) {
      // Re-insert to move to the most-recently-used end.
      this.connections.delete(matterId)
      this.connections.set(matterId, existing)
      return existing
    }

    if (this.connections.size >= this.options.maxOpen) {
      this.evictLeastRecentlyUsed()
    }

    const conn = this.options.open(matterId)
    this.connections.set(matterId, conn)
    return conn
  }

  /** Close and forget a specific matter's connection. No-op if not open. */
  evict(matterId: string): void {
    const conn = this.connections.get(matterId)
    if (!conn) return
    conn.close()
    this.connections.delete(matterId)
  }

  /** Close every open connection and empty the cache. */
  dispose(): void {
    for (const conn of this.connections.values()) {
      conn.close()
    }
    this.connections.clear()
  }

  private evictLeastRecentlyUsed(): void {
    const lru = this.connections.keys().next().value
    if (lru !== undefined) this.evict(lru)
  }
}
