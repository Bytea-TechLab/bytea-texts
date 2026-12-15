# Especificação Técnica do Produto (`PRODUCT_SPECIFICATION.md`)

## 1. Avaliação Arquitetural: Evoluir vs. Substituir

**Decisão Técnica**: **Evoluir a arquitetura atual (Expo SDK 54 + Expo Router + TypeScript)**, sem reescrita de framework.
**Justificativa**: A base atual é enxuta (6 arquivos ativos), já utiliza TypeScript estrito, Expo Router tipado, design system claro/escuro estruturado (`ThemeContext.tsx`) e SQLite nativo (`expo-sqlite`). O problema atual não é o framework escolhido, mas sim:
1. Acoplamento direto das telas a módulos exclusivos de ambiente nativo (`expo-sqlite`, `react-native-pell-rich-editor`, `expo-file-system/legacy`) sem abstração `.web.ts`/`.native.ts`.
2. Ausência de camada de serviços (exportação, sanitização, validação) e transações no banco.

Substituir o projeto por outro framework descartaria uma base visual e estrutural já funcional no nativo sem ganho técnico justificável.

---

## 2. Separação Clara do Escopo de Evolução

### 2.1. O que já existe e deve ser preservado
- Estrutura de navegação com **Expo Router** (`_layout.tsx`, `index.tsx`, `editor/[id].tsx`, `config.tsx`).
- Identidade visual **Bytea Design Language (BDL)** com suporte a tema claro e escuro (`ThemeContext.tsx`).
- Modelo de dados relacional (`Textos`, `Tags`, `TextoTags`) com soft delete (`excluido`), arquivamento (`arquivado`), favoritos (`favorito`), classes e status.
- Modo leitura vs. edição, modo tela cheia e barra de formatação rica no nativo.
- Bloqueio biométrico opcional no app nativo (`expo-local-authentication`).

### 2.2. O que precisa ser corrigido
- Persistência de `status`, `favorito` e `arquivado` em `criarTexto`.
- Condição de corrida que pode duplicar textos novos no auto-save.
- `importarDadosJSON` e `atualizarTags` sem transação SQLite e sem validação de schema.
- Vazamento/limpeza de timers no unmount do editor e retorno ignorado de `initDB()`.
- `gerarPDF` com `catch` vazio e sem sanitização/escape HTML.
- Busca na Home pesquisando tags HTML brutas em vez de texto limpo.
- Filtros ausentes na Home para `Anotação` e `Outro`.
- Botões inativos em `config.tsx` (GitHub, Licenças) e rótulo impreciso `"Salvar Cópia (Drive)"`.
- `SCREEN_HEIGHT` estático e `SafeArea` hardcoded.

### 2.3. O que precisa ser aprimorado
- Substituir `ScrollView` por `FlatList` virtualizada na Home.
- Tipar estritamente `ThemeContext`, entidades `Texto` e `Tag` (eliminar `any`).
- Adicionar acessibilidade (`accessibilityLabel`, `accessibilityRole`, contraste de placeholders).
- Feedback visual consistente para carregamento, sucesso e erro (toast/banner/alertas).
- Layout responsivo para tablets e desktop Web (`maxWidth` de leitura e orientação adaptativa).

### 2.4. O que precisa ser desenvolvido do zero
- **Sistema de Download Universal (`services/exportService`)** para `.txt`, `.md`, `.html`, `.json` e `.pdf` com compatibilidade Desktop e Mobile Browser (Blob + `<a download>` + Web Share API fallback no iOS Safari).
- **Adaptadores Web** para persistência (`storage.web.ts`) e editor rich text (`RichTextEditor.web.tsx`).
- **Conversores e Sanitizadores** (`htmlToPlainText`, `htmlToMarkdown`, `sanitizeFilename`, `escapeHtml`).
- **Suíte de Testes Automatizados** (unitários, integração e componentes).

---

## 3. Estrutura de Diretórios Proposta

```text
bytea-texts/
├── app/
│   ├── _layout.tsx
│   ├── index.tsx
│   ├── config.tsx
│   └── editor/[id].tsx
├── components/
│   ├── editor/
│   │   ├── RichTextEditor.native.tsx
│   │   └── RichTextEditor.web.tsx
│   ├── library/
│   │   └── TextCard.tsx
│   └── ui/
│       └── Toast.tsx
├── context/
│   └── ThemeContext.tsx
├── database/
│   ├── types.ts
│   ├── storage.native.ts
│   └── storage.web.ts
├── services/
│   ├── exportService.native.ts
│   ├── exportService.web.ts
│   ├── formatConverters.ts
│   └── sanitizer.ts
├── docs/
└── __tests__/
```

---

## 4. Requisitos Funcionais (RF)

- **RF-01**: Criar, visualizar, editar e excluir (lixeira + exclusão definitiva) textos com título, conteúdo formatado, classe, status, tags, favorito e arquivamento.
- **RF-02**: Filtrar biblioteca por `Todos`, `Anotação`, `Poema`, `História`, `Conto`, `Outro`, `Arquivados` e `Lixeira`, além de busca textual em título, conteúdo limpo e tags.
- **RF-03**: Salvar alterações automaticamente sem perda de dados ou duplicação de registros.
- **RF-04**: Baixar/exportar textos individuais em `.txt`, `.md`, `.html` e `.pdf` com codificação UTF-8, nome sanitizado e extensão correta em navegadores Desktop e Mobile (Android/iOS) e no app nativo.
- **RF-05**: Exportar e restaurar backup completo da biblioteca em `.json` com validação prévia e atomicidade transacional.
- **RF-06**: Alternar tema claro/escuro e gerenciar bloqueio biométrico (em plataformas compatíveis).

## 5. Requisitos Não Funcionais (RNF) e Critérios de Aceitação

- **RNF-01 (Confiabilidade de Dados)**: Nenhuma operação de importação ou auto-save pode apagar ou duplicar dados em caso de falha; importação deve ser 100% transacional.
- **RNF-02 (Segurança)**: Todo conteúdo HTML renderizado em exportação PDF/HTML ou exibido na Web deve passar por escape/sanitização contra XSS.
- **RNF-03 (Compatibilidade Mobile Web)**: Downloads devem preservar UTF-8, acentos e quebras de linha, prevenir cliques duplicados, liberar `ObjectURL`s após o disparo e oferecer fallback (Share Sheet / visualização) quando o navegador restringir salvamento direto.
- **RNF-04 (Desempenho)**: A Home deve suportar 500+ textos sem travamento de rolagem (uso de `FlatList`).
- **RNF-05 (Qualidade de Código)**: `npx tsc --noEmit` e `npm run lint` com 0 erros e 0 warnings, e suíte de testes unitários cobrindo conversores, sanitização e persistência.
