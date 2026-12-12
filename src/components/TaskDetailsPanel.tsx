import React, { useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  CheckSquare,
  Code,
  Heading3,
  Italic,
  Link2,
  List,
  Plus,
  Quote,
  Trash2,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type DailyTask,
  type TaskSubtask,
} from '../types/journal';
import {
  computeSubtaskSummary,
  createClientItemId,
} from '../utils/rollups';
import {
  applyMarkdownFormat,
  type MarkdownFormatAction,
} from '../utils/taskMarkdown';
import { MarkdownNoteView } from './MarkdownNoteView';

interface TaskDetailsPanelProps {
  task: DailyTask;
  discreetMode: boolean;
  onUpdateSubtasks: (nextSubtasks: TaskSubtask[]) => void;
  onUpdateNotes: (nextNotes: string) => void;
  onBlurNotes: () => void;
}

const FORMAT_BUTTONS: ReadonlyArray<{
  action: MarkdownFormatAction;
  label: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { action: 'bold', label: 'Bold', Icon: Bold },
  { action: 'italic', label: 'Italic', Icon: Italic },
  { action: 'heading', label: 'Heading', Icon: Heading3 },
  { action: 'bullet', label: 'Bullet list', Icon: List },
  { action: 'checklist', label: 'Markdown checklist', Icon: CheckSquare },
  { action: 'code', label: 'Inline code', Icon: Code },
  { action: 'quote', label: 'Quote', Icon: Quote },
  { action: 'link', label: 'Link', Icon: Link2 },
];

export const TaskDetailsPanel: React.FC<TaskDetailsPanelProps> = ({
  task,
  discreetMode,
  onUpdateSubtasks,
  onUpdateNotes,
  onBlurNotes,
}) => {
  const subtasks = task.subtasks ?? [];
  const notes = task.notes ?? '';
  const hasNotes = notes.trim().length > 0;

  const [subtaskInput, setSubtaskInput] = useState('');
  const [notesMode, setNotesMode] = useState<'write' | 'preview'>(() =>
    hasNotes ? 'preview' : 'write'
  );
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const subSummary = useMemo(() => computeSubtaskSummary(subtasks), [subtasks]);
  const canAddSubtask = subtasks.length < BLUEPRINT_LIMITS.SUBTASKS_MAX;

  const handleAddSubtask = () => {
    const cleaned = subtaskInput.trim().slice(0, BLUEPRINT_LIMITS.SUBTASK_TEXT_MAX);
    if (!cleaned || !canAddSubtask) return;
    const next: TaskSubtask = {
      id: createClientItemId('sub'),
      text: cleaned,
      done: false,
    };
    onUpdateSubtasks([...subtasks, next]);
    setSubtaskInput('');
  };

  const handleToggleSubtask = (subId: string) => {
    onUpdateSubtasks(
      subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s))
    );
  };

  const handleDeleteSubtask = (subId: string) => {
    onUpdateSubtasks(subtasks.filter((s) => s.id !== subId));
  };

  const handleApplyFormat = (action: MarkdownFormatAction) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : notes.length;
    const end = el ? el.selectionEnd : notes.length;
    const result = applyMarkdownFormat(
      notes,
      start,
      end,
      action,
      BLUEPRINT_LIMITS.TASK_NOTES_MAX
    );
    onUpdateNotes(result.value);
    if (notesMode !== 'write') {
      setNotesMode('write');
    }
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (target) {
        target.focus();
        target.setSelectionRange(result.selectionStart, result.selectionEnd);
      }
    });
  };

  return (
    <div
      data-testid={`task-details-${task.id}`}
      className="mt-2.5 ml-0 sm:ml-8 pt-3 pb-3 px-3 sm:px-3.5 border-t space-y-4"
      style={{
        borderColor: 'var(--rule)',
        background: 'var(--paper-subtle)',
      }}
    >
      {/* Subtask Checklist Section */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
          <div className="flex items-baseline gap-2">
            <h3
              className="text-xs font-semibold m-0"
              style={{ color: 'var(--ink)' }}
            >
              Subtasks
            </h3>
            <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
              {subSummary.total > 0
                ? `${subSummary.completed}/${subSummary.total} done`
                : '0 steps'}
            </span>
          </div>

          {subSummary.rate !== null && (
            <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
              {subSummary.rate}%
            </span>
          )}
        </div>

        {subSummary.total > 0 && (
          <div
            className="w-full h-[2px] mb-2.5 overflow-hidden"
            style={{ background: 'var(--neutral-data)' }}
            aria-hidden="true"
          >
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${subSummary.rate ?? 0}%`,
                background: 'var(--violet)',
              }}
            />
          </div>
        )}

        {subtasks.length > 0 && (
          <ul
            aria-label={`Subtasks for ${task.text}`}
            className="list-none m-0 p-0 mb-2.5 divide-y"
            style={{ borderColor: 'var(--rule)' }}
          >
            {subtasks.map((sub) => (
              <li
                key={sub.id}
                className="flex items-start justify-between gap-2.5 py-1.5"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={sub.done}
                    aria-label={`${sub.done ? 'Mark subtask incomplete' : 'Complete subtask'} "${sub.text}"`}
                    onClick={() => handleToggleSubtask(sub.id)}
                    className="mt-0.5 w-4 h-4 shrink-0 border flex items-center justify-center bg-transparent cursor-pointer transition-colors"
                    style={{
                      borderColor: sub.done ? 'var(--violet)' : 'var(--ink-3)',
                      background: sub.done ? 'var(--violet)' : 'transparent',
                      color: 'var(--on-violet)',
                    }}
                  >
                    {sub.done && <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />}
                  </button>
                  <span
                    data-discreet={discreetMode ? 'true' : 'false'}
                    className={`text-xs sm:text-[13px] leading-snug break-words flex-1 min-w-0 ${
                      sub.done ? 'line-through' : ''
                    } ${discreetMode ? 'folio-discreet-veil' : ''}`}
                    style={{ color: sub.done ? 'var(--ink-3)' : 'var(--ink)' }}
                  >
                    {sub.text}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteSubtask(sub.id)}
                  aria-label={`Delete subtask "${sub.text}"`}
                  className="bg-transparent border-0 p-1 cursor-pointer opacity-60 hover:opacity-100 shrink-0"
                  style={{ color: 'var(--ink-3)' }}
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-2">
          <label htmlFor={`subtask-input-${task.id}`} className="sr-only">
            Add a subtask for {task.text}
          </label>
          <input
            id={`subtask-input-${task.id}`}
            type="text"
            value={subtaskInput}
            maxLength={BLUEPRINT_LIMITS.SUBTASK_TEXT_MAX}
            disabled={!canAddSubtask}
            onChange={(e) => setSubtaskInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSubtask();
              }
            }}
            placeholder={
              canAddSubtask
                ? 'Add a subtask (press Enter)…'
                : `Maximum ${BLUEPRINT_LIMITS.SUBTASKS_MAX} subtasks reached`
            }
            className="folio-input px-2.5 py-1.5 text-xs flex-1 min-w-0"
          />
          <button
            type="button"
            onClick={handleAddSubtask}
            disabled={!canAddSubtask || subtaskInput.trim().length === 0}
            aria-label={`Add subtask to "${task.text}"`}
            className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Rich Markdown Notes Section */}
      <div className="pt-3 border-t" style={{ borderColor: 'var(--rule)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-baseline gap-2">
            <h3
              className="text-xs font-semibold m-0"
              style={{ color: 'var(--ink)' }}
            >
              Notes
            </h3>
            <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-3)' }}>
              Markdown
            </span>
          </div>

          <div
            className="folio-seg-group"
            role="group"
            aria-label={`Notes view mode for ${task.text}`}
          >
            <button
              type="button"
              aria-pressed={notesMode === 'write'}
              onClick={() => setNotesMode('write')}
              className="folio-seg-btn !min-h-[26px] !px-2.5 text-xs whitespace-nowrap"
            >
              Write
            </button>
            <button
              type="button"
              aria-pressed={notesMode === 'preview'}
              onClick={() => setNotesMode('preview')}
              className="folio-seg-btn !min-h-[26px] !px-2.5 text-xs whitespace-nowrap"
            >
              Preview
            </button>
          </div>
        </div>

        {notesMode === 'write' ? (
          <div>
            {/* Compact Editorial Markdown Toolbar */}
            <div
              role="toolbar"
              aria-label={`Markdown formatting for ${task.text}`}
              className="flex flex-wrap items-center gap-0.5 mb-1.5 pb-1.5 border-b"
              style={{ borderColor: 'var(--rule)' }}
            >
              {FORMAT_BUTTONS.map(({ action, label, Icon }) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => handleApplyFormat(action)}
                  title={label}
                  aria-label={label}
                  className="bg-transparent border-0 p-1.5 cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
                  style={{ color: 'var(--ink-2)' }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
              <span
                className="ml-auto font-mono-tabular text-[11px]"
                style={{ color: 'var(--ink-3)' }}
              >
                {notes.length}/{BLUEPRINT_LIMITS.TASK_NOTES_MAX}
              </span>
            </div>

            <label htmlFor={`task-notes-${task.id}`} className="sr-only">
              Markdown notes for {task.text}
            </label>
            <textarea
              ref={textareaRef}
              id={`task-notes-${task.id}`}
              value={notes}
              rows={4}
              maxLength={BLUEPRINT_LIMITS.TASK_NOTES_MAX}
              onChange={(e) => onUpdateNotes(e.target.value)}
              onBlur={onBlurNotes}
              placeholder="Write specs, links, checklists, or context in Markdown (e.g. **bold**, `code`, - list, [link](https://…))…"
              data-discreet={discreetMode ? 'true' : 'false'}
              className={`folio-input w-full px-2.5 py-2 text-xs leading-relaxed font-mono-tabular resize-y min-h-[88px] ${
                discreetMode ? 'folio-discreet-veil' : ''
              }`}
            />
          </div>
        ) : hasNotes ? (
          <div className="pt-0.5">
            <MarkdownNoteView source={notes} discreetMode={discreetMode} />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 py-2 text-xs" style={{ color: 'var(--ink-3)' }}>
            <span>No notes added yet.</span>
            <button
              type="button"
              onClick={() => setNotesMode('write')}
              className="bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--violet-ink)' }}
            >
              Add Markdown note
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
