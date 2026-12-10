export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'code'; value: string }
  | { type: 'link'; label: string; href: string };

export type MarkdownBlock =
  | { type: 'heading'; level: 3 | 4; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'unordered_list'; items: InlineToken[][] }
  | { type: 'ordered_list'; items: InlineToken[][] }
  | { type: 'blockquote'; tokens: InlineToken[] };

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Validates URLs before rendering links so javascript:, data:, or vbscript: URIs are rejected.
 */
export function sanitizeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Strips raw HTML elements and dangerous blocks (like <script>...</script>) before Markdown parsing.
 * Uses native Document.parseHTML when available (per Modern Web Guidance) with deterministic fallback.
 */
export function stripUnsafeHtml(input: string): string {
  // Remove script/style/iframe blocks including their contents first.
  const withoutDangerousBlocks = input.replace(
    /<\s*(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    '',
  );

  const documentApi =
    typeof Document !== 'undefined'
      ? (Document as unknown as {
          parseHTML?: (
            html: string,
            options?: { sanitizer?: Record<string, unknown> },
          ) => Document;
        })
      : undefined;

  if (typeof documentApi?.parseHTML === 'function') {
    try {
      const parsed = documentApi.parseHTML(withoutDangerousBlocks, {
        sanitizer: {
          elements: ['html', 'body'],
          replaceWithChildrenElements: ['p', 'span', 'div', 'b', 'i', 'em', 'strong', 'br'],
        },
      });
      if (parsed.body?.textContent !== null && parsed.body?.textContent !== undefined) {
        return parsed.body.textContent;
      }
    } catch {
      // Fallback to tag-stripping below if custom sanitizer config is rejected
    }
  }

  return withoutDangerousBlocks.replace(/<\/?[a-z][^>]*>/gi, '');
}

export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

  let lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, idx) });
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push({
        type: 'bold',
        children: parseInlineMarkdown(token.slice(2, -2)),
      });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push({
        type: 'italic',
        children: parseInlineMarkdown(token.slice(1, -1)),
      });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push({ type: 'code', value: token.slice(1, -1) });
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const safeHref = sanitizeUrl(linkMatch[2]);
        if (safeHref) {
          tokens.push({ type: 'link', label: linkMatch[1], href: safeHref });
        } else {
          tokens.push({ type: 'text', value: linkMatch[1] });
        }
      } else {
        tokens.push({ type: 'text', value: token });
      }
    }

    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens;
}

export function parseSanitizedMarkdown(rawMarkdown: string): MarkdownBlock[] {
  const cleanText = stripUnsafeHtml(rawMarkdown);
  const lines = cleanText.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i += 1;
      continue;
    }

    if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
      const level: 3 | 4 = line.startsWith('### ') ? 4 : 3;
      const headingText = line.replace(/^#{1,3}\s+/, '');
      blocks.push({
        type: 'heading',
        level,
        tokens: parseInlineMarkdown(headingText),
      });
      i += 1;
      continue;
    }

    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        tokens: parseInlineMarkdown(quoteLines.join(' ')),
      });
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: InlineToken[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(parseInlineMarkdown(lines[i].trim().replace(/^[-*]\s+/, '')));
        i += 1;
      }
      blocks.push({ type: 'unordered_list', items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: InlineToken[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(parseInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, '')));
        i += 1;
      }
      blocks.push({ type: 'ordered_list', items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s+|>\s+|[-*]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      paragraphLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      tokens: parseInlineMarkdown(paragraphLines.join(' ')),
    });
  }

  return blocks;
}
