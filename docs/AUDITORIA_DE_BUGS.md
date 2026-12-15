# Auditoria de Bugs, Segurança, Desempenho e UX/UI (`AUDITORIA_DE_BUGS.md`)

Esta auditoria documenta problemas confirmados por inspeção estática do código-fonte e execução de ferramentas de diagnóstico (`npx tsc --noEmit`, `npm run lint`, `npm audit --omit=dev`).

---

## 1. Resultados das Verificações Executadas (Atualizado — Fase 1)

| Verificação | Comando | Resultado Inicial (Auditoria) | Resultado Pós-Fase 1 |
| :--- | :--- | :--- | :--- |
| TypeScript | `npx tsc --noEmit` | Passou (`0` erros, uso amplo de `any`) | **Passou** (`0` erros, tipagem estrita em DB, Theme e telas) |
| ESLint | `npm run lint` (`expo lint`) | 10 warnings, 0 erros | **Passou** (`0` erros, **`0` warnings**) |
| Testes Automatizados | `npm test` | Inexistentes | **15/15 aprovados** (SQLite real via `node:sqlite`) |
| Auditoria de Dependências (Todas) | `npm audit` | Não diferenciado | **53 vulnerabilidades** (34 moderadas, 16 altas, 3 críticas) |
| Auditoria de Dependências (`--omit=dev`) | `npm audit --omit=dev` | 48 vulnerabilidades | **48 vulnerabilidades** (29 moderadas, 16 altas, 3 críticas) — 5 moderadas exclusivas de `devDependencies` |

> [!NOTE]
> `npm audit fix --force` **não foi executado** porque forçaria downgrades/upgrades incompatíveis com Expo SDK 54 (`expo@52.0.49`, `react-native@0.86.3`, `expo-router@58.1.0`). As 3 vulnerabilidades críticas (`cross-spawn`, `shell-quote`, `tar`) residem em tooling de CLI/build transitivo do Expo/RN, e não no runtime do app executado no dispositivo do usuário.

---

## 2. Status dos Bugs Identificados (Atualizado — Fase 1)

| ID | Descrição | Status Pós-Fase 1 |
| :--- | :--- | :--- |
| **BUG-01** | Perda silenciosa de `status`, `favorito`, `arquivado` em `criarTexto` | **CORRIGIDO** (`database/db.ts`, testado) |
| **BUG-02** | Condição de corrida criando registros duplicados no auto-save | **CORRIGIDO** (`utils/editorPersistence.ts`, testado) |
| **BUG-03** | `importarDadosJSON` destrutiva e não atômica | **CORRIGIDO** (`validarBackupJSON` + `withTransactionAsync`, testado) |
| **BUG-04** | Incompatibilidade Web e ausência de download em navegadores | **PENDENTE (Fase Web/Downloads)** — fora do escopo da Fase 1 |
| **BUG-05** | Unmount com async não aguardado e vazamento de timers no Editor | **CORRIGIDO** (`isMountedRef`, `clearTimeout`, `flush()` em `handleVoltar`) |
| **BUG-06** | Falhas silenciosas (`catch` vazio em `gerarPDF`, retorno de `initDB`) | **CORRIGIDO** (`Alert.alert` amigável + tela de erro em `_layout.tsx`) |
| **BUG-07** | Filtros incompletos na Home (`Anotação` e `Outro`) | **PENDENTE (Fase 2 — UX/UI)** |
| **BUG-08** | Busca textual incluía código HTML bruto | **CORRIGIDO** (`stripHtmlToPlainText` em `app/index.tsx`) |
| **BUG-09** | `SCREEN_HEIGHT` estático e `SafeArea` hardcoded | **PARCIALMENTE CORRIGIDO** (`useWindowDimensions` no Editor; `useSafeAreaInsets` pendente para Fase 2) |
| **BUG-10** | `Keyboard.addListener` e `androidLayerType: 'software'` | **PENDENTE (Fase 2 — Mobile UX)** |
| **BUG-11** | `ScrollView` na Home e N+1 em Tags | **PARCIALMENTE CORRIGIDO** (`atualizarTags` transacional + delay limitado na Home; `FlatList` pendente para Fase 2) |
| **SEC-01** | Injeção HTML/XSS em `gerarPDF` | **CORRIGIDO** (`buildPdfHtml` com `escapeHtml` + `sanitizeHtml`, testado) |
| **SEC-02** | Importação JSON sem validação de schema | **CORRIGIDO** (`validarBackupJSON`, testado) |
| **SEC-03** | Biometria sem verificação de hardware/try-catch no `_layout.tsx` | **CORRIGIDO** (`hasHardwareAsync` + `isEnrolledAsync` + `try/catch`) |

---

## 2.1. Histórico Detalhado dos Bugs Auditados

### [CRÍTICO] BUG-01: Perda silenciosa de `status`, `favorito` e `arquivado` ao criar novo texto
- **Evidência**: `database/db.ts:61-68` (`criarTexto`) e `app/editor/[id].tsx:82-84`.
- **Causa**: `criarTexto(titulo, conteudo, classe)` insere apenas `(titulo, conteudo, classe)`. Se o usuário abrir `/editor/novo` e alterar `Status`, `Favoritar` ou `Arquivar` antes do primeiro auto-save (1,5s), o `INSERT` ignora esses campos.
- **Impacto**: Perda de metadados definidos pelo usuário na criação.

### [CRÍTICO] BUG-02: Condição de corrida criando registros duplicados
- **Evidência**: `app/editor/[id].tsx:74-87` (`executarPersistenciaInviolavel`), linhas 102, 109, 192, 203, 226, 252.
- **Causa**: `executarPersistenciaInviolavel` lê `dadosSalvarRef.current.currentId`. Se disparada duas vezes antes do `setCurrentId(novoId)` concluir (ex.: `onBlur` + timer de 1,5s + botão voltar), ambas as execuções veem `currentId === null` e executam `criarTexto(...)`.
- **Impacto**: Duplicação de textos no SQLite.

### [CRÍTICO] BUG-03: Restauração de backup (`importarDadosJSON`) destrutiva e não atômica
- **Evidência**: `database/db.ts:154-184` (`importarDadosJSON`).
- **Causa**: Executa `DELETE FROM TextoTags; DELETE FROM Tags; DELETE FROM Textos;` fora de uma transação (`withTransactionAsync`) e sem validar os campos de cada item de `data.textos` (como `classe NOT NULL`).
- **Impacto**: Se um registro do JSON estiver malformado ou causar erro de constraint, toda a biblioteca do usuário é apagada irreversivelmente.

### [CRÍTICO] BUG-04: Incompatibilidade estrutural com Web e ausência de download em navegadores
- **Evidência**: `app.json:24-27` (`web.output: "static"`), `app/editor/[id].tsx:8, 184, 241`, `app/config.tsx:6-8, 52-55`, `database/db.ts:1`.
- **Causa**:
  - `react-native-pell-rich-editor` depende de `react-native-webview`, que não é suportado na Web.
  - `FileSystem.documentDirectory` (`expo-file-system/legacy`) e `Print.printToFileAsync` não geram arquivos baixáveis em navegadores.
  - `expo-sqlite` na Web exige configuração de WASM e cabeçalhos COOP/COEP ausentes.
- **Impacto**: O aplicativo declara suporte Web em `app.json`/`package.json`, mas suas funções principais não operam no navegador.

### [ALTO] BUG-05: Unmount com async não aguardado e vazamento de timers no Editor
- **Evidência**: `app/editor/[id].tsx:102, 108-110, 143-150, 192`.
- **Causa**:
  - Cleanup `return () => { executarPersistenciaInviolavel(); }` não pode ser aguardado pelo React e compete com `buscarTodosTextos()` em `app/index.tsx` (`useFocusEffect`).
  - `setTimeout(() => setStatusSalvamento(dadosSalvarRef.current.statusDoc), 1200)` dentro do auto-save (linha 109) nunca é limpo no unmount, podendo disparar atualização de estado em componente desmontado.
  - `setTimeout` em `abrirDialogExclusao` (linhas 143-144) também não é limpo no unmount.

### [ALTO] BUG-06: Falhas silenciosas (`catch` vazio e retorno ignorado de `initDB`)
- **Evidência**:
  - `app/editor/[id].tsx:184`: `gerarPDF` possui `catch (error) {}` vazio — se a geração de PDF falhar, o usuário não recebe nenhum aviso.
  - `app/_layout.tsx:85`: `await initDB()` ignora o retorno `false` em caso de erro crítico no banco.
  - `database/db.ts:90-92, 141-143`: `getTextoPorId` e `getTagsDoTexto` ocultam exceções retornando `null`/`''`.

### [ALTO] BUG-07: Filtros incompletos na Home para classes `Anotação` e `Outro`
- **Evidência**: `app/index.tsx:11` (`FILTROS`) vs `app/editor/[id].tsx:14` (`CLASSES_OPCOES`).
- **Causa**: A classe padrão de qualquer nova nota é `'Anotação'`, mas `FILTROS` contém apenas `["Todos", "Poemas", "Histórias", "Contos", "Arquivados", "Lixeira"]`.

### [MÉDIO] BUG-08: Busca textual inclui código HTML bruto
- **Evidência**: `app/index.tsx:134`.
- **Causa**: `t.conteudo.toLowerCase().includes(termo)` pesquisa sobre o HTML armazenado em vez do texto limpo (ao contrário de `resumo` na linha 51).

### [MÉDIO] BUG-09: `SCREEN_HEIGHT` estático e `SafeArea` hardcoded
- **Evidência**: `app/editor/[id].tsx:15, 343, 351, 355, 362`; `app/index.tsx:208`; `app/config.tsx:202`.
- **Causa**: `Dimensions.get('window').height` é calculado uma única vez na carga do módulo (quebra em rotação de tela, tablets/iPadOS split-view e web). Espaçamentos superiores usam valores fixos (`56`, `42`, `64`, `96`) em vez de `useSafeAreaInsets()`.

### [MÉDIO] BUG-10: `Keyboard.addListener` e `androidLayerType: 'software'`
- **Evidência**: `app/editor/[id].tsx:115-121, 255`.
- **Causa**: A barra flutuante translada `-e.endCoordinates.height` tanto no iOS quanto no Android; no Android com `edgeToEdgeEnabled: true` e redimensionamento de janela, isso pode deslocar a barra incorretamente. Além disso, `androidLayerType: 'software'` desativa aceleração por hardware na WebView.

### [MÉDIO] BUG-11: Desempenho de renderização na Home e N+1 em Tags
- **Evidência**: `app/index.tsx:175, 185`; `database/db.ts:112-125`.
- **Causa**: `ScrollView` renderiza todos os cards simultaneamente com atraso incremental `delay(index * 40)`. Em `atualizarTags`, cada tag executa 3 queries sequenciais sem transação.

---

## 3. Auditoria de Segurança

### Confirmados / Observáveis no Código
1. **Injeção de HTML / XSS em `gerarPDF` (`app/editor/[id].tsx:184`)**:
   - `titulo` é interpolado diretamente em `<h1>${titulo || 'Sem título'}</h1>` sem escape de entidades HTML (`<`, `>`, `&`, `"`).
   - `conteudo` é HTML livre vindo do `RichEditor` sem sanitização antes de ser renderizado pelo motor de PDF (`expo-print`) ou em eventual visualização Web.
2. **Importação JSON sem validação de schema (`database/db.ts:154-184`)**:
   - `JSON.parse(jsonString)` confia inteiramente na estrutura de entrada, verificando apenas `if (!data.textos)`. Campos como `id`, `classe`, `criado_em` não são validados quanto a tipo ou tamanho.
3. **Autenticação Biométrica sem verificação de disponibilidade na inicialização (`app/_layout.tsx:26-37`)**:
   - `solicitarBiometria` chama `LocalAuthentication.authenticateAsync(...)` sem verificar `hasHardwareAsync()`/`isEnrolledAsync()` e sem `try/catch`. Em ambiente sem suporte (ou se o usuário remover a biometria do sistema depois de ativar no app), pode gerar erro não tratado ou bloqueio de acesso.
4. **Exposição de Informações / Consistência**:
   - Não foram encontrados segredos, tokens, senhas ou chaves de API expostos no código-fonte.

### Dependências Vulneráveis (`npm audit --omit=dev`)
A execução de `npm audit --omit=dev` reportou **48 vulnerabilidades** (29 moderadas, 16 altas, 3 críticas):
- **Críticas (3)**: `cross-spawn` (7.0.0–7.1.0), `shell-quote` (<=1.10.0), `tar` (<=8.0.1) — presentes na árvore de tooling/CLI do Expo/React Native (`@expo/cli`, `cacache`, etc.), afetando ambiente de build/desenvolvimento e empacotamento, não diretamente o runtime cliente do app.
- **Altas relevantes**: `decode-uri-component` (via `query-string` -> `expo-router` / `@react-navigation/core`), `postcss` (via `@expo/metro-config`), `ws`, `undici`, `node-forge`, `js-yaml`, `@xmldom/xmldom`, `browserslist`.
- **Moderadas relevantes**: `css-what` (via `css-select` -> `react-native-svg` -> `lucide-react-native`, sem fix disponível no momento), `glob`, `minimatch`, `uuid`, `terser`.

---

## 4. Auditoria de UX e UI (Separada)

### Problemas de UX (Experiência e Fluxo)
1. **Botões mortos em Configurações (`app/config.tsx:177-190`)**: `"Ver código fonte (GitHub)"` e `"Licenças de Código Aberto"` têm chevron (`>`), mas não abrem nada.
2. **Rótulo enganoso (`app/config.tsx:129`)**: `"Salvar Cópia (Drive)"` sugere sincronização com Google Drive, mas apenas abre a folha de compartilhamento local.
3. **Ausência de feedback ao gerar PDF ou salvar**: `gerarPDF` não mostra indicador de carregamento e silencia erros; botão voltar não indica se o salvamento assíncrono concluiu.
4. **Filtros faltantes na Home**: Usuário cria textos como `"Anotação"` (padrão) ou `"Outro"`, mas não consegue filtrá-los nos chips da Home.
5. **Inconsistência de versão**: `2.5.0 (Build 412)` exibido na UI vs `2.5.1` em `app.json` vs `1.0.0` em `package.json`.
6. **Falta de funcionalidade de exportação/download individual em texto (`.txt` / `.md`)**: Apenas PDF e JSON completo da biblioteca existem.

### Problemas de UI (Interface Visual, Responsividade e Acessibilidade)
1. **Acessibilidade ausente**: Nenhum componente usa `accessibilityLabel`, `accessibilityRole` ou `accessibilityHint`. Botões de ícone (`ChevronLeft`, `MoreHorizontal`, `Plus`, `Settings`, `Edit2`) são inacessíveis para leitores de tela (TalkBack / VoiceOver).
2. **Skeleton desalinhado (`app/editor/[id].tsx:355`)**: Posicionado com `position: 'absolute', top: 180/160`, podendo sobrepor títulos longos com quebra de linha (`titleInput` é `multiline`).
3. **Alvo de toque reduzido**: Alguns ícones (`iconButton` com `padding: 8` no editor) podem ficar abaixo do recomendado de 44×44pt/48×48dp.
4. **Orientação travada e falta de layout responsivo**: `app.json` trava `"orientation": "portrait"` e não há adaptação de largura máxima (`maxWidth`) para tablets (iPad) ou desktop Web.
5. **Contraste no tema escuro (`context/ThemeContext.tsx:52`)**: `textHint: '#4B5563'` sobre `bg: '#0D1117'` ou `surface: '#111827'` apresenta baixo contraste para placeholders.
