# Documentação Técnica (`DOCUMENTACAO_TECNICA.md`)

## 1. Arquitetura Geral

O **Bytea Texts** segue uma arquitetura **local-first client-only** (sem backend, sem APIs REST/GraphQL e sem sincronização em nuvem), estruturada sobre **Expo Router** com navegação em pilha (`Stack`).

- **Camada de Apresentação (`app/`)**: três telas (`index`, `editor/[id]`, `config`) e layout raiz (`_layout`) tipados em TypeScript estrito.
- **Camada de Estado Global (`context/ThemeContext.tsx`)**: gerencia tema (`AppTheme`: `lightTheme` / `darkTheme`) e preferência de bloqueio biométrico (`isBiometricEnabled`), persistidos em `AsyncStorage`.
- **Camada de Utilitários e Controle (`utils/`)**:
  - `utils/sanitizer.ts`: escape HTML, sanitização de tags/atributos perigosos, extração de texto puro com preservação de quebras de linha e geração segura de HTML para PDF.
  - `utils/editorPersistence.ts`: `EditorPersistenceController` para serializar salvamentos, evitar duplicação de registros na criação e garantir `flush()` consistente ao navegar.
  - `utils/library.ts`: filtros de categoria/estado (`LIBRARY_FILTERS`), busca insensível a acentos (`normalizeSearchText`), pré-processamento único de resumo/tags/data (`prepareLibraryItems`) e mensagens de estado vazio.
- **Camada de Persistência (`database/db.ts`, `database/types.ts`)**: encapsula operações assíncronas enfileiradas em SQLite local (`bytea_textos.db`) via `expo-sqlite` (com `DatabaseAdapter` injetável para testes reais em SQLite).
- **Testes Automatizados (`__tests__/`)**: suíte com `node:test` + `node:sqlite` (`__tests__/phase1.test.ts` e `__tests__/sqliteTestAdapter.ts`).

## 2. Ponto de Entrada e Fluxo de Execução

1. **`package.json` (`"main": "expo-router/entry"`)** inicia o roteador.
2. **`app/_layout.tsx` (`RootLayout`)**:
   - No `useEffect` inicial, chama `await initDB()` e libera `dbReady = true`.
   - Enquanto `!dbReady`, exibe `<ActivityIndicator>` sobre fundo `#0D1117`.
   - Envolve a aplicação com `<ThemeProvider>`.
3. **`context/ThemeContext.tsx` (`ThemeProvider`)**:
   - Lê `@bytea_isDark` e `@bytea_biometric` do `AsyncStorage`.
   - Enquanto `!isThemeLoaded`, renderiza uma `<View>` vazia na cor de fundo do sistema.
4. **`app/_layout.tsx` (`AppContent`)**:
   - Verifica `isBiometricEnabled`. Se ativo, dispara `LocalAuthentication.authenticateAsync(...)`.
   - Enquanto `!isAuthenticated && isBiometricEnabled`, bloqueia a navegação exibindo a tela **Bytea Security** com botão de nova tentativa.
   - Após autenticação (ou se biometria desativada), monta `<Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>` com as rotas `index`, `editor/[id]` e `config`.

## 3. Banco de Dados (`database/db.ts`)

### Engine e Conexão
- **Engine**: SQLite via `expo-sqlite` (`SQLite.openDatabaseAsync('bytea_textos.db')`).
- **Singleton**: variável de módulo `dbInstance` protegida em `getDb()` para evitar reaberturas no Hot Reload.

### Schema Atual

```sql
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
```

### Migração Legada
- `initDB()` tenta executar `ALTER TABLE Textos ADD COLUMN excluido INTEGER DEFAULT 0;` dentro de um `try/catch` vazio para compatibilidade com bancos criados antes da coluna `excluido`.

### Operações Disponíveis em `database/db.ts` (Atualizado — Fase 1)

| Função | Assinatura / Operação | Observações Técnicas |
| :--- | :--- | :--- |
| `initDB()` | Cria tabelas, ativa `foreign_keys`, checa `PRAGMA table_info(Textos)` para coluna `excluido` | Retorna `boolean`; tratado em `app/_layout.tsx` com tela de recuperação em caso de erro. |
| `criarTexto(titulo, conteudo, classe, metadata?)` | `INSERT INTO Textos (titulo, conteudo, classe, status, favorito, arquivado)` | Enfileirado (`enqueueWrite`); persiste todos os metadados desde a criação. |
| `atualizarTexto(id, titulo, conteudo, classe, status, favorito, arquivado)` | `UPDATE Textos SET ... atualizado_em = CURRENT_TIMESTAMP WHERE id = ?` | Valida `id` e retorna `boolean` (`result.changes > 0`). |
| `deletarTexto(id)` | `DELETE FROM Textos WHERE id = ?` | Exclusão física com `ON DELETE CASCADE`; retorna `boolean`. |
| `getTextoPorId(id)` | `SELECT * FROM Textos WHERE id = ?` | Retorna `TextoRecord \| null`. |
| `buscarTodosTextos()` | `SELECT Textos.*, GROUP_CONCAT(Tags.nome) as tags_array ... ORDER BY atualizado_em DESC, id DESC` | Retorna `TextoListItem[]`. |
| `buscarTextosPaginados(limit, offset)` | Consulta paginada (`LIMIT ? OFFSET ?`) apoiada por índices `idx_textos_estado_atualizado`, `idx_textos_classe`, `idx_textotags_texto`, `idx_textotags_tag` | Suporta carregamento incremental eficiente em bibliotecas grandes. |
| `atualizarTags(textoId, tagsString)` | Transação (`withTransactionAsync`) que substitui vínculos e deduplica tags | Valida existência do texto antes de gravar; retorna `boolean`. |
| `alternarLixeira(id, excluido)` | `UPDATE Textos SET excluido = ?, atualizado_em = CURRENT_TIMESTAMP WHERE id = ?` | Soft delete (`1`) / restauração (`0`); retorna `boolean`. |
| `getTagsDoTexto(textoId)` | `SELECT Tags.nome ... JOIN TextoTags ORDER BY Tags.nome ASC` | Retorna string ordenada separada por `", "`. |
| `exportarDadosJSON()` | Exporta `{ version: 2, exportedAt, textos, tags, textoTags }` | Compatível com formato v1 e v2. |
| `validarBackupJSON(jsonString)` | Valida JSON, tipos, integridade referencial e duplicidade de IDs/tags | Lança `BackupValidationError` antes de qualquer alteração no banco. |
| `importarDadosJSON(jsonString)` | Valida via `validarBackupJSON` e substitui tabelas dentro de `withTransactionAsync` | 100% atômico: falhas preservam integralmente a biblioteca anterior. |

## 4. Persistência em `AsyncStorage` (`context/ThemeContext.tsx`)

| Chave | Tipo Serializado | Finalidade |
| :--- | :--- | :--- |
| `@bytea_isDark` | `'true'` \| `'false'` | Preferência de tema escuro/claro |
| `@bytea_biometric` | `'true'` \| `'false'` | Ativação do bloqueio biométrico na inicialização |

## 5. Sistema de Design e Animações

- **Design System**: referido no código como **BDL v1.0 / v2.0** (`theme.ts` interno em `ThemeContext.tsx`) e **BML 3.0** (animações em `editor/[id].tsx`).
- **Tokens**: definidos em `lightTheme` e `darkTheme` em `context/ThemeContext.tsx` (sem tipagem TypeScript dedicada; `createContext<any>(null)`).
- **Motor de Animação**:
  - `app/index.tsx` usa `react-native-reanimated` (`FadeInDown`, `useSharedValue`, `withSpring`).
  - `app/editor/[id].tsx` usa `Animated` nativo do `react-native` (`Animated.spring`, `Animated.timing`, `Animated.loop`, `PanResponder`).

## 6. Integrações e APIs Nativas

Não há integrações com APIs externas, servidores remotos, OAuth ou Google Drive (embora o texto em `app/config.tsx:129` mencione `"Salvar Cópia (Drive)"`, trata-se apenas da folha de compartilhamento do sistema operacional).

As integrações existentes são exclusivamente com APIs nativas/Expo:
- `expo-local-authentication`: biometria/PIN do dispositivo.
- `expo-print`: conversão de HTML para PDF local (`Print.printToFileAsync`).
- `expo-sharing`: compartilhamento de arquivos locais (`PDF` e `.json`).
- `expo-document-picker`: seleção de arquivo `.json` no dispositivo.
- `expo-file-system/legacy`: leitura e escrita no diretório de documentos do app.
- `react-native` `Share`: compartilhamento de texto puro.
