import React, { useMemo } from 'react';
import { CheckCheck } from 'lucide-react';
import { BLUEPRINT_LIMITS, type DailyTask } from '../types/journal';
import { countWords } from '../utils/analytics';
import { appendCompletedTasksToReflection } from '../utils/rollups';

interface DailyReflectionCardProps {
  highlight: string;
  body: string;
  tasks: DailyTask[];
  discreetMode: boolean;
  onChangeHighlight: (next: string) => void;
  onChangeBody: (next: string) => void;
  onFlushAutosave: () => void;
}

export const DailyReflectionCard: React.FC<DailyReflectionCardProps> = ({
  highlight,
  body,
  tasks,
  discreetMode,
  onChangeHighlight,
  onChangeBody,
  onFlushAutosave,
}) => {
  const wordCount = useMemo(
    () => countWords(highlight) + countWords(body),
    [highlight, body]
  );

  const unpulledDoneCount = useMemo(() => {
    const normalizedBody = body.toLowerCase();
    return tasks.filter(
      (task) =>
        task.done &&
        task.text.trim().length > 0 &&
        !normalizedBody.includes(task.text.trim().toLowerCase())
    ).length;
  }, [body, tasks]);

  const handlePullCompletedTasks = () => {
    const merged = appendCompletedTasksToReflection(body, tasks);
    if (merged !== body) {
      onChangeBody(merged);
    }
  };

  return (
    <section
      aria-labelledby="journal-reflection-heading"
      data-testid="journal-reflection-card"
      className="hogwarts-levitate-card folio-ruled-surface border p-4 sm:p-5"
      style={{
        borderColor: 'var(--rule)',
        backgroundColor: 'var(--paper-raised)',
        ['--leviosa-delay' as string]: '220ms',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex items-baseline gap-2.5">
          <h2
            id="journal-reflection-heading"
            className="font-display text-xl leading-tight m-0"
            style={{ color: 'var(--ink)' }}
          >
            Notes &amp; reflection
          </h2>
          <span
            data-testid="reflection-word-count"
            className="font-mono-tabular text-xs"
            style={{ color: 'var(--ink-3)' }}
          >
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </span>
        </div>

        {unpulledDoneCount > 0 && (
          <button
            type="button"
            onClick={handlePullCompletedTasks}
            data-testid="pull-completed-tasks-btn"
            className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--violet-ink)' }}
          >
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Pull {unpulledDoneCount} completed {unpulledDoneCount === 1 ? 'task' : 'tasks'}
            </span>
          </button>
        )}
      </div>

      {/* Day Highlight */}
      <div className="mb-3">
        <label
          htmlFor="daily-highlight-input"
          className="block text-xs font-medium mb-1"
          style={{ color: 'var(--ink-2)' }}
        >
          Highlight of the day
        </label>
        <input
          id="daily-highlight-input"
          type="text"
          value={highlight}
          maxLength={BLUEPRINT_LIMITS.HIGHLIGHT_MAX}
          onChange={(e) => onChangeHighlight(e.target.value)}
          onBlur={onFlushAutosave}
          placeholder="One win, moment, or insight worth remembering…"
          data-discreet={discreetMode ? 'true' : 'false'}
          className={`folio-input px-3 py-2 text-sm w-full ${discreetMode ? 'folio-discreet-veil' : ''}`}
        />
      </div>

      {/* Freeform Reflection Notes */}
      <div>
        <label htmlFor="daily-reflection-body" className="sr-only">
          Daily notes and reflection
        </label>
        <textarea
          id="daily-reflection-body"
          rows={4}
          value={body}
          maxLength={BLUEPRINT_LIMITS.BODY_MAX}
          onChange={(e) => onChangeBody(e.target.value)}
          onBlur={onFlushAutosave}
          placeholder="Jot meeting takeaways, ideas, or a brief reflection on how today went…"
          data-discreet={discreetMode ? 'true' : 'false'}
          className={`folio-input px-3 py-2.5 text-sm leading-relaxed w-full resize-y min-h-[104px] ${discreetMode ? 'folio-discreet-veil' : ''}`}
        />
      </div>
    </section>
  );
};
