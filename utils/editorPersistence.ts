import { atualizarTags, atualizarTexto, criarTexto } from '../database/db';
import { sanitizeHtml } from './sanitizer';

export interface EditorDocumentState {
  currentId: number | null;
  titulo: string;
  conteudo: string;
  classe: string;
  statusDoc: string;
  isFavorito: boolean;
  isArquivado: boolean;
  isExcluido: boolean;
  tagsInput: string;
  carregandoDados: boolean;
}

export interface EditorPersistenceCallbacks {
  onCreated?: (novoId: number) => void;
  onError?: (error: unknown) => void;
}

/**
 * Serializes persistence operations for an editor session to prevent:
 * - Duplicate INSERTs when multiple save triggers fire before currentId commits
 * - Lost updates when navigating away mid-save
 * - Updates against deleted or not-yet-loaded records
 */
export class EditorPersistenceController {
  private inFlight: Promise<number | null> | null = null;
  private pendingSnapshot: EditorDocumentState | null = null;
  private resolvedId: number | null;
  private callbacks: EditorPersistenceCallbacks;

  constructor(initialId: number | null, callbacks: EditorPersistenceCallbacks = {}) {
    this.resolvedId = initialId;
    this.callbacks = callbacks;
  }

  public getId(): number | null {
    return this.resolvedId;
  }

  public setId(id: number | null): void {
    this.resolvedId = id;
  }

  public save(snapshot: EditorDocumentState): Promise<number | null> {
    if (snapshot.carregandoDados || snapshot.isExcluido) {
      return this.inFlight ?? Promise.resolve(this.resolvedId);
    }

    const effectiveId = this.resolvedId ?? snapshot.currentId;
    if (!snapshot.titulo.trim() && !snapshot.conteudo.trim() && !effectiveId) {
      return this.inFlight ?? Promise.resolve(null);
    }

    if (this.inFlight) {
      this.pendingSnapshot = { ...snapshot, currentId: effectiveId };
      return this.inFlight;
    }

    this.inFlight = this.runSaveLoop({ ...snapshot, currentId: effectiveId });
    return this.inFlight;
  }

  public async flush(latestSnapshot?: EditorDocumentState): Promise<number | null> {
    if (latestSnapshot) {
      await this.save(latestSnapshot);
    }
    if (this.inFlight) {
      await this.inFlight;
    }
    return this.resolvedId;
  }

  private async runSaveLoop(initialSnapshot: EditorDocumentState): Promise<number | null> {
    let current: EditorDocumentState | null = initialSnapshot;
    try {
      while (current) {
        const snapshot = current;
        current = null;

        if (!snapshot.carregandoDados && !snapshot.isExcluido) {
          const idToUse = this.resolvedId ?? snapshot.currentId;
          const sanitizedConteudo = sanitizeHtml(snapshot.conteudo);

          if (idToUse !== null) {
            await atualizarTexto(
              idToUse,
              snapshot.titulo,
              sanitizedConteudo,
              snapshot.classe,
              snapshot.statusDoc,
              snapshot.isFavorito ? 1 : 0,
              snapshot.isArquivado ? 1 : 0
            );
            await atualizarTags(idToUse, snapshot.tagsInput);
          } else if (snapshot.titulo.trim() || sanitizedConteudo.trim()) {
            const novoId = await criarTexto(snapshot.titulo, sanitizedConteudo, snapshot.classe, {
              status: snapshot.statusDoc,
              favorito: snapshot.isFavorito ? 1 : 0,
              arquivado: snapshot.isArquivado ? 1 : 0,
            });
            this.resolvedId = novoId;
            await atualizarTags(novoId, snapshot.tagsInput);
            this.callbacks.onCreated?.(novoId);
          }
        }

        if (this.pendingSnapshot) {
          current = this.pendingSnapshot;
          this.pendingSnapshot = null;
        }
      }
      return this.resolvedId;
    } catch (error) {
      this.callbacks.onError?.(error);
      throw error;
    } finally {
      this.inFlight = null;
    }
  }
}
