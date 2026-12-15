# Mapa Completo do Projeto (`PROJECT_MAP.md`)

Este documento mapeia todos os arquivos relevantes do repositório `bytea-texts`, suas responsabilidades, dependências externas e relações internas, excluindo `node_modules/` e `.git/`.

## 1. Estrutura de Diretórios e Arquivos

```text
bytea-texts/
├── app/                          # Rotas do Expo Router (código-fonte ativo das telas)
│   ├── _layout.tsx               # RootLayout: initDB(), ThemeProvider, trava biométrica, Stack Navigator
│   ├── index.tsx                 # HomeScreen ("Biblioteca"): listagem, busca, filtros, FAB
│   ├── config.tsx                # ConfigScreen ("Configurações"): tema, biometria, backup JSON, Sobre
│   └── editor/
│       └── [id].tsx              # EditorScreen: criação/edição rich text, auto-save, PDF, lixeira, tags
├── context/
│   └── ThemeContext.tsx          # Contexto de tema (light/dark BDL v1.0) e flag de biometria (AsyncStorage)
├── database/
│   └── db.ts                     # Camada de acesso SQLite (expo-sqlite) e export/import JSON
├── assets/
│   └── images/
│       ├── bytea-logo.png        # Logotipo exibido em app/config.tsx
│       ├── favicon.png           # Favicon web (app.json)
│       ├── icon.png              # Ícone do app e adaptiveIcon Android (app.json)
│       └── splash-icon.png       # Splash screen (app.json)
├── components/                   # [OBSOLETO / TEMPLATE] Arquivos residuais do create-expo-app (não importados)
│   ├── external-link.tsx
│   ├── haptic-tab.tsx
│   ├── hello-wave.tsx
│   ├── parallax-scroll-view.tsx
│   ├── themed-text.tsx
│   ├── themed-view.tsx
│   └── ui/
│       ├── collapsible.tsx
│       ├── icon-symbol.ios.tsx
│       └── icon-symbol.tsx
├── constants/
│   └── theme.ts                  # [OBSOLETO / TEMPLATE] Paleta/fontes do template Expo (não importado)
├── hooks/                        # [OBSOLETO / TEMPLATE] Hooks do template Expo (não importados)
│   ├── use-color-scheme.ts
│   ├── use-color-scheme.web.ts
│   └── use-theme-color.ts
├── scripts/
│   └── reset-project.js          # Script padrão do template Expo para mover app/ para app-example/
├── app.json                      # Manifesto Expo (nome, versão 2.5.1, scheme byteatexts, plugins, EAS projectId)
├── eas.json                      # Perfis de build EAS (development, preview, production)
├── eslint.config.js              # Configuração flat do ESLint (eslint-config-expo/flat)
├── expo-env.d.ts                 # Tipos gerados pelo Expo
├── package.json                  # Dependências e scripts npm
├── package-lock.json             # Lockfile npm
├── tsconfig.json                 # TypeScript strict + alias @/*
├── README.md                     # README padrão do create-expo-app
├── AGENTS.md                     # Instrução de referência ao Expo SDK 54
└── CLAUDE.md                     # Referência a @AGENTS.md
```

## 2. Mapa de Dependências Internas

O código ativo da aplicação é composto por **apenas 6 arquivos TypeScript/TSX**:

```mermaid
flowchart TD
    Entry["expo-router/entry (package.json)"] --> Layout["app/_layout.tsx"]
    Layout --> DB["database/db.ts"]
    Layout --> Theme["context/ThemeContext.tsx"]
    Layout --> Home["app/index.tsx"]
    Layout --> Editor["app/editor/[id].tsx"]
    Layout --> Config["app/config.tsx"]

    Home --> DB
    Home --> Theme
    Editor --> DB
    Editor --> Theme
    Config --> DB
    Config --> Theme
    Config --> Logo["assets/images/bytea-logo.png"]
```

### Relacionamento entre Módulos

| Arquivo | Importa de | Exporta / Provê |
| :--- | :--- | :--- |
| `app/_layout.tsx` | `context/ThemeContext.tsx`, `database/db.ts` | `RootLayout` (default), `AppContent` (interno) |
| `app/index.tsx` | `database/db.ts`, `context/ThemeContext.tsx` | `HomeScreen` (default), `CardTexto` (interno) |
| `app/editor/[id].tsx` | `database/db.ts`, `context/ThemeContext.tsx` | `EditorScreen` (default) |
| `app/config.tsx` | `database/db.ts`, `context/ThemeContext.tsx`, `assets/images/bytea-logo.png` | `ConfigScreen` (default) |
| `context/ThemeContext.tsx` | `@react-native-async-storage/async-storage` | `ThemeContext`, `ThemeProvider`, `useTheme` |
| `database/db.ts` | `expo-sqlite` | `initDB`, `criarTexto`, `atualizarTexto`, `deletarTexto`, `getTextoPorId`, `buscarTodosTextos`, `atualizarTags`, `alternarLixeira`, `getTagsDoTexto`, `exportarDadosJSON`, `importarDadosJSON` |

## 3. Dependências Externas (`package.json`)

### Dependências de Produção Efetivamente Utilizadas

| Pacote | Versão (`package.json`) | Onde é utilizado |
| :--- | :--- | :--- |
| `expo` | `~54.0.34` | Núcleo do projeto |
| `expo-router` | `~6.0.23` | `app/_layout.tsx`, `app/index.tsx`, `app/editor/[id].tsx`, `app/config.tsx` |
| `react` / `react-dom` / `react-native` | `19.1.0` / `19.1.0` / `0.81.5` | Base React / React Native |
| `expo-sqlite` | `~16.0.10` | `database/db.ts` |
| `@react-native-async-storage/async-storage` | `2.2.0` | `context/ThemeContext.tsx` |
| `react-native-pell-rich-editor` | `^1.10.0` | `app/editor/[id].tsx` |
| `react-native-webview` | `13.15.0` | Peer dependency de `react-native-pell-rich-editor` |
| `lucide-react-native` | `^1.23.0` | Ícones em todas as telas (`_layout`, `index`, `editor/[id]`, `config`) |
| `expo-blur` | `~15.0.8` | `BlurView` no cabeçalho de `app/index.tsx` |
| `expo-haptics` | `~15.0.8` | Feedback tátil em `index.tsx`, `editor/[id].tsx`, `config.tsx` |
| `expo-local-authentication` | `~17.0.8` | Bloqueio biométrico em `app/_layout.tsx` e `app/config.tsx` |
| `expo-print` | `~15.0.8` | Geração de PDF em `app/editor/[id].tsx` |
| `expo-sharing` | `~14.0.8` | Compartilhamento de PDF (`editor/[id].tsx`) e backup JSON (`config.tsx`) |
| `expo-document-picker` | `~14.0.8` | Seleção de arquivo JSON para restauração em `app/config.tsx` |
| `expo-file-system` (via `expo-file-system/legacy`) | implícito via Expo | Escrita/leitura de arquivo JSON em `app/config.tsx` (não declarado diretamente em `package.json`, resolvido transitivamente pelo pacote `expo`) |
| `expo-status-bar` | `~3.0.9` | `app/_layout.tsx`, `app/editor/[id].tsx` |
| `react-native-reanimated` | `~4.1.1` | Animações em `app/index.tsx` |

### Dependências Declaradas em `package.json` Não Utilizadas no Código Ativo

- `@react-navigation/bottom-tabs` (`^7.4.0`): o app usa apenas `Stack` no `expo-router`.
- `expo-keep-awake` (`~15.0.8`): não importado.
- `expo-web-browser` (`~15.0.11`): não importado.
- `expo-symbols` (`~1.0.8`): importado apenas no arquivo morto `components/ui/icon-symbol.ios.tsx`.
- `expo-constants` (`~18.0.13`): não importado diretamente.
- `expo-image` (`~3.0.11`): `app/config.tsx` usa `Image` nativo do `react-native`, não `expo-image`.
- `expo-system-ui` (`~6.0.9`), `expo-font` (`~14.0.11`), `expo-splash-screen` (`~31.0.13` — usado via plugin em `app.json`, sem chamadas imperativas no código).

### Dependências de Desenvolvimento (`devDependencies`)

- `@types/react`: `~19.1.0`
- `eslint`: `^9.25.0`
- `eslint-config-expo`: `~10.0.0`
- `typescript`: `~5.9.2`

## 4. Arquivos Obsoletos / Residuais do Template

Os diretórios `components/`, `constants/` e `hooks/` pertencem ao template padrão do `create-expo-app` e **não possuem nenhum import** em `app/`, `context/` ou `database/`. Além disso, o arquivo `README.md` da raiz também é o texto genérico do template inicial.
