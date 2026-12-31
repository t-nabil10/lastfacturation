/**
 * Local-First Repository Contracts (Phase 2+ Architecture Preparation)
 *
 * All future business modules (Clients, Articles, Factures, Devis,
 * Bons de livraison, Avoirs) will implement these interfaces against a
 * local-first storage engine (e.g. IndexedDB) so customer and financial
 * data remain strictly under the user's control.
 */
export interface EntityRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocalRepository<T extends EntityRecord> {
  list(): Promise<T[]>;
  getById(id: string): Promise<T | null>;
  save(entity: T): Promise<T>;
  remove(id: string): Promise<void>;
  exportAll(): Promise<T[]>;
}
