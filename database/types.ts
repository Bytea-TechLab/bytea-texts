export type TextoStatus = 'Rascunho' | 'Em andamento' | 'Concluído';

export type TextoClasse = 'Anotação' | 'Poema' | 'História' | 'Conto' | 'Outro';

export interface TextoRecord {
  id: number;
  titulo: string;
  conteudo: string;
  classe: string;
  status: string;
  favorito: number;
  arquivado: number;
  excluido: number;
  criado_em: string;
  atualizado_em: string;
}

export interface TextoListItem extends TextoRecord {
  tags_array: string | null;
}

export interface TagRecord {
  id: number;
  nome: string;
}

export interface TextoTagRecord {
  texto_id: number;
  tag_id: number;
}

export interface BackupPayload {
  version?: number;
  exportedAt?: string;
  textos: TextoRecord[];
  tags: TagRecord[];
  textoTags: TextoTagRecord[];
}

export interface CriarTextoMetadata {
  status?: string;
  favorito?: number;
  arquivado?: number;
}

export interface SQLiteRunResult {
  lastInsertRowId: number;
  changes: number;
}

export interface DatabaseAdapter {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: unknown[]): Promise<SQLiteRunResult>;
  getFirstAsync<T = unknown>(source: string, params?: unknown[]): Promise<T | null>;
  getAllAsync<T = unknown>(source: string, params?: unknown[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
