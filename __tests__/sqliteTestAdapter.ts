import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { DatabaseAdapter, SQLiteRunResult } from '../database/types';

export interface TestSqliteHandle {
  adapter: DatabaseAdapter;
  close: () => void;
}

export function createNodeSqliteAdapter(filename: string = ':memory:'): TestSqliteHandle {
  const rawDb = new DatabaseSync(filename);
  rawDb.exec('PRAGMA foreign_keys = ON;');

  const adapter: DatabaseAdapter = {
    async execAsync(source: string): Promise<void> {
      rawDb.exec(source);
    },

    async runAsync(source: string, params: unknown[] = []): Promise<SQLiteRunResult> {
      const stmt = rawDb.prepare(source);
      const info = stmt.run(...(params as SQLInputValue[]));
      return {
        lastInsertRowId: Number(info.lastInsertRowid),
        changes: Number(info.changes),
      };
    },

    async getFirstAsync<T = unknown>(source: string, params: unknown[] = []): Promise<T | null> {
      const stmt = rawDb.prepare(source);
      const row = stmt.get(...(params as SQLInputValue[]));
      return (row as T | undefined) ?? null;
    },

    async getAllAsync<T = unknown>(source: string, params: unknown[] = []): Promise<T[]> {
      const stmt = rawDb.prepare(source);
      const rows = stmt.all(...(params as SQLInputValue[]));
      return rows as T[];
    },

    async withTransactionAsync(task: () => Promise<void>): Promise<void> {
      rawDb.exec('BEGIN IMMEDIATE');
      try {
        await task();
        rawDb.exec('COMMIT');
      } catch (error) {
        rawDb.exec('ROLLBACK');
        throw error;
      }
    },
  };

  return {
    adapter,
    close: () => rawDb.close(),
  };
}
