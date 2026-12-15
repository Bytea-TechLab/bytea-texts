# Estudo de Compatibilidade Móvel (`MOBILE_COMPATIBILITY.md`)

Este documento analisa o comportamento atual do **Bytea Texts** em dispositivos móveis (Android, iOS e iPadOS) tanto no formato **nativo (Expo/React Native)** quanto no formato **Web (navegadores móveis)**, com foco especial em edição, persistência e download de arquivos.

> [!IMPORTANT]
> Nenhuma afirmação de compatibilidade neste documento assume funcionamento sem teste real no dispositivo/navegador alvo. Onde o comportamento não foi testado em hardware físico nesta etapa, ele está marcado como análise técnica baseada nas APIs usadas no código.

---

## 1. Diagnóstico da Versão Atual por Plataforma

| Plataforma / Ambiente | Execução Geral | Persistência (`expo-sqlite`) | Editor Rich Text (`WebView`) | Biometria | Exportação / Download |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Android (Nativo)** | Suportado | Suportado | Suportado (com `androidLayerType: 'software'`) | Suportado | Apenas via `Sharing.shareAsync` (PDF / JSON) |
| **iOS / iPadOS (Nativo)** | Suportado (portrait) | Suportado | Suportado (WKWebView) | Suportado | Apenas via `Sharing.shareAsync` (PDF / JSON) |
| **Android (Chrome / Edge Web)** | **Quebrado / Parcial** | **Incompatível** sem config WASM/headers | **Quebrado** (`WebView` sem suporte web) | **Incompatível** | **Não implementado** |
| **iOS / iPadOS (Safari Web)** | **Quebrado / Parcial** | **Incompatível** sem config WASM/headers | **Quebrado** (`WebView` sem suporte web) | **Incompatível** | **Não implementado** |
| **Desktop (Chrome / Edge Web)** | **Quebrado / Parcial** | **Incompatível** sem config WASM/headers | **Quebrado** (`WebView` sem suporte web) | **Incompatível** | **Não implementado** |

---

## 2. Análise Detalhada: Navegadores Android (Chrome, Edge e Chromium)

Para a futura versão Web/PWA do Bytea Texts funcionar com confiabilidade no Android:

### 2.1. Download via `Blob` e `URL.createObjectURL`
- **Comportamento**: Chrome, Edge e navegadores baseados em Chromium no Android suportam criação de `Blob` UTF-8 e disparo programático de `<a href={blobUrl} download="arquivo.ext">`.
- **Preservação de Nome e Extensão**: O atributo `download` é respeitado pelo Chromium Android na maioria dos casos, porém caracteres inválidos de sistema de arquivos (`/ \ : * ? " < > |`) devem ser sanitizados; caso contrário, o gerenciador de downloads pode substituir ou truncar o nome.
- **MIME Types Corretos**:
  - `.txt`: `text/plain;charset=utf-8` (no Android, omitir `charset=utf-8` pode causar problemas de acentuação em visualizadores locais).
  - `.md`: `text/markdown;charset=utf-8` (alguns dispositivos Android sem app associado a `.md` podem renomear para `.md.txt` se o MIME for `text/plain`; usar `text/markdown;charset=utf-8` ou `application/octet-stream` quando necessário, validando em teste real).
  - `.html`: `text/html;charset=utf-8`
  - `.json`: `application/json;charset=utf-8`
  - `.pdf`: `application/pdf`
- **Downloads de Arquivos Grandes**: Criar strings/Blobs gigantes em memória pode pressionar abas em dispositivos Android de entrada. Para textos longos, construir o `Blob` em chunks (`new Blob([part1, part2], { type })`) e revogar a URL temporária (`URL.revokeObjectURL`) com atraso seguro (ex.: 10s–60s após o clique, nunca imediatamente no mesmo tick) evita falha no gerenciador de downloads assíncrono do Android.
- **Limitação em WebViews In-App (Instagram, WhatsApp, etc.)**: WebViews embutidas no Android frequentemente **bloqueiam** downloads via `blob:` URL. A aplicação deve detectar ou oferecer fallback (cópia para área de transferência ou abertura em navegador externo).

---

## 3. Análise Detalhada: iOS e iPadOS (Safari e WebKit)

No iOS e iPadOS, **todos** os navegadores (Safari, Chrome, Edge, Firefox) utilizam o motor **WebKit** e compartilham suas restrições.

### 3.1. Comportamento do Atributo `download` e `Blob` URLs
- **Safari iOS/iPadOS**: Suporta `Blob` e `<a download>` a partir de versões modernas (iOS 13+), exibindo um prompt nativo *"Deseja baixar ...?"* que salva na pasta **Downloads** do app **Arquivos**.
- **Limitação importante**:
  - O disparo **precisa** ocorrer dentro da pilha síncrona de um gesto do usuário (`onClick` / `onPress`). Se houver `await` demorado (ex.: consulta pesada ou geração de PDF assíncrona) antes de clicar no `<a download>`, o WebKit pode bloquear o download ou tratá-lo como pop-up bloqueado.
  - Em **PWAs instaladas na Tela de Início (standalone mode)** no iOS, o comportamento de `<a download>` com `blob:` historicamente apresenta inconsistências (às vezes abre o conteúdo na própria janela sem barra de navegação, prendendo o usuário).

### 3.2. Abertura em Visualizadores vs. Salvamento no App Arquivos vs. Share Sheet
- Para formatos como `.txt` ou `.pdf`, o iOS pode abrir o arquivo em um visualizador embutido (Quick Look) em vez de salvar diretamente, permitindo que o usuário toque no ícone de Compartilhar para escolher **"Salvar em Arquivos"**.
- **Web Share API (`navigator.share({ files: [file] })`)**:
  - Quando suportada no Safari iOS/iPadOS (`navigator.canShare?.({ files: [file] })`), abre a **folha nativa do iOS**, permitindo salvar diretamente no app **Arquivos**, enviar por AirDrop, Mensagens, Mail, etc.
  - **Restrição crítica**: `navigator.share` exige ativação por gesto do usuário (user gesture) e pode falhar se houver processamento assíncrono longo antes da chamada.

### 3.3. Limitações de Memória e Processamento no WebKit
- O WebKit impõe limites rígidos de memória por aba (especialmente em iPhones com 3–4 GB de RAM). Geração de PDF client-side pesada ou manipulação de backups JSON muito grandes em memória pode causar reload silencioso da aba (*"A problem repeatedly occurred"*).

---

## 4. Responsividade e Experiência em Telas Pequenas e Tablets

### Problemas Atuais no Código
1. `app.json:6` fixa `"orientation": "portrait"`, impedindo uso confortável em iPad landscape ou desktops.
2. `app/editor/[id].tsx:15` captura `Dimensions.get('window').height` estaticamente fora do componente. Em iPadOS (Split View / Slide Over) e Web (redimensionamento de janela), `panY` do Bottom Sheet fica dessincronizado.
3. Ausência de `useSafeAreaInsets()`: cabeçalhos e barras flutuantes usam `paddingTop` fixos (`56`, `42`, `64`), arriscando colisão com Dynamic Island / notch / barras de gestos.
4. No desktop/tablet Web, os cards de `app/index.tsx` e o editor de `app/editor/[id].tsx` se estendem por 100% da largura sem `maxWidth` de leitura (ideal entre `720px` e `840px` centralizado).

---

## 5. Estratégia Recomendada de Compatibilidade Móvel

1. **Detecção de Capacidades em Runtime (Feature Detection)**, nunca apenas `User-Agent` frágil:
   - Verificar `Platform.OS` (`ios`, `android`, `web`).
   - Na Web, verificar `typeof navigator.share === 'function'`, `navigator.canShare`, suporte a `Blob` e modo standalone (`window.matchMedia('(display-mode: standalone)').matches`).
2. **Camada de Abstração de Plataforma**:
   - **Armazenamento**: `expo-sqlite` no nativo; na Web, configurar `expo-sqlite` com worker/OPFS + headers COOP/COEP ou abstração com IndexedDB para não depender de WASM bloqueado.
   - **Editor**: `RichEditor` no nativo; editor Web nativo (`contenteditable` / TipTap / textarea Markdown-HTML) via arquivo `.web.tsx` específico.
   - **Biometria**: `expo-local-authentication` no nativo com fallback seguro; na Web, ocultar/desabilitar bloqueio biométrico local ou oferecer PIN opcional, evitando travamento.
