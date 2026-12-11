import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[var(--ink)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

interface RichTextRendererProps {
  content: string;
  className?: string;
}

/**
 * Strictly XSS-safe React AST renderer for Diary rich-text blocks.
 * Supports: ## headings, > pull-quotes, - bullet lists, **bold**, *italic*.
 * Never uses dangerouslySetInnerHTML.
 */
export const RichTextRenderer: React.FC<RichTextRendererProps> = ({ content, className = '' }) => {
  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let quoteLines: string[] = [];
  let idx = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    elements.push(
      <ul
        key={`ul-${idx++}`}
        className="my-4 pl-6 list-disc space-y-1.5 text-[var(--ink)]"
      >
        {listItems.map((item, i) => (
          <li key={i} className="leading-[1.85]">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) return;
    elements.push(
      <blockquote
        key={`bq-${idx++}`}
        className="my-5 pl-5 border-l-2 border-[var(--band)] text-[var(--ink-2)] italic leading-[1.85]"
      >
        {quoteLines.map((line, i) => (
          <p key={i} className={i > 0 ? 'mt-2' : ''}>
            {renderInline(line)}
          </p>
        ))}
      </blockquote>
    );
    quoteLines = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList();
      flushQuote();
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      flushQuote();
      listItems.push(trimmed.slice(2).trim());
      continue;
    }

    if (trimmed.startsWith('> ')) {
      flushList();
      quoteLines.push(trimmed.slice(2).trim());
      continue;
    }

    flushList();
    flushQuote();

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4
          key={`h4-${idx++}`}
          className="font-display text-lg font-medium tracking-[-0.015em] text-[var(--ink)] mt-6 mb-2"
        >
          {renderInline(trimmed.slice(4))}
        </h4>
      );
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h3
          key={`h3-${idx++}`}
          className="font-display text-xl font-medium tracking-[-0.02em] text-[var(--ink)] mt-7 mb-2.5"
        >
          {renderInline(trimmed.slice(3))}
        </h3>
      );
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h2
          key={`h2-${idx++}`}
          className="font-display text-2xl font-medium tracking-[-0.02em] text-[var(--ink)] mt-7 mb-3"
        >
          {renderInline(trimmed.slice(2))}
        </h2>
      );
    } else {
      elements.push(
        <p key={`p-${idx++}`} className="my-3.5 leading-[1.9] text-[var(--ink)]">
          {renderInline(trimmed)}
        </p>
      );
    }
  }

  flushList();
  flushQuote();

  return (
    <div className={`font-display text-[17px] text-[var(--ink)] ${className}`}>
      {elements}
    </div>
  );
};
