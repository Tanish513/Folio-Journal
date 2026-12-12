import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import {
  parseTaskMarkdown,
  type MarkdownInline,
} from '../utils/taskMarkdown';

interface MarkdownNoteViewProps {
  source: string;
  discreetMode?: boolean;
}

const renderInlines = (inlines: MarkdownInline[], keyPrefix: string): React.ReactNode[] =>
  inlines.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'bold':
        return (
          <strong key={key} className="font-semibold" style={{ color: 'var(--ink)' }}>
            {token.text}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {token.text}
          </em>
        );
      case 'strike':
        return (
          <del key={key} className="line-through opacity-75">
            {token.text}
          </del>
        );
      case 'code':
        return (
          <code
            key={key}
            className="font-mono-tabular text-[0.82em] px-1 py-0.5 border"
            style={{
              background: 'var(--paper-raised)',
              borderColor: 'var(--rule)',
              color: 'var(--violet-ink)',
            }}
          >
            {token.text}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:opacity-80 break-all"
            style={{ color: 'var(--violet-ink)' }}
          >
            {token.label}
          </a>
        );
      case 'text':
      default:
        return <React.Fragment key={key}>{token.text}</React.Fragment>;
    }
  });

export const MarkdownNoteView: React.FC<MarkdownNoteViewProps> = ({
  source,
  discreetMode = false,
}) => {
  const blocks = useMemo(() => parseTaskMarkdown(source), [source]);

  if (blocks.length === 0) return null;

  return (
    <div
      data-testid="task-markdown-preview"
      data-discreet={discreetMode ? 'true' : 'false'}
      className={`space-y-2.5 text-xs sm:text-[13px] leading-relaxed break-words ${
        discreetMode ? 'folio-discreet-veil' : ''
      }`}
      style={{ color: 'var(--ink-2)' }}
    >
      {blocks.map((block, idx) => {
        const key = `md-b-${idx}`;
        switch (block.type) {
          case 'heading': {
            const sizeClass =
              block.level === 1
                ? 'font-display text-base font-semibold'
                : block.level === 2
                  ? 'font-display text-sm font-semibold'
                  : 'text-xs font-semibold tracking-wide';
            return (
              <p
                key={key}
                className={`${sizeClass} m-0 pt-0.5`}
                style={{ color: 'var(--ink)' }}
              >
                {renderInlines(block.inlines, key)}
              </p>
            );
          }

          case 'paragraph':
            return (
              <p key={key} className="m-0">
                {block.lines.map((line, lineIdx) => (
                  <React.Fragment key={`${key}-l-${lineIdx}`}>
                    {lineIdx > 0 && <br />}
                    {renderInlines(line, `${key}-l-${lineIdx}`)}
                  </React.Fragment>
                ))}
              </p>
            );

          case 'ul':
            return (
              <ul key={key} className="list-disc pl-4 m-0 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-li-${itemIdx}`}>
                    {renderInlines(item, `${key}-li-${itemIdx}`)}
                  </li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol key={key} className="list-decimal pl-4 m-0 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-oli-${itemIdx}`}>
                    {renderInlines(item, `${key}-oli-${itemIdx}`)}
                  </li>
                ))}
              </ol>
            );

          case 'checklist':
            return (
              <ul key={key} className="list-none pl-0 m-0 space-y-1">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-chk-${itemIdx}`} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 w-3.5 h-3.5 shrink-0 border flex items-center justify-center"
                      style={{
                        borderColor: item.done ? 'var(--violet)' : 'var(--ink-3)',
                        background: item.done ? 'var(--violet)' : 'transparent',
                        color: 'var(--on-violet)',
                      }}
                    >
                      {item.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                    <span
                      className={item.done ? 'line-through opacity-70' : undefined}
                      style={{ color: item.done ? 'var(--ink-3)' : 'var(--ink-2)' }}
                    >
                      {renderInlines(item.inlines, `${key}-chk-${itemIdx}`)}
                    </span>
                  </li>
                ))}
              </ul>
            );

          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="m-0 px-3 py-2 border italic"
                style={{
                  borderColor: 'var(--rule)',
                  background: 'var(--paper-raised)',
                  color: 'var(--ink-2)',
                }}
              >
                {block.lines.map((line, lineIdx) => (
                  <p key={`${key}-q-${lineIdx}`} className="m-0">
                    {renderInlines(line, `${key}-q-${lineIdx}`)}
                  </p>
                ))}
              </blockquote>
            );

          case 'code':
            return (
              <pre
                key={key}
                className="m-0 p-2.5 border overflow-x-auto font-mono-tabular text-xs leading-normal"
                style={{
                  borderColor: 'var(--rule)',
                  background: 'var(--paper-raised)',
                  color: 'var(--ink)',
                }}
              >
                <code>{block.code}</code>
              </pre>
            );

          case 'hr':
            return (
              <hr
                key={key}
                className="my-2 border-0 border-t"
                style={{ borderColor: 'var(--rule)' }}
              />
            );
        }
      })}
    </div>
  );
};
