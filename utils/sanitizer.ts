const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(input: string): string {
  return (input || '').replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] || char);
}

const DANGEROUS_BLOCK_TAGS = /<(script|iframe|object|embed|style|form|link|meta|base|noscript|template)[^>]*>[\s\S]*?<\/\1>/gi;
const DANGEROUS_VOID_TAGS = /<(script|iframe|object|embed|style|form|link|meta|base|noscript|template)[^>]*\/?>/gi;
const EVENT_HANDLER_ATTR = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_PROTOCOL_ATTR = /\s+(href|src|xlink:href|formaction|action)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*'|[^\s>]*(?:javascript|vbscript):[^\s>]*)/gi;
const SRCSET_DANGEROUS = /\s+srcset\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(DANGEROUS_BLOCK_TAGS, '')
    .replace(DANGEROUS_VOID_TAGS, '')
    .replace(EVENT_HANDLER_ATTR, '')
    .replace(DANGEROUS_PROTOCOL_ATTR, '')
    .replace(SRCSET_DANGEROUS, '');
}

export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildPdfHtml(titulo: string, conteudoHtml: string): string {
  const tituloSeguro = escapeHtml(titulo.trim() || 'Sem título');
  const conteudoSeguro = sanitizeHtml(conteudoHtml || '');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 40px; color: #1C1C1E; background: #FFFFFF; }
    h1 { font-size: 32px; font-weight: 800; margin-bottom: 24px; word-break: break-word; }
    .content { font-size: 18px; line-height: 1.6; word-break: break-word; }
  </style>
</head>
<body>
  <h1>${tituloSeguro}</h1>
  <div class="content">${conteudoSeguro}</div>
</body>
</html>`;
}
