# Roadmap de Evolução (`ROADMAP.md`)

Este plano organiza a evolução do **Bytea Texts** da versão atual (auditoria v2.5.x) até uma versão pública estável, confiável e compatível com desktop e dispositivos móveis.

---

## Etapa 1: Estabilização Crítica e Integridade de Dados (Prioridade Máxima) — **[CONCLUÍDA]**
**Dependências**: Nenhuma.
**Complexidade**: Baixa a Média.

1. [x] Corrigir `criarTexto` em `database/db.ts` para persistir `status`, `favorito` e `arquivado` desde a criação.
2. [x] Eliminar condição de corrida de criação duplicada em `app/editor/[id].tsx` via `EditorPersistenceController` (`utils/editorPersistence.ts`).
3. [x] Envolver `importarDadosJSON` e `atualizarTags` em transações SQLite (`withTransactionAsync`) com validação estrita (`validarBackupJSON`) antes de apagar dados existentes.
4. [x] Corrigir unmount/timers do editor (`clearTimeout`, `isMountedRef`, `flush()`) e zerar os 10 warnings do ESLint.
5. [x] Escapar/sanitizar `titulo` e `conteudo` em `gerarPDF` (`utils/sanitizer.ts`) e substituir `catch (error) {}` vazio por feedback amigável.
6. [x] Tratar falha de `initDB()` em `app/_layout.tsx` e proteger `LocalAuthentication` com `hasHardwareAsync()` + `try/catch`.
7. [x] Remover código morto do template (`components/`, `constants/`, `hooks/`), corrigir busca em HTML bruto na Home e implementar os 15 testes obrigatórios com SQLite real (`npm test`).

## Etapa 2: Limpeza Arquitetural, UX/UI e Acessibilidade — **[CONCLUÍDA]**
**Dependências**: Etapa 1.
**Complexidade**: Baixa a Média.

1. [x] Remover arquivos mortos do template inicial (`components/`, `constants/`, `hooks/`).
2. [x] Unificar versão do aplicativo (`2.5.1` em `package.json`, `app.json` e leitura dinâmica via `expo-constants` em `app/config.tsx`).
3. [x] Corrigir filtros faltantes na Home (`Favoritos`, `Anotações`, `Outros`) e busca insensível a acentos sem HTML bruto.
4. [x] Substituir `ScrollView` da Home por `FlatList` virtualizada com paginação (`buscarTextosPaginados`), índices SQLite e `React.memo`.
5. [x] Aplicar `SafeAreaProvider` e `useSafeAreaInsets()` nas telas principais e melhorar feedback de salvamento do Editor.
6. [x] Implementar ação real nos botões `"Ver código fonte (GitHub)"` e `"Licenças de Código Aberto"`, e corrigir o rótulo `"Salvar Cópia (Drive)"` para `"Exportar Backup (JSON)"`.
7. [x] Adicionar `accessibilityLabel`, `accessibilityRole`, `accessibilityState` e melhorar contraste de `textHint` no tema escuro.

## Etapa 3: Suporte Web Real e Sistema Universal de Downloads
**Dependências**: Etapas 1 e 2.
**Complexidade**: Alta.

1. Criar camada de persistência multiplataforma (`database/storage.native.ts` com SQLite + `database/storage.web.ts` com IndexedDB ou `expo-sqlite` Web devidamente configurado).
2. Criar componente de editor específico para Web (`EditorRich.web.tsx`) mantendo `RichEditor` no nativo, garantindo formatação consistente em HTML limpo.
3. Implementar `services/exportService` (`.native.ts` e `.web.ts`) com suporte a download direto em `.txt`, `.md`, `.html`, `.json` e `.pdf` (impressão/exportação), preservação UTF-8, sanitização de nomes, prevenção de cliques duplicados e fallback para Share Sheet (`navigator.share`) / visualização + cópia no iOS Safari.
4. Adicionar layout responsivo (`maxWidth` centralizado para leitura/escrita em tablets e desktops; liberar orientação adaptativa).

## Etapa 4: Suíte de Testes, Segurança e Validação Multi-Dispositivo
**Dependências**: Etapa 3.
**Complexidade**: Média a Alta.

1. Configurar Jest (`jest-expo`) e `@testing-library/react-native`.
2. Escrever testes unitários (conversores `.txt`/`.md`, sanitizador de nome/HTML, validador de backup JSON) e testes de integração do banco.
3. Atualizar dependências com vulnerabilidades corrigíveis (`npm audit fix` controlado + atualização de SDK quando aplicável).
4. Executar integralmente a matriz de testes reais em **Windows (Chrome, Edge)**, **Android (Chrome, Edge)**, **iPhone (Safari)** e **iPad (Safari)**.

## Etapa 5: Preparação para Lançamento Público e Portfólio
**Dependências**: Etapa 4 aprovada sem bloqueios críticos.
**Complexidade**: Baixa.

1. Gerar build Web estático e/ou builds nativos de produção (`eas build --profile production`).
2. Capturar screenshots reais das telas validadas e publicar página de apresentação usando `docs/PORTFOLIO_BRIEF.md`.
