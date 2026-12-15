import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alternarLixeira,
  atualizarTags,
  buscarTextosPaginados,
  buscarTodosTextos,
  criarTexto,
  getTextoPorId,
  initDB,
  setDatabaseProvider,
} from '../database/db';
import { EditorPersistenceController, type EditorDocumentState } from '../utils/editorPersistence';
import {
  filterLibraryItems,
  getEmptyStateCopy,
  normalizeSearchText,
  prepareLibraryItems,
} from '../utils/library';
import { createNodeSqliteAdapter, type TestSqliteHandle } from './sqliteTestAdapter';

async function setupMemoryDb(): Promise<TestSqliteHandle> {
  const handle = createNodeSqliteAdapter(':memory:');
  setDatabaseProvider(async () => handle.adapter);
  const ok = await initDB();
  assert.equal(ok, true);
  return handle;
}

test('Fase 2.1: Filtros completos da biblioteca (Anotações, Outros, Favoritos, Arquivados, Lixeira)', async () => {
  const handle = await setupMemoryDb();
  try {
    await criarTexto('Nota Rápida', '<p>Ideia solta</p>', 'Anotação');
    await criarTexto('Soneto', '<p>Versos</p>', 'Poema', { favorito: 1 });
    await criarTexto('Crônica', '<p>História longa</p>', 'História');
    await criarTexto('Microconto', '<p>Era uma vez</p>', 'Conto');
    await criarTexto('Ensaio Livre', '<p>Reflexão</p>', 'Outro');
    await criarTexto('Arquivado Favorito', '<p>Velho</p>', 'Poema', { favorito: 1, arquivado: 1 });
    const lixeiraId = await criarTexto('Apagado Favorito', '<p>Lixo</p>', 'Anotação', {
      favorito: 1,
      arquivado: 1,
    });
    await alternarLixeira(lixeiraId, 1);

    const prepared = prepareLibraryItems(await buscarTodosTextos());

    assert.equal(filterLibraryItems(prepared, 'Todos', '').length, 5);
    assert.equal(filterLibraryItems(prepared, 'Anotações', '').length, 1);
    assert.equal(filterLibraryItems(prepared, 'Poemas', '').length, 1);
    assert.equal(filterLibraryItems(prepared, 'Histórias', '').length, 1);
    assert.equal(filterLibraryItems(prepared, 'Contos', '').length, 1);
    assert.equal(filterLibraryItems(prepared, 'Outros', '').length, 1);

    // Favoritos não deve incluir arquivados nem itens na lixeira
    const favs = filterLibraryItems(prepared, 'Favoritos', '');
    assert.equal(favs.length, 1);
    assert.equal(favs[0].texto.titulo, 'Soneto');

    // Arquivados não deve incluir itens na lixeira
    const archived = filterLibraryItems(prepared, 'Arquivados', '');
    assert.equal(archived.length, 1);
    assert.equal(archived[0].texto.titulo, 'Arquivado Favorito');

    // Lixeira exibe apenas itens excluídos
    const trash = filterLibraryItems(prepared, 'Lixeira', '');
    assert.equal(trash.length, 1);
    assert.equal(trash[0].texto.titulo, 'Apagado Favorito');
  } finally {
    handle.close();
  }
});

test('Fase 2.2: Busca textual insensível a acentos, ignorando tags HTML brutas', async () => {
  const handle = await setupMemoryDb();
  try {
    const id = await criarTexto(
      'Canção do Coração',
      '<div style="color:red"><p>A história começou à noite&nbsp;com poesia.</p></div>',
      'História'
    );
    await atualizarTags(id, 'romântico, clássico');

    const prepared = prepareLibraryItems(await buscarTodosTextos());

    // Busca sem acento encontra título, corpo e tag acentuados
    assert.equal(filterLibraryItems(prepared, 'Todos', 'cancao').length, 1);
    assert.equal(filterLibraryItems(prepared, 'Todos', 'historia').length, 1);
    assert.equal(filterLibraryItems(prepared, 'Todos', 'romantico').length, 1);
    assert.equal(normalizeSearchText('Ação & Épico'), 'acao & epico');

    // Não deve gerar falso positivo buscando por tags ou atributos HTML
    assert.equal(filterLibraryItems(prepared, 'Todos', 'div').length, 0);
    assert.equal(filterLibraryItems(prepared, 'Todos', 'style').length, 0);
    assert.equal(filterLibraryItems(prepared, 'Todos', 'nbsp').length, 0);
  } finally {
    handle.close();
  }
});

test('Fase 2.3: Mensagens de estado vazio consistentes para filtros e pesquisa', () => {
  assert.equal(getEmptyStateCopy('Todos', '').title, 'Sua biblioteca está vazia');
  assert.equal(getEmptyStateCopy('Lixeira', '').title, 'A lixeira está vazia');
  assert.equal(getEmptyStateCopy('Arquivados', '').title, 'Nenhum texto arquivado');
  assert.equal(getEmptyStateCopy('Favoritos', '').title, 'Nenhum favorito ainda');
  assert.equal(getEmptyStateCopy('Anotações', '').title, 'Nenhum texto em Anotações');
  assert.equal(getEmptyStateCopy('Todos', 'inexistente').title, 'Nenhum resultado encontrado');
});

test('Fase 2.4: Índices SQLite criados e paginação consistente com 1.000 documentos', async () => {
  const handle = await setupMemoryDb();
  try {
    const textosIndexes = await handle.adapter.getAllAsync<{ name: string }>(
      'PRAGMA index_list(Textos)'
    );
    const indexNames = textosIndexes.map((i) => i.name);
    assert.ok(indexNames.includes('idx_textos_estado_atualizado'));
    assert.ok(indexNames.includes('idx_textos_classe'));

    // Insere 1.000 documentos em transação para avaliar paginação e filtragem em escala
    await handle.adapter.withTransactionAsync(async () => {
      for (let i = 1; i <= 1000; i++) {
        const classe = i % 5 === 0 ? 'Outro' : i % 2 === 0 ? 'Anotação' : 'Poema';
        await handle.adapter.runAsync(
          'INSERT INTO Textos (titulo, conteudo, classe, status, favorito, arquivado, excluido) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [`Documento #${i}`, `<p>Parágrafo do texto número ${i}</p>`, classe, 'Rascunho', i % 10 === 0 ? 1 : 0, 0, 0]
        );
      }
    });

    const page1 = await buscarTextosPaginados(50, 0);
    const page2 = await buscarTextosPaginados(50, 50);
    assert.equal(page1.length, 50);
    assert.equal(page2.length, 50);
    assert.notEqual(page1[0].id, page2[0].id);

    const todos = await buscarTodosTextos();
    assert.equal(todos.length, 1000);

    const prepared = prepareLibraryItems(todos);
    const favoritos = filterLibraryItems(prepared, 'Favoritos', '');
    const outros = filterLibraryItems(prepared, 'Outros', '');
    const buscaEspecifica = filterLibraryItems(prepared, 'Todos', 'número 777');

    assert.equal(favoritos.length, 100);
    assert.equal(outros.length, 200);
    assert.equal(buscaEspecifica.length, 1);
    assert.equal(buscaEspecifica[0].texto.titulo, 'Documento #777');
  } finally {
    handle.close();
  }
});

test('Fase 2.5: Preservação de conteúdo na troca entre documentos no editor', async () => {
  const handle = await setupMemoryDb();
  try {
    const baseState = (overrides: Partial<EditorDocumentState>): EditorDocumentState => ({
      currentId: null,
      titulo: '',
      conteudo: '',
      classe: 'Anotação',
      statusDoc: 'Rascunho',
      isFavorito: false,
      isArquivado: false,
      isExcluido: false,
      tagsInput: '',
      carregandoDados: false,
      ...overrides,
    });

    // Sessão 1: cria e edita Doc A, faz flush antes de sair
    const editorA = new EditorPersistenceController(null);
    const idA = await editorA.flush(
      baseState({
        titulo: 'Documento A',
        conteudo: '<h1>Capítulo 1</h1><p>Texto preservado A</p>',
        classe: 'História',
        statusDoc: 'Em andamento',
      })
    );
    assert.ok(idA);

    // Sessão 2: abre novo editor para Doc B e edita sem interferir em Doc A
    const editorB = new EditorPersistenceController(null);
    const idB = await editorB.flush(
      baseState({
        titulo: 'Documento B',
        conteudo: '<p>Texto preservado B</p>',
        classe: 'Outro',
        statusDoc: 'Concluído',
      })
    );
    assert.ok(idB);
    assert.notEqual(idA, idB);

    const savedA = await getTextoPorId(idA);
    const savedB = await getTextoPorId(idB);
    assert.equal(savedA?.titulo, 'Documento A');
    assert.equal(savedA?.conteudo, '<h1>Capítulo 1</h1><p>Texto preservado A</p>');
    assert.equal(savedB?.titulo, 'Documento B');
    assert.equal(savedB?.status, 'Concluído');
  } finally {
    handle.close();
  }
});
