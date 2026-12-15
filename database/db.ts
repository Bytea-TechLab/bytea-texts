import type {
  BackupPayload,
  CriarTextoMetadata,
  DatabaseAdapter,
  TagRecord,
  TextoListItem,
  TextoRecord,
  TextoTagRecord,
} from './types';

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

type DatabaseProvider = () => Promise<DatabaseAdapter>;

const defaultDatabaseProvider: DatabaseProvider = async () => {
  // Dynamic require keeps Metro/Expo bundling intact while allowing Node-based SQLite tests
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const SQLite = require('expo-sqlite') as typeof import('expo-sqlite');
  const db = await SQLite.openDatabaseAsync('bytea_textos.db');
  return db as unknown as DatabaseAdapter;
};

let databaseProvider: DatabaseProvider = defaultDatabaseProvider;
let dbInstance: DatabaseAdapter | null = null;
let dbOpeningPromise: Promise<DatabaseAdapter> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueueWrite<T>(operation: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(operation, operation);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function setDatabaseProvider(provider: DatabaseProvider | null): void {
  databaseProvider = provider ?? defaultDatabaseProvider;
  dbInstance = null;
  dbOpeningPromise = null;
  writeQueue = Promise.resolve();
}

export function resetDbInstance(): void {
  dbInstance = null;
  dbOpeningPromise = null;
  writeQueue = Promise.resolve();
}

async function getDb(): Promise<DatabaseAdapter> {
  if (dbInstance) {
    return dbInstance;
  }
  if (!dbOpeningPromise) {
    dbOpeningPromise = databaseProvider()
      .then((instance) => {
        dbInstance = instance;
        return instance;
      })
      .finally(() => {
        dbOpeningPromise = null;
      });
  }
  return dbOpeningPromise;
}

export async function initDB(): Promise<boolean> {
  try {
    const db = await getDb();

    await db.execAsync(`
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS Textos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT,
        conteudo TEXT,
        classe TEXT NOT NULL,
        status TEXT DEFAULT 'Rascunho',
        favorito INTEGER DEFAULT 0,
        arquivado INTEGER DEFAULT 0,
        excluido INTEGER DEFAULT 0,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
        atualizado_em DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS Tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT UNIQUE
      );

      CREATE TABLE IF NOT EXISTS TextoTags (
        texto_id INTEGER,
        tag_id INTEGER,
        FOREIGN KEY(texto_id) REFERENCES Textos(id) ON DELETE CASCADE,
        FOREIGN KEY(tag_id) REFERENCES Tags(id) ON DELETE CASCADE
      );
    `);

    const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(Textos)');
    const hasExcluido = columns.some((col) => col.name === 'excluido');
    if (!hasExcluido) {
      await db.execAsync('ALTER TABLE Textos ADD COLUMN excluido INTEGER DEFAULT 0;');
    }

    await db.execAsync(`
      CREATE INDEX IF NOT EXISTS idx_textos_estado_atualizado
        ON Textos (excluido, arquivado, atualizado_em DESC, id DESC);
      CREATE INDEX IF NOT EXISTS idx_textos_classe
        ON Textos (classe);
      CREATE INDEX IF NOT EXISTS idx_textotags_texto
        ON TextoTags (texto_id);
      CREATE INDEX IF NOT EXISTS idx_textotags_tag
        ON TextoTags (tag_id);
    `);

    return true;
  } catch (error) {
    console.error('Erro crítico na inicialização do DB:', error);
    return false;
  }
}

export async function criarTexto(
  titulo: string,
  conteudo: string,
  classe: string,
  metadata?: CriarTextoMetadata
): Promise<number> {
  const safeClasse = classe && classe.trim() ? classe.trim() : 'Anotação';
  const status = metadata?.status && metadata.status.trim() ? metadata.status.trim() : 'Rascunho';
  const favorito = metadata?.favorito ? 1 : 0;
  const arquivado = metadata?.arquivado ? 1 : 0;

  return enqueueWrite(async () => {
    const db = await getDb();
    const result = await db.runAsync(
      'INSERT INTO Textos (titulo, conteudo, classe, status, favorito, arquivado) VALUES (?, ?, ?, ?, ?, ?)',
      [titulo ?? '', conteudo ?? '', safeClasse, status, favorito, arquivado]
    );
    return result.lastInsertRowId;
  });
}

export async function atualizarTexto(
  id: number,
  titulo: string,
  conteudo: string,
  classe: string,
  status: string,
  favorito: number,
  arquivado: number
): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) {
    return false;
  }

  const safeClasse = classe && classe.trim() ? classe.trim() : 'Anotação';
  const safeStatus = status && status.trim() ? status.trim() : 'Rascunho';

  return enqueueWrite(async () => {
    const db = await getDb();
    const result = await db.runAsync(
      'UPDATE Textos SET titulo = ?, conteudo = ?, classe = ?, status = ?, favorito = ?, arquivado = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?',
      [titulo ?? '', conteudo ?? '', safeClasse, safeStatus, favorito ? 1 : 0, arquivado ? 1 : 0, id]
    );
    return result.changes > 0;
  });
}

export async function deletarTexto(id: number): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) {
    return false;
  }
  return enqueueWrite(async () => {
    const db = await getDb();
    const result = await db.runAsync('DELETE FROM Textos WHERE id = ?', [id]);
    return result.changes > 0;
  });
}

export async function getTextoPorId(id: number): Promise<TextoRecord | null> {
  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }
  try {
    const db = await getDb();
    return await db.getFirstAsync<TextoRecord>('SELECT * FROM Textos WHERE id = ?', [id]);
  } catch (error) {
    console.error('Erro ao buscar texto por ID:', error);
    return null;
  }
}

export async function buscarTodosTextos(): Promise<TextoListItem[]> {
  try {
    const db = await getDb();
    return await db.getAllAsync<TextoListItem>(`
      SELECT Textos.*, GROUP_CONCAT(Tags.nome) as tags_array
      FROM Textos
      LEFT JOIN TextoTags ON Textos.id = TextoTags.texto_id
      LEFT JOIN Tags ON TextoTags.tag_id = Tags.id
      GROUP BY Textos.id
      ORDER BY Textos.atualizado_em DESC, Textos.id DESC
    `);
  } catch (error) {
    console.error('Erro ao buscar textos:', error);
    return [];
  }
}

export async function buscarTextosPaginados(
  limit: number = 50,
  offset: number = 0
): Promise<TextoListItem[]> {
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 50;
  const safeOffset = Number.isInteger(offset) && offset >= 0 ? offset : 0;
  try {
    const db = await getDb();
    return await db.getAllAsync<TextoListItem>(
      `
      SELECT Textos.*, GROUP_CONCAT(Tags.nome) as tags_array
      FROM Textos
      LEFT JOIN TextoTags ON Textos.id = TextoTags.texto_id
      LEFT JOIN Tags ON TextoTags.tag_id = Tags.id
      GROUP BY Textos.id
      ORDER BY Textos.atualizado_em DESC, Textos.id DESC
      LIMIT ? OFFSET ?
    `,
      [safeLimit, safeOffset]
    );
  } catch (error) {
    console.error('Erro ao buscar textos paginados:', error);
    return [];
  }
}

export async function atualizarTags(textoId: number, tagsString: string): Promise<boolean> {
  if (!Number.isInteger(textoId) || textoId <= 0) {
    return false;
  }

  const normalizedTags = Array.from(
    new Set(
      (tagsString || '')
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t.length > 0)
    )
  );

  return enqueueWrite(async () => {
    const db = await getDb();
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM Textos WHERE id = ?',
      [textoId]
    );
    if (!existing) {
      return false;
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM TextoTags WHERE texto_id = ?', [textoId]);

      for (const tag of normalizedTags) {
        await db.runAsync('INSERT OR IGNORE INTO Tags (nome) VALUES (?)', [tag]);
        const tagRow = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM Tags WHERE nome = ?',
          [tag]
        );
        if (tagRow) {
          await db.runAsync('INSERT INTO TextoTags (texto_id, tag_id) VALUES (?, ?)', [
            textoId,
            tagRow.id,
          ]);
        }
      }
    });

    return true;
  });
}

export async function alternarLixeira(id: number, excluido: number): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) {
    return false;
  }
  return enqueueWrite(async () => {
    const db = await getDb();
    const result = await db.runAsync(
      'UPDATE Textos SET excluido = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?',
      [excluido ? 1 : 0, id]
    );
    return result.changes > 0;
  });
}

export async function getTagsDoTexto(textoId: number): Promise<string> {
  if (!Number.isInteger(textoId) || textoId <= 0) {
    return '';
  }
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<{ nome: string }>(
      `
      SELECT Tags.nome FROM Tags
      JOIN TextoTags ON Tags.id = TextoTags.tag_id
      WHERE TextoTags.texto_id = ?
      ORDER BY Tags.nome ASC
    `,
      [textoId]
    );
    return rows.map((r) => r.nome).join(', ');
  } catch (error) {
    console.error('Erro ao buscar tags do texto:', error);
    return '';
  }
}

export async function exportarDadosJSON(): Promise<string> {
  const db = await getDb();
  const textos = await db.getAllAsync<TextoRecord>('SELECT * FROM Textos ORDER BY id ASC');
  const tags = await db.getAllAsync<TagRecord>('SELECT * FROM Tags ORDER BY id ASC');
  const textoTags = await db.getAllAsync<TextoTagRecord>('SELECT * FROM TextoTags');
  const payload: BackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    textos,
    tags,
    textoTags,
  };
  return JSON.stringify(payload);
}

interface ValidatedBackup {
  textos: TextoRecord[];
  tags: TagRecord[];
  textoTags: TextoTagRecord[];
}

function toFlag(value: unknown, fieldName: string, index: number): number {
  if (value === undefined || value === null) return 0;
  if (value === 0 || value === false) return 0;
  if (value === 1 || value === true) return 1;
  throw new BackupValidationError(
    `Backup inválido: campo "${fieldName}" no texto #${index + 1} possui valor inválido.`
  );
}

export function validarBackupJSON(jsonString: string): ValidatedBackup {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    throw new BackupValidationError('Arquivo de backup vazio ou ilegível.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new BackupValidationError('Arquivo JSON inválido ou corrompido.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BackupValidationError('Estrutura de backup inválida.');
  }

  const raw = parsed as Record<string, unknown>;
  if (!Array.isArray(raw.textos)) {
    throw new BackupValidationError('Arquivo de backup inválido: lista de textos ausente.');
  }

  const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const textoIds = new Set<number>();
  const textos: TextoRecord[] = raw.textos.map((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new BackupValidationError(`Backup inválido: texto #${idx + 1} malformado.`);
    }
    const row = item as Record<string, unknown>;

    if (typeof row.id !== 'number' || !Number.isInteger(row.id) || row.id <= 0) {
      throw new BackupValidationError(`Backup inválido: ID inválido no texto #${idx + 1}.`);
    }
    if (textoIds.has(row.id)) {
      throw new BackupValidationError(
        `Backup inválido: registro duplicado detectado (texto ID ${row.id}).`
      );
    }
    textoIds.add(row.id);

    if (row.titulo !== null && row.titulo !== undefined && typeof row.titulo !== 'string') {
      throw new BackupValidationError(`Backup inválido: título inválido no texto #${idx + 1}.`);
    }
    if (row.conteudo !== null && row.conteudo !== undefined && typeof row.conteudo !== 'string') {
      throw new BackupValidationError(`Backup inválido: conteúdo inválido no texto #${idx + 1}.`);
    }
    if (typeof row.classe !== 'string' || !row.classe.trim()) {
      throw new BackupValidationError(`Backup inválido: classe ausente no texto #${idx + 1}.`);
    }
    if (row.status !== null && row.status !== undefined && typeof row.status !== 'string') {
      throw new BackupValidationError(`Backup inválido: status inválido no texto #${idx + 1}.`);
    }

    return {
      id: row.id,
      titulo: typeof row.titulo === 'string' ? row.titulo : '',
      conteudo: typeof row.conteudo === 'string' ? row.conteudo : '',
      classe: row.classe.trim(),
      status: typeof row.status === 'string' && row.status.trim() ? row.status.trim() : 'Rascunho',
      favorito: toFlag(row.favorito, 'favorito', idx),
      arquivado: toFlag(row.arquivado, 'arquivado', idx),
      excluido: toFlag(row.excluido, 'excluido', idx),
      criado_em: typeof row.criado_em === 'string' && row.criado_em ? row.criado_em : nowIso,
      atualizado_em:
        typeof row.atualizado_em === 'string' && row.atualizado_em ? row.atualizado_em : nowIso,
    };
  });

  const tags: TagRecord[] = [];
  const tagIds = new Set<number>();
  const tagNames = new Set<string>();

  if (raw.tags !== undefined) {
    if (!Array.isArray(raw.tags)) {
      throw new BackupValidationError('Backup inválido: lista de tags malformada.');
    }
    for (let i = 0; i < raw.tags.length; i++) {
      const item = raw.tags[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new BackupValidationError(`Backup inválido: tag #${i + 1} malformada.`);
      }
      const row = item as Record<string, unknown>;
      if (typeof row.id !== 'number' || !Number.isInteger(row.id) || row.id <= 0) {
        throw new BackupValidationError(`Backup inválido: ID inválido na tag #${i + 1}.`);
      }
      if (typeof row.nome !== 'string' || !row.nome.trim()) {
        throw new BackupValidationError(`Backup inválido: nome inválido na tag #${i + 1}.`);
      }
      const normalizedName = row.nome.trim().toLowerCase();
      if (tagIds.has(row.id) || tagNames.has(normalizedName)) {
        throw new BackupValidationError(
          `Backup inválido: tag duplicada detectada ("${normalizedName}").`
        );
      }
      tagIds.add(row.id);
      tagNames.add(normalizedName);
      tags.push({ id: row.id, nome: normalizedName });
    }
  }

  const textoTags: TextoTagRecord[] = [];
  const seenPairs = new Set<string>();

  if (raw.textoTags !== undefined) {
    if (!Array.isArray(raw.textoTags)) {
      throw new BackupValidationError('Backup inválido: vínculos textoTags malformados.');
    }
    for (let i = 0; i < raw.textoTags.length; i++) {
      const item = raw.textoTags[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new BackupValidationError(`Backup inválido: vínculo #${i + 1} malformado.`);
      }
      const row = item as Record<string, unknown>;
      if (
        typeof row.texto_id !== 'number' ||
        !Number.isInteger(row.texto_id) ||
        typeof row.tag_id !== 'number' ||
        !Number.isInteger(row.tag_id)
      ) {
        throw new BackupValidationError(`Backup inválido: IDs inválidos no vínculo #${i + 1}.`);
      }
      if (!textoIds.has(row.texto_id) || !tagIds.has(row.tag_id)) {
        throw new BackupValidationError(
          `Backup inválido: vínculo #${i + 1} referencia texto ou tag inexistente.`
        );
      }
      const pairKey = `${row.texto_id}:${row.tag_id}`;
      if (!seenPairs.has(pairKey)) {
        seenPairs.add(pairKey);
        textoTags.push({ texto_id: row.texto_id, tag_id: row.tag_id });
      }
    }
  }

  return { textos, tags, textoTags };
}

export async function importarDadosJSON(jsonString: string): Promise<void> {
  const validated = validarBackupJSON(jsonString);

  return enqueueWrite(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM TextoTags');
      await db.runAsync('DELETE FROM Tags');
      await db.runAsync('DELETE FROM Textos');

      for (const t of validated.textos) {
        await db.runAsync(
          'INSERT INTO Textos (id, titulo, conteudo, classe, status, favorito, arquivado, excluido, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            t.id,
            t.titulo,
            t.conteudo,
            t.classe,
            t.status,
            t.favorito,
            t.arquivado,
            t.excluido,
            t.criado_em,
            t.atualizado_em,
          ]
        );
      }

      for (const tag of validated.tags) {
        await db.runAsync('INSERT INTO Tags (id, nome) VALUES (?, ?)', [tag.id, tag.nome]);
      }

      for (const tt of validated.textoTags) {
        await db.runAsync('INSERT INTO TextoTags (texto_id, tag_id) VALUES (?, ?)', [
          tt.texto_id,
          tt.tag_id,
        ]);
      }
    });
  });
}
