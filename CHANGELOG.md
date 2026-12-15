# Changelog — Bytea Texts

Todas as alterações relevantes do projeto são documentadas neste arquivo.

## [2.0.0-phase2] — 2026-12-14 (Fase 2: UX, UI e Refinamento do Produto)

### Adicionado
- Módulo puro e testável `utils/library.ts` com `LIBRARY_FILTERS`, `normalizeSearchText`, `formatLibraryDate`, `prepareLibraryItems`, `filterLibraryItems` e `getEmptyStateCopy`.
- Paginação incremental no SQLite via `buscarTextosPaginados(limit, offset)` e 4 índices SQLite (`idx_textos_estado_atualizado`, `idx_textos_classe`, `idx_textotags_texto`, `idx_textotags_tag`) em `database/db.ts`.
- Suíte de testes da Fase 2 em `__tests__/phase2.test.ts` (filtros completos, busca insensível a acentos sem falso positivo HTML, estados vazios, paginação/índices com 1.000 documentos e preservação de conteúdo entre documentos).
- Modal real de **Licenças de Código Aberto** em `app/config.tsx` e abertura real do repositório oficial no GitHub (`https://github.com/Bytea-TechLab/bytea-texts`).

### Melhorado
- **Biblioteca (`app/index.tsx`)**:
  - Substituído `ScrollView` por `FlatList` virtualizada com `React.memo` em `CardTexto`, `useMemo` em estilos/filtros/pré-processamento de HTML e carregamento incremental (`PAGE_SIZE = 50`).
  - Adicionados os filtros ausentes: `Favoritos`, `Anotações` e `Outros` (além de `Todos`, `Poemas`, `Histórias`, `Contos`, `Arquivados` e `Lixeira`), com isolamento consistente entre ativos, arquivados e lixeira.
  - Busca textual aprimorada para ser insensível a acentos (`NFD`) e operar sobre texto pré-processado sem HTML.
  - Sincronização no retorno de tela sem flash de spinner após carga inicial, contador de resultados e estados vazios específicos por filtro.
- **Editor (`app/editor/[id].tsx`)**:
  - Feedback visual claro de salvamento com indicador colorido (`Alterações pendentes`, `A guardar...`, `Guardado`, `Erro ao guardar`, ou status do documento).
  - Skeleton posicionado inline abaixo do título (eliminando sobreposição em títulos longos) e melhoria no script de listas inteligentes.
- **Configurações (`app/config.tsx`, `package.json`)**:
  - Rótulo corrigido de `"Salvar Cópia (Drive)"` para `"Exportar Backup (JSON)"` com descrição precisa.
  - Versão padronizada em `2.5.1` (`package.json`, `app.json` e leitura dinâmica via `expo-constants` em `app/config.tsx`).
  - Status descritivo da disponibilidade de biometria do dispositivo.
- **Interface, SafeArea e Acessibilidade (`app/_layout.tsx`, `context/ThemeContext.tsx`, telas)**:
  - `SafeAreaProvider` adicionado no `RootLayout` e `useSafeAreaInsets()` aplicado em `index.tsx`, `editor/[id].tsx` e `config.tsx`.
  - Melhor contraste de `textHint` no tema escuro (`#6B7280`), alvos de toque mínimos (`44x44`) e atributos `accessibilityLabel`, `accessibilityRole` e `accessibilityState`.

## [2.0.0-phase1] — 2026-12-14 (Fase 1: Estabilização e Integridade)

### Adicionado
- Branch git de backup `backup/pre-v2-fase1` preservando integralmente o estado original (`fe84f3f`).
- Tipagem estrita da camada de banco de dados em `database/types.ts` (`TextoRecord`, `TextoListItem`, `TagRecord`, `TextoTagRecord`, `BackupPayload`, `DatabaseAdapter`).
- Utilitário de segurança e texto em `utils/sanitizer.ts` (`escapeHtml`, `sanitizeHtml`, `stripHtmlToPlainText`, `buildPdfHtml`).
- Controlador serializado de persistência do editor em `utils/editorPersistence.ts` (`EditorPersistenceController`) para controle de concorrência, auto-save e `flush()` ao navegar.
- Suíte de testes automatizados com SQLite real (`node:sqlite`) em `__tests__/phase1.test.ts` cobrindo os 15 cenários obrigatórios (criação, edição, auto-save, navegação durante salvamento, criação simultânea, favoritos, arquivo, lixeira/restauração, exclusão definitiva, backup/restauração, JSON inválido, duplicados, reinicialização em disco e preservação UTF-8/sanitização).
- Script `"test"` em `package.json`.

### Corrigido
- **Persistência (`database/db.ts`)**:
  - `criarTexto` agora persiste corretamente `status`, `favorito` e `arquivado` desde a inserção inicial.
  - Operações de escrita enfileiradas (`enqueueWrite`) e conexão protegida contra corrida de inicialização (`dbOpeningPromise`).
  - `atualizarTexto`, `deletarTexto`, `alternarLixeira` e `atualizarTags` validam IDs e retornam `boolean` indicando se o registro realmente existia.
  - `atualizarTags` executa dentro de transação SQLite e deduplica tags repetidas.
  - `initDB` verifica existência da coluna `excluido` via `PRAGMA table_info(Textos)` sem `catch` vazio.
- **Importação e Exportação (`database/db.ts`, `app/config.tsx`)**:
  - `importarDadosJSON` agora valida integralmente a estrutura, tipos, integridade referencial e registros duplicados (`validarBackupJSON`) **antes** de tocar no banco e executa a substituição dentro de transação SQLite (`withTransactionAsync`), impedindo perda de dados em arquivos corrompidos ou inválidos.
  - Mantida compatibilidade total com backups legados (v1 sem `version`/`excluido`).
  - `handleExportarBackup` utiliza `cacheDirectory` com fallback para `documentDirectory` e impede cliques duplicados (`processando`).
- **Segurança (`utils/sanitizer.ts`, `app/editor/[id].tsx`, `app/_layout.tsx`)**:
  - `gerarPDF` agora escapa `titulo`, sanitiza `conteudo` HTML, inclui `<meta charset="UTF-8" />`, bloqueia cliques duplicados (`gerandoPdf`) e exibe alerta amigável em caso de falha (removido `catch` vazio).
  - `app/_layout.tsx` trata falha crítica de `initDB()` exibindo tela de recuperação com botão de nova tentativa e protege `LocalAuthentication` com verificação de hardware/biometria + `try/catch`.
- **Estabilidade e Qualidade (`app/editor/[id].tsx`, `app/index.tsx`, `app/config.tsx`, `context/ThemeContext.tsx`)**:
  - Limpeza de todos os timers no unmount do editor (`isMountedRef`, `clearTimeout`), `flush()` assíncrono aguardado em `handleVoltar` e substituição de `Dimensions.get` estático por `useWindowDimensions()`.
  - Busca na Home (`app/index.tsx`) agora pesquisa sobre texto limpo (`stripHtmlToPlainText`) em vez de HTML bruto, e atraso de animação limitado (`Math.min(index, 8) * 40`).
  - Tipagem estrita em `ThemeContext` (`AppTheme`, `ThemeContextValue`) e eliminação dos 10 warnings do ESLint (agora 0 erros e 0 warnings).

### Removido
- Código morto comprovadamente não importado do template `create-expo-app`: diretórios `components/`, `constants/` e `hooks/`.
