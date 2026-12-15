# Bytea Texts

Aplicativo de escrita criativa e gerenciamento de notas e textos desenvolvido pela **Bytea TechLab**, construído com **React Native**, **Expo (SDK 54)**, **Expo Router** e **SQLite** local.

> [!NOTE]
> Este diretório (`docs/`) contém a documentação técnica, auditoria de código, estudo de compatibilidade móvel/downloads e especificação de evolução produzidos na fase de engenharia reversa da versão atual.

## Visão Geral

O **Bytea Texts** permite criar, editar em texto rico (HTML), organizar por classes literárias (`Anotação`, `Poema`, `História`, `Conto`, `Outro`), atribuir status de progresso (`Rascunho`, `Em andamento`, `Concluído`), favoritar, arquivar, mover para a lixeira, exportar em PDF/JSON e proteger a biblioteca com autenticação biométrica do dispositivo.

### Inconsistência de Versão Identificada

| Origem | Versão Declarada |
| :--- | :--- |
| `package.json` | `1.0.0` |
| `app.json` | `2.5.1` |
| `app/config.tsx` (tela Sobre) | `2.5.0 (Build 412)` |

## Stack Tecnológica Atual

- **Framework**: Expo `~54.0.34` / React Native `0.81.5` / React `19.1.0`
- **Roteamento**: `expo-router` `~6.0.23` (file-based routing com `typedRoutes: true`)
- **Linguagem**: TypeScript `~5.9.2` (`strict: true`)
- **Banco de Dados Local**: `expo-sqlite` `~16.0.10` (`bytea_textos.db`)
- **Preferências Locais**: `@react-native-async-storage/async-storage` `2.2.0`
- **Editor Rich Text**: `react-native-pell-rich-editor` `^1.10.0` + `react-native-webview` `13.15.0`
- **UI & Animações**: `lucide-react-native`, `expo-blur`, `react-native-reanimated`, `expo-haptics`
- **Segurança & Sistema**: `expo-local-authentication`, `expo-file-system` (via `/legacy`), `expo-sharing`, `expo-document-picker`, `expo-print`

## Requisitos de Execução

- **Node.js**: LTS compatível com Expo SDK 54 (v20+ recomendado)
- **npm**: incluído com Node.js
- **Para Android/iOS nativo**: Expo Go ou Development Build (`eas.json` configurado para `development`, `preview` e `production`)

## Como Executar

1. Instalar dependências:
   ```bash
   npm install
   ```
2. Iniciar servidor Expo:
   ```bash
   npx expo start
   ```
3. Atalhos definidos em `package.json`:
   - `npm run android` — abre no emulador/dispositivo Android
   - `npm run ios` — abre no simulador/dispositivo iOS
   - `npm run web` — inicia versão Web (**atenção**: funcionalidades centrais como SQLite e RichEditor WebView apresentam limitações/incompatibilidades na Web na versão atual; veja `docs/MOBILE_COMPATIBILITY.md`)
   - `npm run lint` — executa `expo lint` (ESLint)

## Índice da Documentação

1. [PROJECT_MAP.md](./PROJECT_MAP.md) — Mapa completo de arquivos, dependências e relações entre módulos.
2. [DOCUMENTACAO_TECNICA.md](./DOCUMENTACAO_TECNICA.md) — Arquitetura, schema SQLite, fluxo de execução e integrações.
3. [DOCUMENTACAO_FUNCIONAL.md](./DOCUMENTACAO_FUNCIONAL.md) — Engenharia reversa e classificação de todas as funcionalidades.
4. [AUDITORIA_DE_BUGS.md](./AUDITORIA_DE_BUGS.md) — Bugs, riscos de segurança, problemas de UX/UI e resultados de análise estática.
5. [MOBILE_COMPATIBILITY.md](./MOBILE_COMPATIBILITY.md) — Análise de compatibilidade Android, iOS/iPadOS e navegadores móveis.
6. [DOWNLOAD_SYSTEM.md](./DOWNLOAD_SYSTEM.md) — Diagnóstico do sistema atual de exportação/compartilhamento e especificação de downloads.
7. [TEST_PLAN.md](./TEST_PLAN.md) — Matriz de testes executados e pendentes por plataforma e navegador.
8. [ROADMAP.md](./ROADMAP.md) — Plano de evolução em fases com prioridades e dependências.
9. [PRODUCT_SPECIFICATION.md](./PRODUCT_SPECIFICATION.md) — Especificação técnica e requisitos funcionais/não funcionais da futura versão.
10. [PORTFOLIO_BRIEF.md](./PORTFOLIO_BRIEF.md) — Material base factual para apresentação do produto no portfólio da Bytea TechLab.
