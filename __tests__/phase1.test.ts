import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  alternarLixeira,
  atualizarTags,
  atualizarTexto,
  BackupValidationError,
  buscarTodosTextos,
  criarTexto,
  deletarTexto,
  exportarDadosJSON,
  getTagsDoTexto,
  getTextoPorId,
  importarDadosJSON,
  initDB,
  resetDbInstance,
  setDatabaseProvider,
} from '../database/db';
import { EditorPersistenceController, type EditorDocumentState } from '../utils/editorPersistence';
import { buildPdfHtml, escapeHtml, sanitizeHtml, stripHtmlToPlainText } from '../utils/sanitizer';
import { createNodeSqliteAdapter, type TestSqliteHandle } from './sqliteTestAdapter';

async function setupMemoryDb(): Promise<TestSqliteHandle> {
  const handle = createNodeSqliteAdapter(':memory:');
  setDatabaseProvider(async () => handle.adapter);
  const ready = await initDB();
  assert.equal(ready, true, 'initDB deve retornar true');
  return handle;
}

function makeEditorState(overrides: Partial<EditorDocumentState> = {}): EditorDocumentState {
  return {
    currentId: null,
    titulo: 'Novo Texto',
    conteudo: '<p>Conteúdo inicial</p>',
    classe: 'Poema',
    statusDoc: 'Rascunho',
    isFavorito: false,
    isArquivado: false,
    isExcluido: false,
    tagsInput: '',
    carregandoDados: false,
    ...overrides,
  };
}

test('1. Criar documento persistindo todos os metadados', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Meu Poema', '<p>Verso 1</p>', 'Poema', {
      status: 'Em andamento',
      favorito: 1,
      arquivado: 1,
    });
    await atualizarTags(id, 'poesia, noite, poesia');

    const saved = await getTextoPorId(id);
    assert.ok(saved);
    assert.equal(saved.titulo, 'Meu Poema');
    assert.equal(saved.conteudo, '<p>Verso 1</p>');
    assert.equal(saved.classe, 'Poema');
    assert.equal(saved.status, 'Em andamento');
    assert.equal(saved.favorito, 1);
    assert.equal(saved.arquivado, 1);
    assert.equal(saved.excluido, 0);

    const tags = await getTagsDoTexto(id);
    assert.equal(tags, 'noite, poesia');
  } finally {
    handle.close();
  }
});

test('2. Editar documento existente e rejeitar atualização de registro inexistente', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Original', '<p>A</p>', 'Anotação');
    const updated = await atualizarTexto(id, 'Editado', '<p>B</p>', 'Conto', 'Concluído', 1, 0);
    assert.equal(updated, true);

    const saved = await getTextoPorId(id);
    assert.ok(saved);
    assert.equal(saved.titulo, 'Editado');
    assert.equal(saved.conteudo, '<p>B</p>');
    assert.equal(saved.classe, 'Conto');
    assert.equal(saved.status, 'Concluído');
    assert.equal(saved.favorito, 1);

    const nonExistentUpdate = await atualizarTexto(999999, 'X', 'Y', 'Outro', 'Rascunho', 0, 0);
    assert.equal(nonExistentUpdate, false);
  } finally {
    handle.close();
  }
});

test('3. Salvar automaticamente via controlador de persistência sem duplicar registros', async () => {
  const handle = await setupMemoryDb();
  try {
    const createdIds: number[] = [];
    const controller = new EditorPersistenceController(null, {
      onCreated: (id) => createdIds.push(id),
    });

    const p1 = controller.save(
      makeEditorState({
        titulo: 'Rascunho Auto',
        conteudo: '<p>Parágrafo 1</p>',
        statusDoc: 'Em andamento',
        isFavorito: true,
        tagsInput: 'auto, teste',
      })
    );
    const p2 = controller.save(
      makeEditorState({
        titulo: 'Rascunho Auto Atualizado',
        conteudo: '<p>Parágrafo 1 e 2</p>',
        statusDoc: 'Concluído',
        isFavorito: true,
        tagsInput: 'auto, final',
      })
    );

    await Promise.all([p1, p2]);
    await controller.flush();

    const todos = await buscarTodosTextos();
    assert.equal(todos.length, 1, 'Não deve criar registros duplicados');
    assert.equal(createdIds.length, 1);
    assert.equal(todos[0].titulo, 'Rascunho Auto Atualizado');
    assert.equal(todos[0].status, 'Concluído');
    assert.equal(todos[0].favorito, 1);
  } finally {
    handle.close();
  }
});

test('4. Navegar durante o salvamento (flush garante persistência da última edição)', async () => {
  const handle = await setupMemoryDb();
  try {
    const controller = new EditorPersistenceController(null);

    const firstSave = controller.save(
      makeEditorState({
        titulo: 'Antes de sair',
        conteudo: '<p>Parte 1</p>',
      })
    );

    // Simula usuário alterando texto e tocando em Voltar enquanto o primeiro save está em andamento
    const finalId = await controller.flush(
      makeEditorState({
        titulo: 'Versão final antes de navegar',
        conteudo: '<p>Parte 1 + Parte 2</p>',
        statusDoc: 'Concluído',
      })
    );
    await firstSave;

    assert.ok(finalId);
    const persisted = await getTextoPorId(finalId);
    assert.ok(persisted);
    assert.equal(persisted.titulo, 'Versão final antes de navegar');
    assert.equal(persisted.conteudo, '<p>Parte 1 + Parte 2</p>');
    assert.equal(persisted.status, 'Concluído');
  } finally {
    handle.close();
  }
});

test('5. Criar documentos simultaneamente mantendo integridade e IDs distintos', async () => {
  const handle = await setupMemoryDb();
  try {
    const ids = await Promise.all([
      criarTexto('Doc 1', '<p>1</p>', 'Conto'),
      criarTexto('Doc 2', '<p>2</p>', 'Poema'),
      criarTexto('Doc 3', '<p>3</p>', 'História'),
      criarTexto('Doc 4', '<p>4</p>', 'Anotação'),
      criarTexto('Doc 5', '<p>5</p>', 'Outro'),
    ]);

    assert.equal(new Set(ids).size, 5);
    const todos = await buscarTodosTextos();
    assert.equal(todos.length, 5);
  } finally {
    handle.close();
  }
});

test('6. Favoritar e desfavoritar documento', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Favorito Teste', '<p>Texto</p>', 'Poema');
    await atualizarTexto(id, 'Favorito Teste', '<p>Texto</p>', 'Poema', 'Rascunho', 1, 0);
    assert.equal((await getTextoPorId(id))?.favorito, 1);

    await atualizarTexto(id, 'Favorito Teste', '<p>Texto</p>', 'Poema', 'Rascunho', 0, 0);
    assert.equal((await getTextoPorId(id))?.favorito, 0);
  } finally {
    handle.close();
  }
});

test('7. Arquivar e desarquivar documento', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Arquivo Teste', '<p>Texto</p>', 'História');
    await atualizarTexto(id, 'Arquivo Teste', '<p>Texto</p>', 'História', 'Rascunho', 0, 1);
    assert.equal((await getTextoPorId(id))?.arquivado, 1);

    await atualizarTexto(id, 'Arquivo Teste', '<p>Texto</p>', 'História', 'Rascunho', 0, 0);
    assert.equal((await getTextoPorId(id))?.arquivado, 0);
  } finally {
    handle.close();
  }
});

test('8. Excluir (mover para lixeira) e restaurar documento', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Lixeira Teste', '<p>Texto</p>', 'Conto');
    assert.equal(await alternarLixeira(id, 1), true);
    assert.equal((await getTextoPorId(id))?.excluido, 1);

    assert.equal(await alternarLixeira(id, 0), true);
    assert.equal((await getTextoPorId(id))?.excluido, 0);
  } finally {
    handle.close();
  }
});

test('9. Excluir definitivamente documento e limpar vínculos de tags', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Definitivo', '<p>Apagar</p>', 'Anotação');
    await atualizarTags(id, 'temporario');
    assert.equal(await getTagsDoTexto(id), 'temporario');

    assert.equal(await deletarTexto(id), true);
    assert.equal(await getTextoPorId(id), null);
    assert.equal(await getTagsDoTexto(id), '');
    assert.equal(await deletarTexto(id), false);
  } finally {
    handle.close();
  }
});

test('10. Exportar backup JSON com textos, tags e vínculos', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Backup Doc', '<p>Conteúdo</p>', 'Conto', {
      status: 'Concluído',
      favorito: 1,
    });
    await atualizarTags(id, 'ficcao, premiado');

    const json = await exportarDadosJSON();
    const parsed = JSON.parse(json);

    assert.equal(parsed.version, 2);
    assert.equal(parsed.textos.length, 1);
    assert.equal(parsed.tags.length, 2);
    assert.equal(parsed.textoTags.length, 2);
    assert.equal(parsed.textos[0].titulo, 'Backup Doc');
  } finally {
    handle.close();
  }
});

test('11. Importar backup válido (incluindo compatibilidade com formato legado v1)', async () => {
  const handle = await setupMemoryDb();
  try {
    await criarTexto('Antigo', '<p>Será substituído</p>', 'Outro');

    const legacyV1Backup = JSON.stringify({
      textos: [
        {
          id: 10,
          titulo: 'Legado V1',
          conteudo: '<p>Texto restaurado</p>',
          classe: 'Poema',
          status: 'Concluído',
          favorito: 1,
          arquivado: 0,
          criado_em: '2026-01-01 10:00:00',
          atualizado_em: '2026-01-02 10:00:00',
        },
      ],
      tags: [{ id: 1, nome: 'classico' }],
      textoTags: [{ texto_id: 10, tag_id: 1 }],
    });

    await importarDadosJSON(legacyV1Backup);
    const todos = await buscarTodosTextos();
    assert.equal(todos.length, 1);
    assert.equal(todos[0].id, 10);
    assert.equal(todos[0].titulo, 'Legado V1');
    assert.equal(todos[0].excluido, 0);
    assert.equal(await getTagsDoTexto(10), 'classico');
  } finally {
    handle.close();
  }
});

test('12. Importar JSON inválido ou corrompido sem perder dados existentes', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Intacto', '<p>Dados importantes</p>', 'História');

    await assert.rejects(() => importarDadosJSON('{json-corrompido'), BackupValidationError);
    await assert.rejects(() => importarDadosJSON('{"foo": "bar"}'), BackupValidationError);
    await assert.rejects(
      () =>
        importarDadosJSON(
          JSON.stringify({
            textos: [{ id: 1, titulo: 'Sem classe', conteudo: '', classe: '' }],
          })
        ),
      BackupValidationError
    );

    const preservado = await getTextoPorId(id);
    assert.ok(preservado);
    assert.equal(preservado.titulo, 'Intacto');
  } finally {
    handle.close();
  }
});

test('13. Importar backup com registros duplicados preserva integridade e não perde dados', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto('Original Seguro', '<p>Preservado</p>', 'Conto');

    const duplicatedTextsBackup = JSON.stringify({
      textos: [
        { id: 5, titulo: 'A', conteudo: '<p>1</p>', classe: 'Conto' },
        { id: 5, titulo: 'B', conteudo: '<p>2</p>', classe: 'Conto' },
      ],
      tags: [],
      textoTags: [],
    });

    await assert.rejects(() => importarDadosJSON(duplicatedTextsBackup), BackupValidationError);

    // Biblioteca anterior deve permanecer intacta
    const todos = await buscarTodosTextos();
    assert.equal(todos.length, 1);
    assert.equal(todos[0].id, id);
    assert.equal(todos[0].titulo, 'Original Seguro');

    // Vínculos textoTags duplicados num backup válido são deduplicados com segurança
    const duplicatedLinksBackup = JSON.stringify({
      textos: [{ id: 7, titulo: 'Com Tags', conteudo: '<p>Ok</p>', classe: 'Poema' }],
      tags: [{ id: 2, nome: 'lirico' }],
      textoTags: [
        { texto_id: 7, tag_id: 2 },
        { texto_id: 7, tag_id: 2 },
      ],
    });

    await importarDadosJSON(duplicatedLinksBackup);
    assert.equal(await getTagsDoTexto(7), 'lirico');
  } finally {
    handle.close();
  }
});

test('14. Recuperar estado após reinicialização completa do banco em disco', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bytea-texts-test-'));
  const dbPath = path.join(tmpDir, 'bytea_restart.db');

  let handle1: TestSqliteHandle | null = null;
  let handle2: TestSqliteHandle | null = null;

  try {
    handle1 = createNodeSqliteAdapter(dbPath);
    setDatabaseProvider(async () => handle1!.adapter);
    assert.equal(await initDB(), true);

    const id = await criarTexto('Persistido em Disco', '<p>Sobrevive ao restart</p>', 'História', {
      status: 'Concluído',
      favorito: 1,
    });
    await atualizarTags(id, 'persistencia');

    // Simula encerramento do app
    handle1.close();
    handle1 = null;
    resetDbInstance();

    // Simula reabertura do app
    handle2 = createNodeSqliteAdapter(dbPath);
    setDatabaseProvider(async () => handle2!.adapter);
    assert.equal(await initDB(), true);

    const recuperado = await getTextoPorId(id);
    assert.ok(recuperado);
    assert.equal(recuperado.titulo, 'Persistido em Disco');
    assert.equal(recuperado.conteudo, '<p>Sobrevive ao restart</p>');
    assert.equal(recuperado.status, 'Concluído');
    assert.equal(recuperado.favorito, 1);
    assert.equal(await getTagsDoTexto(id), 'persistencia');
  } finally {
    handle1?.close();
    handle2?.close();
    resetDbInstance();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('15. Preservar acentos, caracteres especiais, UTF-8 e sanitizar HTML/PDF', async () => {
  const handle = await setupMemoryDb();
  try {
    const tituloEspecial = 'Ação & Coração — "Épico" <script>alert(1)</script> 🚀';
    const conteudoEspecial =
      '<p>Às vezes, o <b>coração</b> canta em português: ç, á, é, í, ó, ú, ã, õ, ü, €.</p><script>evil()</script><img src="x" onerror="alert(2)">';

    const id = await criarTexto(tituloEspecial, sanitizeHtml(conteudoEspecial), 'Poema');
    await atualizarTags(id, 'poético, coração');

    const backup = await exportarDadosJSON();
    await deletarTexto(id);
    assert.equal((await buscarTodosTextos()).length, 0);

    await importarDadosJSON(backup);
    const restaurado = await getTextoPorId(id);
    assert.ok(restaurado);
    assert.equal(restaurado.titulo, tituloEspecial);
    assert.ok(restaurado.conteudo.includes('coração'));
    assert.ok(!restaurado.conteudo.includes('<script'));
    assert.ok(!restaurado.conteudo.includes('onerror='));
    assert.equal(await getTagsDoTexto(id), 'coração, poético');

    const pdfHtml = buildPdfHtml(restaurado.titulo, restaurado.conteudo);
    assert.ok(pdfHtml.includes('<meta charset="UTF-8" />'));
    assert.ok(pdfHtml.includes(escapeHtml(tituloEspecial)));
    assert.ok(!pdfHtml.includes('<script>alert(1)</script>'));

    const textoLimpo = stripHtmlToPlainText(restaurado.conteudo);
    assert.ok(textoLimpo.includes('Às vezes, o coração canta em português: ç, á, é, í, ó, ú, ã, õ, ü, €.'));
  } finally {
    handle.close();
  }
});
