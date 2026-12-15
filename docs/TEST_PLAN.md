# Plano e Matriz de Testes (`TEST_PLAN.md`)

## 1. Estado Atual dos Testes (Atualizado após Fase 2)

### Testes Já Executados e Aprovados
1. **Suíte Automatizada Fase 1 + Fase 2 (`npm test` -> `node --import ./__tests__/tsResolver.mjs --test __tests__/phase1.test.ts __tests__/phase2.test.ts`)**:
   - **Resultado**: **20/20 aprovados (`pass 20, fail 0`, ~214 ms)** executando sobre SQLite real (`node:sqlite`, em memória e em disco):
     - **Fase 1 (15 testes)**: criação com metadados, edição + ID inexistente, auto-save sem duplicação, navegação durante salvamento (`flush`), criação simultânea, favoritos, arquivamento, lixeira/restauração, exclusão definitiva, exportação JSON, importação válida/legada v1, JSON inválido/corrompido sem perda de dados, duplicados sem perda de dados, recuperação após reinicialização em disco e UTF-8/sanitização HTML/PDF.
     - **Fase 2 (5 testes)**: filtros completos (`Anotações`, `Outros`, `Favoritos`, `Arquivados`, `Lixeira`) sem vazamento entre estados, busca insensível a acentos ignorando HTML bruto, estados vazios por contexto, verificação de índices SQLite + paginação/filtragem com **1.000 documentos**, e preservação de conteúdo na troca entre documentos no editor.
2. **Verificação de Tipos TypeScript (`npx tsc --noEmit`)**:
   - **Resultado**: **Aprovado** (código de saída `0`, 0 erros).
3. **Análise Estática ESLint (`npm run lint`)**:
   - **Resultado**: **Aprovado** (código de saída `0`, **0 erros e 0 warnings**).
4. **Auditoria de Dependências (`npm audit`)**:
   - **Resultado**: Vulnerabilidades identificadas e diferenciadas entre árvore de desenvolvimento/tooling e produção (registradas em `docs/AUDITORIA_DE_BUGS.md`; `npm audit fix --force` não aplicado para manter compatibilidade com Expo SDK 54).

### Testes Não Executados (Pendentes para Fases Futuras)
- **Testes de interface/renderização de componentes React Native** (`@testing-library/react-native`).
- **Testes reais em dispositivos e navegadores** (Windows Chrome/Edge, Android Chrome/Edge, iPhone Safari, iPad Safari — previstos para a Fase Web/Downloads).

---

## 2. Estratégia de Testes para a Futura Versão

1. **Testes Unitários (Jest / `jest-expo`)**:
   - Conversores HTML → Texto Puro (`.txt`) e HTML → Markdown (`.md`) preservando UTF-8, acentos e quebras de linha.
   - Sanitizador de nomes de arquivo e extensões.
   - Escape/sanitização HTML para geração de PDF.
   - Validador de schema de backup JSON (`importarDadosJSON`).
   - Lógica de filtros e busca da Biblioteca (sem falso positivo em tags HTML).
2. **Testes de Integração**:
   - Camada de banco de dados (`criarTexto` persistindo todos os campos, `atualizarTags` transacional, `importarDadosJSON` atômico com rollback em erro).
   - Fluxo de auto-save sem duplicação de registros.
3. **Testes Funcionais e de Interface (`@testing-library/react-native`)**:
   - Criação, edição, alternância de status/classe/favorito/arquivamento, lixeira e restauração.
   - Estados vazios, estados de carregamento e mensagens de erro visíveis.
4. **Testes de Segurança**:
   - Injeção de `<script>`, `<img onerror=...>` no título e conteúdo ao exportar PDF/HTML.
   - Importação de JSON malformado, truncado ou com campos faltantes (garantindo que dados existentes não sejam perdidos).
5. **Testes de Desempenho**:
   - Biblioteca com 500+ textos (tempo de renderização, busca e rolagem com `FlatList`).
   - Download de texto grande (ex.: 1 MB / 200.000+ palavras) em dispositivo móvel.

---

## 3. Matriz de Compatibilidade e Downloads (Pendente de Execução)

Todos os cenários abaixo estão **PENDENTES** e devem ser executados antes do lançamento público:

| Plataforma | Navegador | Editor & Persistência | Download `.txt` / `.md` (UTF-8) | Download `.html` / `.json` | Exportação PDF | Share Sheet / Arquivos | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Windows** | Chrome | Pendente | Pendente | Pendente | Pendente | N/A | **Pendente** |
| **Windows** | Edge | Pendente | Pendente | Pendente | Pendente | N/A | **Pendente** |
| **Android** | Chrome | Pendente | Pendente | Pendente | Pendente | Pendente | **Pendente** |
| **Android** | Edge | Pendente | Pendente | Pendente | Pendente | Pendente | **Pendente** |
| **iPhone (iOS)** | Safari | Pendente | Pendente | Pendente | Pendente | Pendente (Salvar em Arquivos) | **Pendente** |
| **iPad (iPadOS)** | Safari | Pendente | Pendente | Pendente | Pendente | Pendente (Split View + Arquivos) | **Pendente** |

### Casos de Teste Obrigatórios de Download por Navegador
1. **Preservação UTF-8**: Texto contendo `ç, á, é, õ, ü, €, —, "aspas", emojis 🚀` e múltiplas quebras de linha (`\n\n`).
2. **Nome e Extensão**: Título `"Meu Poema: Parte 1/2?"` deve gerar `Meu Poema Parte 12.txt` (sem corromper extensão).
3. **Arquivo Vazio**: Tentar baixar nota sem título e sem conteúdo deve exibir aviso e não gerar download vazio silencioso.
4. **Prevenção de Duplicados**: Múltiplos toques rápidos no botão de download devem disparar apenas 1 download.
5. **Cancelamento / Erro**: Simular falha de Share Sheet ou bloqueio de pop-up e verificar exibição de feedback + alternativa (copiar texto).
6. **PWA Standalone (iOS Safari)**: Testar comportamento de download quando adicionado à Tela de Início.
