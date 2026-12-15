# Documentação Funcional (`DOCUMENTACAO_FUNCIONAL.md`)

Este documento apresenta a engenharia reversa de todas as funcionalidades identificadas no código-fonte real do **Bytea Texts**.

## Legenda de Classificação

- **IMPLEMENTADA E FUNCIONAL**: funciona conforme esperado no código analisado (respeitando a plataforma alvo atual).
- **IMPLEMENTADA COM PROBLEMAS**: existe e executa, mas possui bugs de lógica, UX, estabilidade ou segurança.
- **PARCIALMENTE IMPLEMENTADA**: fluxo incompleto ou limitado a cenários específicos.
- **NÃO IMPLEMENTADA**: interface ou rótulo existe, mas não há comportamento real.
- **OBSOLETA**: código residual sem uso na aplicação.

---

## Resumo Quantitativo (Atualizado — Pós-Fase 2)

| Classificação | Quantidade |
| :--- | :---: |
| IMPLEMENTADA E FUNCIONAL | 15 |
| IMPLEMENTADA COM PROBLEMAS | 2 |
| PARCIALMENTE IMPLEMENTADA | 2 |
| NÃO IMPLEMENTADA | 1 |
| OBSOLETA | 0 (código morto removido na Fase 1) |
| **Total mapeado** | **20** |

> [!NOTE]
> Após as Fases 1 e 2, as pendências restantes concentram-se no suporte **Web / Sistema Universal de Downloads** (previstos para a Fase 3) e na validação física em dispositivos móveis.

---

## Catálogo Detalhado de Funcionalidades

### 1. Listagem da Biblioteca de Textos
- **Objetivo**: Exibir todos os textos salvos ordenados por data de atualização decrescente com virtualização e carregamento incremental.
- **Localização**: `app/index.tsx` (`HomeScreen`, `CardTexto`), `database/db.ts` (`buscarTextosPaginados`, `buscarTodosTextos`), `utils/library.ts` (`prepareLibraryItems`).
- **Como funciona**: Usa `FlatList` virtualizada com `React.memo`, pré-computação única de texto limpo/tags/data e paginação de 50 itens.
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 2. Busca Textual
- **Objetivo**: Filtrar textos por título, conteúdo limpo ou tags de forma insensível a acentos.
- **Localização**: `app/index.tsx`, `utils/library.ts` (`normalizeSearchText`, `filterLibraryItems`).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 3. Filtros por Categoria / Estado
- **Objetivo**: Filtrar textos por `Todos`, `Favoritos`, `Anotações`, `Poemas`, `Histórias`, `Contos`, `Outros`, `Arquivados` e `Lixeira`.
- **Localização**: `app/index.tsx`, `utils/library.ts` (`LIBRARY_FILTERS`, `filterLibraryItems`).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 4. Criação de Novo Texto
- **Objetivo**: Criar um novo documento a partir do botão flutuante (`+`).
- **Localização**: `app/index.tsx` (linhas 193-201), `app/editor/[id].tsx` (`id === 'novo'`), `database/db.ts` (`criarTexto`).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**:
  1. `criarTexto` não grava `status`, `favorito` nem `arquivado`; alterações feitas antes do primeiro auto-save são perdidas (`database/db.ts:61-68`).
  2. Possível condição de corrida gerando registros duplicados se `executarPersistenciaInviolavel` rodar antes da atualização de `currentId` (`app/editor/[id].tsx:74-87`).

### 5. Edição de Texto Rico (Rich Text) e Listas Inteligentes
- **Objetivo**: Permitir formatação (negrito, itálico, sublinhado, tachado, H1, H2, listas, alinhamento) e continuação automática de listas numeradas/alfabéticas.
- **Localização**: `app/editor/[id].tsx` (linhas 173, 241-277).
- **Como funciona**: Usa `RichEditor` + `RichToolbar` (`react-native-pell-rich-editor` sobre `WebView`) e injeta `scriptListasInteligentes` via `injectJavascript`.
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**: Incompatível com Web (`WebView`), skeleton com `setTimeout(400)` frágil, `androidLayerType: 'software'`, e barra flutuante de teclado sem tratamento adequado para diferenças de `adjustResize` no Android.

### 6. Salvamento Automático (Auto-save) e Persistência ao Sair
- **Objetivo**: Salvar alterações automaticamente após 1,5s de inatividade e ao sair da tela.
- **Localização**: `app/editor/[id].tsx` (linhas 74-111, 192, 203).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**: `useEffect` de cleanup chama `executarPersistenciaInviolavel()` sem `await` (corrida com `useFocusEffect` da Home); timers internos de `setStatusSalvamento` não são limpos no unmount; `useEffect` possui dependências ausentes apontadas pelo ESLint.

### 7. Modo Leitura vs. Modo Edição
- **Objetivo**: Abrir textos existentes em modo leitura e alternar para edição pelo botão lápis/check.
- **Localização**: `app/editor/[id].tsx` (linhas 39, 201-203, 226, 252).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 8. Modo Tela Cheia (Fullscreen)
- **Objetivo**: Ocultar barra de status e cabeçalho durante a leitura.
- **Localização**: `app/editor/[id].tsx` (linhas 40, 113, 188, 201, 209-216).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 9. Gestão de Metadados (Status, Classe, Favorito, Arquivar, Tags)
- **Objetivo**: Classificar e organizar o documento pelo Bottom Sheet.
- **Localização**: `app/editor/[id].tsx` (linhas 280-320), `database/db.ts` (`atualizarTexto`, `atualizarTags`).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**: Perda de `status`/`favorito`/`arquivado` em criação inicial (`criarTexto`); `atualizarTags` sem transação SQLite.

### 10. Lixeira (Soft Delete), Restauração e Exclusão Definitiva
- **Objetivo**: Mover textos para a lixeira, restaurá-los ou apagá-los permanentemente com diálogo de confirmação.
- **Localização**: `app/editor/[id].tsx` (linhas 140-158, 175-183, 218-223, 322-335), `database/db.ts` (`alternarLixeira`, `deletarTexto`).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL** (em plataformas com SQLite funcional).

### 11. Compartilhamento de Texto Puro
- **Objetivo**: Enviar título e texto sem HTML pelo menu de compartilhamento do sistema.
- **Localização**: `app/editor/[id].tsx` (linha 300).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL** (via `Share.share` nativo).

### 12. Exportação / Geração de PDF
- **Objetivo**: Gerar arquivo PDF do texto atual e abrir folha de compartilhamento.
- **Localização**: `app/editor/[id].tsx` (linha 184).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**:
  1. `catch (error) {}` vazio silencia qualquer falha sem feedback ao usuário.
  2. Interpolação direta de `titulo` e `conteudo` no HTML sem sanitização/escape (risco de XSS/injeção HTML).
  3. Não funciona na Web (`Print.printToFileAsync` não gera arquivo baixável na Web).

### 13. Tema Claro / Escuro
- **Objetivo**: Alternar tema visual e persistir escolha em `AsyncStorage`.
- **Localização**: `context/ThemeContext.tsx`, `app/config.tsx` (linhas 20-23, 107-113).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 14. Bloqueio Biométrico ("Bytea Security")
- **Objetivo**: Exigir biometria/PIN do dispositivo ao abrir o aplicativo.
- **Localização**: `app/_layout.tsx` (linhas 11-60), `app/config.tsx` (linhas 25-44, 115-121).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**: `app/_layout.tsx` não trata erro/indisponibilidade de `authenticateAsync` em plataformas sem suporte (ex.: Web) e não verifica `hasHardwareAsync`/`isEnrolledAsync` na inicialização caso a preferência já esteja salva.

### 15. Backup em JSON ("Salvar Cópia (Drive)")
- **Objetivo**: Exportar toda a base SQLite em um arquivo `.json` e compartilhar.
- **Localização**: `app/config.tsx` (linhas 46-59, 126-132), `database/db.ts` (`exportarDadosJSON`).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**: Rótulo menciona `"Drive"` de forma enganosa (não há integração com Google Drive; apenas `Sharing.shareAsync`); falha na Web porque `FileSystem.documentDirectory` é `null`.

### 16. Restauração de Biblioteca via JSON
- **Objetivo**: Importar arquivo `.json` de backup substituindo a biblioteca atual.
- **Localização**: `app/config.tsx` (linhas 61-85, 134-140), `database/db.ts` (`importarDadosJSON`).
- **Classificação**: **IMPLEMENTADA COM PROBLEMAS**
- **Problemas**: `importarDadosJSON` apaga todas as tabelas **fora de uma transação** antes de inserir os dados importados. Qualquer erro no arquivo causa perda irreversível dos dados existentes.

### 17. Download Direto de Arquivos pelo Navegador (Desktop/Mobile Web)
- **Objetivo**: Baixar textos em `.txt`, `.md`, `.html` ou `.pdf` diretamente no navegador.
- **Localização**: Inexistente no código atual.
- **Classificação**: **NÃO IMPLEMENTADA**

### 18. Link "Ver código fonte (GitHub)"
- **Objetivo**: Abrir repositório oficial `https://github.com/Bytea-TechLab/bytea-texts` via `Linking.openURL`.
- **Localização**: `app/config.tsx` (`handleAbrirGitHub`).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 19. Link "Licenças de Código Aberto"
- **Objetivo**: Exibir modal com as licenças das bibliotecas open-source utilizadas.
- **Localização**: `app/config.tsx` (`OPEN_SOURCE_LICENSES`, modal de licenças).
- **Classificação**: **IMPLEMENTADA E FUNCIONAL**

### 20. Suporte Web / Responsividade Desktop
- **Objetivo**: Executar a aplicação na Web (`expo start --web`, `web.output: "static"`).
- **Localização**: `app.json` (linhas 24-27), `package.json` (`"web": "expo start --web"`).
- **Classificação**: **PARCIALMENTE IMPLEMENTADA**
- **Problemas**: `expo-sqlite`, `react-native-pell-rich-editor` (`WebView`), `expo-local-authentication` e `expo-file-system/legacy` não possuem adaptação Web no código atual.

### 21. Componentes e Hooks do Template Inicial
- **Objetivo**: Componentes de exemplo do `create-expo-app`.
- **Localização**: `components/*`, `constants/theme.ts`, `hooks/*`.
- **Classificação**: **OBSOLETA** (nenhum import ativo no app).
