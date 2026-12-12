import { BLUEPRINT_LIMITS } from '../types/journal';

export type MarkdownInline =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'strike'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; label: string; href: string };

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; inlines: MarkdownInline[] }
  | { type: 'paragraph'; lines: MarkdownInline[][] }
  | { type: 'ul'; items: MarkdownInline[][] }
  | { type: 'ol'; items: MarkdownInline[][] }
  | { type: 'checklist'; items: Array<{ done: boolean; inlines: MarkdownInline[] }> }
  | { type: 'blockquote'; lines: MarkdownInline[][] }
  | { type: 'code'; language: string; code: string }
  | { type: 'hr' };

export type MarkdownFormatAction =
  | 'bold'
  | 'italic'
  | 'heading'
  | 'bullet'
  | 'checklist'
  | 'code'
  | 'quote'
  | 'link';

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Validates that a markdown link URL uses an explicitly safe protocol
 * (`http:`, `https:`, or `mailto:`), blocking `javascript:`, `data:`, `vbscript:`, etc.
 */
export function isSafeMarkdownUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Parses inline markdown syntax (`**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `[label](url)`)
 * into safe structured tokens without using HTML injection.
 */
export function parseMarkdownInline(input: string): MarkdownInline[] {
  const tokens: MarkdownInline[] = [];
  let cursor = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === 'text') {
      prev.text += chunk;
    } else {
      tokens.push({ type: 'text', text: chunk });
    }
  };

  while (cursor < input.length) {
    const ch = input[cursor];

    // 1. Inline code: `code`
    if (ch === '`') {
      const close = input.indexOf('`', cursor + 1);
      if (close > cursor + 1) {
        tokens.push({ type: 'code', text: input.slice(cursor + 1, close) });
        cursor = close + 1;
        continue;
      }
    }

    // 2. Link: [label](url) with balanced parentheses support
    if (ch === '[') {
      const closeBracket = input.indexOf(']', cursor + 1);
      if (closeBracket > cursor + 1 && input[closeBracket + 1] === '(') {
        let depth = 0;
        let closeParen = -1;
        for (let j = closeBracket + 2; j < input.length; j += 1) {
          if (input[j] === '(') {
            depth += 1;
          } else if (input[j] === ')') {
            if (depth === 0) {
              closeParen = j;
              break;
            }
            depth -= 1;
          }
        }
        if (closeParen > closeBracket + 2) {
          const label = input.slice(cursor + 1, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen).trim();
          if (isSafeMarkdownUrl(rawUrl)) {
            tokens.push({ type: 'link', label, href: rawUrl });
          } else {
            // Neutralize unsafe schemes (e.g. javascript:, data:) into plain text
            pushText(label);
          }
          cursor = closeParen + 1;
          continue;
        }
      }
    }

    // 3. Bold: **text**
    if (ch === '*' && input[cursor + 1] === '*') {
      const close = input.indexOf('**', cursor + 2);
      if (close > cursor + 2) {
        tokens.push({ type: 'bold', text: input.slice(cursor + 2, close) });
        cursor = close + 2;
        continue;
      }
    }

    // 4. Strikethrough: ~~text~~
    if (ch === '~' && input[cursor + 1] === '~') {
      const close = input.indexOf('~~', cursor + 2);
      if (close > cursor + 2) {
        tokens.push({ type: 'strike', text: input.slice(cursor + 2, close) });
        cursor = close + 2;
        continue;
      }
    }

    // 5. Italic: *text* or _text_ (avoid matching snake_case identifiers)
    if (ch === '*' || ch === '_') {
      const prevChar = cursor > 0 ? input[cursor - 1] : '';
      const nextChar = input[cursor + 1] || '';
      const validOpen =
        nextChar !== '' &&
        nextChar !== ' ' &&
        nextChar !== ch &&
        (ch === '*' || !/[a-zA-Z0-9]/.test(prevChar));

      if (validOpen) {
        const close = input.indexOf(ch, cursor + 1);
        const charBeforeClose = close > 0 ? input[close - 1] : '';
        const charAfterClose = close >= 0 ? input[close + 1] || '' : '';
        const validClose =
          close > cursor + 1 &&
          charBeforeClose !== ' ' &&
          (ch === '*' || !/[a-zA-Z0-9]/.test(charAfterClose));
        if (validClose) {
          tokens.push({ type: 'italic', text: input.slice(cursor + 1, close) });
          cursor = close + 1;
          continue;
        }
      }
    }

    pushText(ch);
    cursor += 1;
  }

  return tokens;
}

/**
 * Parses markdown text into safe structured block & inline AST nodes for React rendering.
 */
export function parseTaskMarkdown(source: string): MarkdownBlock[] {
  const normalized = source.replace(/\r\n/g, '\n');
  if (!normalized.trim()) return [];

  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip blank lines
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim().slice(0, 24);
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading (# .. ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({
        type: 'heading',
        level,
        inlines: parseMarkdownInline(headingMatch[2].trim()),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: MarkdownInline[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const content = lines[i].trim().replace(/^>\s?/, '');
        if (content.length > 0) {
          quoteLines.push(parseMarkdownInline(content));
        }
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: 'blockquote', lines: quoteLines });
      }
      continue;
    }

    // Checklist (- [ ] or - [x])
    if (/^[-*+]\s+\[([ xX])\]\s+/.test(trimmed)) {
      const items: Array<{ done: boolean; inlines: MarkdownInline[] }> = [];
      while (i < lines.length) {
        const match = /^[-*+]\s+\[([ xX])\]\s+(.+)$/.exec(lines[i].trim());
        if (!match) break;
        items.push({
          done: match[1].toLowerCase() === 'x',
          inlines: parseMarkdownInline(match[2].trim()),
        });
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: 'checklist', items });
      }
      continue;
    }

    // Unordered list (- , * , + )
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: MarkdownInline[][] = [];
      while (i < lines.length) {
        const currentTrimmed = lines[i].trim();
        if (/^[-*+]\s+\[([ xX])\]\s+/.test(currentTrimmed)) break;
        const match = /^[-*+]\s+(.+)$/.exec(currentTrimmed);
        if (!match) break;
        items.push(parseMarkdownInline(match[1].trim()));
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: 'ul', items });
      }
      continue;
    }

    // Ordered list (1. , 2. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: MarkdownInline[][] = [];
      while (i < lines.length) {
        const match = /^\d+\.\s+(.+)$/.exec(lines[i].trim());
        if (!match) break;
        items.push(parseMarkdownInline(match[1].trim()));
        i += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: 'ol', items });
      }
      continue;
    }

    // Paragraph (consecutive non-block lines)
    const paraLines: MarkdownInline[][] = [];
    while (i < lines.length) {
      const nextTrimmed = lines[i].trim();
      if (
        !nextTrimmed ||
        nextTrimmed.startsWith('```') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextTrimmed) ||
        /^(#{1,3})\s+/.test(nextTrimmed) ||
        nextTrimmed.startsWith('>') ||
        /^[-*+]\s+/.test(nextTrimmed) ||
        /^\d+\.\s+/.test(nextTrimmed)
      ) {
        break;
      }
      paraLines.push(parseMarkdownInline(lines[i]));
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    }
  }

  return blocks;
}

/**
 * Applies a toolbar markdown formatting action around the current textarea selection.
 */
export function applyMarkdownFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: MarkdownFormatAction,
  maxLength: number = BLUEPRINT_LIMITS.TASK_NOTES_MAX
): { value: string; selectionStart: number; selectionEnd: number } {
  const safeStart = Math.max(0, Math.min(value.length, selectionStart));
  const safeEnd = Math.max(safeStart, Math.min(value.length, selectionEnd));
  const before = value.slice(0, safeStart);
  const selected = value.slice(safeStart, safeEnd);
  const after = value.slice(safeEnd);

  const needsLeadingNewline = before.length > 0 && !before.endsWith('\n') ? '\n' : '';

  let inserted = '';
  let nextSelStart = safeStart;
  let nextSelEnd = safeStart;

  switch (action) {
    case 'bold': {
      const inner = selected || 'bold text';
      inserted = `**${inner}**`;
      nextSelStart = safeStart + 2;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'italic': {
      const inner = selected || 'italic text';
      inserted = `*${inner}*`;
      nextSelStart = safeStart + 1;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'code': {
      const inner = selected || 'code';
      inserted = `\`${inner}\``;
      nextSelStart = safeStart + 1;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'heading': {
      const inner = selected || 'Heading';
      inserted = `${needsLeadingNewline}### ${inner}`;
      nextSelStart = safeStart + needsLeadingNewline.length + 4;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'bullet': {
      const inner = selected || 'List item';
      inserted = `${needsLeadingNewline}- ${inner}`;
      nextSelStart = safeStart + needsLeadingNewline.length + 2;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'checklist': {
      const inner = selected || 'Check item';
      inserted = `${needsLeadingNewline}- [ ] ${inner}`;
      nextSelStart = safeStart + needsLeadingNewline.length + 6;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'quote': {
      const inner = selected || 'Note callout';
      inserted = `${needsLeadingNewline}> ${inner}`;
      nextSelStart = safeStart + needsLeadingNewline.length + 2;
      nextSelEnd = nextSelStart + inner.length;
      break;
    }
    case 'link': {
      const label = selected || 'link text';
      const url = 'https://';
      inserted = `[${label}](${url})`;
      nextSelStart = safeStart + label.length + 3;
      nextSelEnd = nextSelStart + url.length;
      break;
    }
  }

  const combined = `${before}${inserted}${after}`.slice(0, maxLength);
  return {
    value: combined,
    selectionStart: Math.min(nextSelStart, combined.length),
    selectionEnd: Math.min(nextSelEnd, combined.length),
  };
}
