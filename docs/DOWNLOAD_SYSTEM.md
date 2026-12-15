# Sistema de Downloads e Exportação (`DOWNLOAD_SYSTEM.md`)

## 1. Diagnóstico da Implementação Atual

Na versão atual do código-fonte, **não existe um sistema de download de arquivos para navegadores**. As únicas funcionalidades de saída de dados existentes são voltadas exclusivamente para ambientes nativos iOS/Android:

### 1.1. Geração e Compartilhamento de PDF (`app/editor/[id].tsx:184`)
```ts
const gerarPDF = async () => {
  fecharMenu();
  const htmlTemplate = `<html>...<h1>${titulo || 'Sem título'}</h1> <div class="content">${conteudo}</div> ...</html>`;
  try {
    const { uri } = await Print.printToFileAsync({ html: htmlTemplate });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { dialogTitle: 'Partilhar Documento' });
  } catch (error) {}
};
```
**Limitações identificadas**:
- `Print.printToFileAsync` não funciona na Web para gerar arquivo baixável.
- `catch (error) {}` vazio oculta falhas do usuário.
- Não há sanitização HTML de `titulo` nem `conteudo`.
- Não há estado de carregamento/progresso durante a renderização do PDF.
- Não permite definir o nome do arquivo PDF gerado (usa nome temporário gerado pelo Expo Print).

### 1.2. Exportação de Backup JSON (`app/config.tsx:46-59`)
```ts
const fileUri = `${FileSystem.documentDirectory}bytea_backup_${dataFormatada}.json`;
await FileSystem.writeAsStringAsync(fileUri, dadosJson, { encoding: 'utf8' });
if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: 'Guardar Cópia de Segurança' });
```
**Limitações identificadas**:
- Usa `expo-file-system/legacy` e `FileSystem.documentDirectory`, que é `null` na Web.
- Na Web, `Sharing.isAvailableAsync()` pode falhar ou exigir Web Share Level 2, não realizando download direto no navegador.
- O arquivo temporário salvo em `documentDirectory` nunca é removido após o compartilhamento (acúmulo de lixo em disco ao longo do tempo).

### 1.3. Compartilhamento de Texto Puro (`app/editor/[id].tsx:300`)
- Usa `Share.share({ message: `${titulo}\n\n${textoLimpo}` })`. Não cria arquivo nem preserva formatação ou extensão.

---

## 2. Especificação do Novo Sistema de Downloads (Desktop + Mobile Web + Nativo)

Para atender aos requisitos de download direto no navegador (Windows Chrome/Edge, Android Chrome/Edge, iPhone/iPad Safari) e no app nativo, deve-se implementar um serviço dedicado `services/exportService.ts` (com variantes `.native.ts` e `.web.ts`).

### 2.1. Formatos Suportados e MIME Types

| Formato | Extensão | MIME Type Exato | Conteúdo / Codificação |
| :--- | :--- | :--- | :--- |
| Texto Puro | `.txt` | `text/plain;charset=utf-8` | HTML convertido preservando quebras de linha (`<br>`, `</p>`, `</div>`, `<li>`) + UTF-8 (opcional BOM `\uFEFF` avaliado para compatibilidade Windows/Excel se necessário, padrão sem BOM ou configurável) |
| Markdown | `.md` | `text/markdown;charset=utf-8` | Conversão estruturada de `<h1>`, `<h2>`, `<b>`, `<i>`, `<s>`, `<ul>`, `<ol>` para Markdown UTF-8 |
| HTML | `.html` | `text/html;charset=utf-8` | Documento HTML5 completo com `<meta charset="UTF-8">` e conteúdo sanitizado |
| Backup JSON | `.json` | `application/json;charset=utf-8` | Dump estruturado `{ version, exportedAt, textos, tags, textoTags }` |
| PDF | `.pdf` | `application/pdf` | Nativo: `expo-print` (com arquivo renomeado); Web: impressão nativa (`window.print()` com CSS `@media print`) ou geração sob demanda com aviso de memória |

### 2.2. Sanitização de Nome de Arquivo e Extensão
- Extrair título ou usar fallback `"sem-titulo"`.
- Remover acentos problemáticos ou manter UTF-8 seguro removendo caracteres reservados: `/ \ : * ? " < > |` e caracteres de controle (`\x00-\x1F`).
- Limitar comprimento base (ex.: 80 caracteres) e garantir extensão correta em minúsculo (`.txt`, `.md`, `.html`, `.json`).
- **Prevenção de downloads duplicados**: aplicar lock/debounce (`isExporting`) desabilitando o botão de download enquanto a operação estiver ativa.

### 2.3. Tratamento de Arquivos Vazios e Preservação de Texto
- Se o documento estiver vazio (`titulo` e `conteudo` vazios): exibir alerta claro informando que não há conteúdo para exportar (ou permitir confirmação explícita, nunca baixar arquivo de 0 bytes silenciosamente sem aviso).
- Preservar acentuação (`á, ç, ã, é`), emojis e quebras de linha (`\n` / `\r\n` consistentes, convertendo `<br>`, `<p>`, `<div>` corretamente em vez de apenas `.replace(/<[^>]+>/g, "")`, que hoje junta parágrafos sem quebra de linha!).

### 2.4. Fluxo de Download por Plataforma (Estratégia em Camadas)

```mermaid
flowchart TD
    Start["Usuário clica em Baixar / Exportar"] --> Lock{"Já está exportando?"}
    Lock -- Sim --> Ignore["Ignora clique duplicado"]
    Lock -- Não --> Validate{"Conteúdo vazio?"}
    Validate -- Sim --> WarnEmpty["Exibe aviso: texto vazio"]
    Validate -- Não --> Prepare["Prepara payload UTF-8, sanitiza nome e define MIME"]
    Prepare --> Platform{"Plataforma?"}

    Platform -- "Nativo (iOS/Android)" --> NativeFS["Grava arquivo com nome correto em cacheDirectory + Sharing.shareAsync + limpa cache"]
    Platform -- "Web (Desktop / Android)" --> BlobDL["Cria Blob UTF-8 -> URL.createObjectURL -> <a download> click() -> revokeObjectURL após timeout"]
    Platform -- "Web (iOS/iPadOS Safari)" --> ShareCheck{"Web Share Level 2 disponível? (canShare files)"}
    ShareCheck -- "Sim (ou fallback escolhido)" --> WebShare["Oferece Share Sheet nativo (Salvar em Arquivos) ou <a download>"]
    ShareCheck -- "Não / Standalone PWA" --> FallbackView["Tenta <a download>; se bloqueado, abre modal/aba com texto + botão Copiar"]
```

### 2.5. Regras Críticas para Evitar Falhas em Mobile Browsers
1. **Preservar o User Gesture (especialmente Safari iOS)**: Preparar o `Blob` e disparar o clique no elemento `<a>` ou `navigator.share` de forma síncrona dentro do handler do evento de clique sempre que possível (para textos `.txt`, `.md`, `.html`, `.json`, a conversão é síncrona e instantânea).
2. **Liberação de Memória**: Chamar `URL.revokeObjectURL(url)` após timeout seguro (ex.: `30000ms`), garantindo que o gerenciador de downloads do Android Chrome/Edge já tenha iniciado a leitura do Blob.
3. **Feedback Visual e Erros**:
   - Exibir estado de processamento (`ActivityIndicator` / spinner no botão).
   - Para operações assíncronas mensuráveis (ex.: backup grande), exibir progresso quando tecnicamente possível.
   - Exibir mensagem de sucesso (toast/feedback) confirmando o formato baixado, ou mensagem de erro clara com opção de copiar para a área de transferência como contingência.
4. **Limpeza em Nativo**: Ao usar `FileSystem.cacheDirectory` no nativo, apagar arquivos temporários antigos após o compartilhamento.
