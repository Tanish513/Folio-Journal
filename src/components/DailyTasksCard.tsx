import React, { useMemo, useState } from 'react';
import { ArrowDownRight, Check, ChevronDown, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  type DailyTask,
  type JournalEntry,
  type TaskPriority,
  type TaskSubtask,
} from '../types/journal';
import { formatShortDate } from '../utils/analytics';
import {
  computeSubtaskSummary,
  computeTaskSummary,
  createCarriedTaskCopies,
  createClientItemId,
  cycleTaskPriority,
  filterTasksForDesk,
  findCarryOverTasks,
  getEffectiveTaskCategory,
  getEffectiveTaskPriority,
  type TaskStatusFilter,
} from '../utils/rollups';
import { TaskDetailsPanel } from './TaskDetailsPanel';

interface DailyTasksCardProps {
  selectedDate: string;
  entries: JournalEntry[];
  tasks: DailyTask[];
  discreetMode: boolean;
  onChangeTasks: (nextTasks: DailyTask[], mode?: 'discrete' | 'text') => void;
  onFlushAutosave?: () => void;
  onTaskCompleted?: () => void;
}

const PRIORITY_COLOR: Record<TaskPriority, string> = {
  high: 'var(--vermilion-ink)',
  medium: 'var(--violet-ink)',
  low: 'var(--ink-3)',
};

export const DailyTasksCard: React.FC<DailyTasksCardProps> = ({
  selectedDate,
  entries,
  tasks,
  discreetMode,
  onChangeTasks,
  onFlushAutosave,
  onTaskCompleted,
}) => {
  const [taskInput, setTaskInput] = useState('');
  const [priorityInput, setPriorityInput] = useState<TaskPriority>('medium');
  const [categoryInput, setCategoryInput] = useState<string>('Work');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingCategory, setEditingCategory] = useState('Work');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});

  const summary = useMemo(() => computeTaskSummary(tasks), [tasks]);
  const carryCandidate = useMemo(
    () => findCarryOverTasks(entries, selectedDate, tasks),
    [entries, selectedDate, tasks]
  );

  const presentCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const task of tasks) {
      const cat = getEffectiveTaskCategory(task);
      const key = cat.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cat);
      }
    }
    return list;
  }, [tasks]);

  const effectiveCategoryFilter = useMemo(() => {
    if (categoryFilter === 'all') return 'all';
    const stillExists = presentCategories.some(
      (cat) => cat.toLowerCase() === categoryFilter.toLowerCase()
    );
    return stillExists ? categoryFilter : 'all';
  }, [categoryFilter, presentCategories]);

  const visibleTasks = useMemo(
    () => filterTasksForDesk(tasks, statusFilter, effectiveCategoryFilter),
    [tasks, statusFilter, effectiveCategoryFilter]
  );

  const canAddMore = tasks.length < BLUEPRINT_LIMITS.TASKS_MAX;

  const handleAddTask = () => {
    const cleaned = taskInput.trim().slice(0, BLUEPRINT_LIMITS.TASK_TEXT_MAX);
    if (!cleaned || !canAddMore) return;
    const nextTask: DailyTask = {
      id: createClientItemId('task'),
      text: cleaned,
      done: false,
      priority: priorityInput,
      category: categoryInput.trim().slice(0, BLUEPRINT_LIMITS.TASK_CATEGORY_MAX) || 'Work',
    };
    onChangeTasks([...tasks, nextTask]);
    setTaskInput('');
    if (statusFilter === 'done') {
      setStatusFilter('all');
    }
    if (
      effectiveCategoryFilter !== 'all' &&
      effectiveCategoryFilter.toLowerCase() !== (nextTask.category || 'Work').toLowerCase()
    ) {
      setCategoryFilter('all');
    }
  };

  const handleToggleTask = (id: string) => {
    const target = tasks.find((task) => task.id === id);
    if (target && !target.done && onTaskCompleted) {
      onTaskCompleted();
    }
    onChangeTasks(
      tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task))
    );
  };

  const handleCyclePriority = (id: string) => {
    onChangeTasks(
      tasks.map((task) =>
        task.id === id
          ? { ...task, priority: cycleTaskPriority(task.priority) }
          : task
      )
    );
  };

  const handleStartEdit = (task: DailyTask) => {
    setEditingTaskId(task.id);
    setEditingText(task.text);
    setEditingCategory(getEffectiveTaskCategory(task));
  };

  const handleCommitEdit = () => {
    if (!editingTaskId) return;
    const cleaned = editingText.trim().slice(0, BLUEPRINT_LIMITS.TASK_TEXT_MAX);
    const cleanedCat =
      editingCategory.trim().slice(0, BLUEPRINT_LIMITS.TASK_CATEGORY_MAX) || 'Work';
    if (cleaned.length > 0) {
      onChangeTasks(
        tasks.map((task) =>
          task.id === editingTaskId
            ? { ...task, text: cleaned, category: cleanedCat }
            : task
        )
      );
    }
    setEditingTaskId(null);
    setEditingText('');
  };

  const handleCancelEdit = () => {
    setEditingTaskId(null);
    setEditingText('');
  };

  const handleDeleteTask = (id: string) => {
    if (editingTaskId === id) {
      setEditingTaskId(null);
    }
    setExpandedTaskIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    onChangeTasks(tasks.filter((task) => task.id !== id), 'discrete');
  };

  const handleToggleExpand = (id: string) => {
    setExpandedTaskIds((prev) => {
      const wasOpen = Boolean(prev[id]);
      if (wasOpen && onFlushAutosave) {
        onFlushAutosave();
      }
      return { ...prev, [id]: !wasOpen };
    });
  };

  const handleUpdateTaskSubtasks = (taskId: string, nextSubtasks: TaskSubtask[]) => {
    onChangeTasks(
      tasks.map((task) => {
        if (task.id !== taskId) return task;
        const updated: DailyTask = { ...task };
        if (nextSubtasks.length > 0) {
          updated.subtasks = nextSubtasks;
        } else {
          delete updated.subtasks;
        }
        return updated;
      }),
      'discrete'
    );
  };

  const handleUpdateTaskNotes = (taskId: string, nextNotes: string) => {
    const bounded = nextNotes.slice(0, BLUEPRINT_LIMITS.TASK_NOTES_MAX);
    onChangeTasks(
      tasks.map((task) => {
        if (task.id !== taskId) return task;
        const updated: DailyTask = { ...task };
        if (bounded.length > 0) {
          updated.notes = bounded;
        } else {
          delete updated.notes;
        }
        return updated;
      }),
      'text'
    );
  };

  const handleCarryOver = () => {
    if (!carryCandidate || !canAddMore) return;
    const copies = createCarriedTaskCopies(
      carryCandidate.tasks,
      carryCandidate.sourceDate,
      tasks.length
    );
    if (copies.length === 0) return;
    onChangeTasks([...tasks, ...copies]);
  };

  const openCount = summary.remaining;
  const doneCount = summary.completed;

  return (
    <section
      aria-labelledby="journal-tasks-heading"
      data-testid="journal-inbuilt-tasks"
      className="hogwarts-levitate-card folio-ruled-surface border p-4 sm:p-5"
      style={{
        borderColor: 'var(--rule)',
        backgroundColor: 'var(--paper-raised)',
        ['--leviosa-delay' as string]: '100ms',
      }}
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex items-baseline gap-2.5">
          <h2
            id="journal-tasks-heading"
            className="font-display text-xl leading-tight m-0"
            style={{ color: 'var(--ink)' }}
          >
            Tasks
          </h2>
          <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
            {summary.total > 0
              ? `${summary.completed}/${summary.total} done · ${summary.rate}%`
              : '0 items'}
          </span>
        </div>

        {tasks.length > 0 && (
          <div className="folio-seg-group" role="group" aria-label="Filter tasks by status">
            {(
              [
                { id: 'all', label: `All (${summary.total})` },
                { id: 'open', label: `Open (${openCount})` },
                { id: 'done', label: `Done (${doneCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={statusFilter === opt.id}
                onClick={() => setStatusFilter(opt.id)}
                className="folio-seg-btn !min-h-[28px] !px-2.5 text-xs font-mono-tabular whitespace-nowrap"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Slim completion progress rule */}
      <div
        className="w-full h-[3px] mb-4 overflow-hidden"
        style={{ background: 'var(--neutral-data)' }}
        aria-hidden="true"
      >
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${summary.rate ?? 0}%`,
            background: (summary.rate ?? 0) >= 65 ? 'var(--violet)' : 'var(--vermilion)',
          }}
        />
      </div>

      {/* One-click Carry-Over Unfinished Tasks Strip */}
      {carryCandidate && canAddMore && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 mb-3.5 border text-xs"
          style={{
            borderColor: 'var(--rule)',
            background: 'var(--paper-subtle)',
          }}
        >
          <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--ink-2)' }}>
            <ArrowDownRight
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--violet-ink)' }}
              aria-hidden="true"
            />
            <span>
              <strong className="font-mono-tabular">{carryCandidate.tasks.length}</strong> unfinished{' '}
              {carryCandidate.tasks.length === 1 ? 'task' : 'tasks'} from{' '}
              <span className="font-mono-tabular">{formatShortDate(carryCandidate.sourceDate)}</span>
            </span>
          </span>
          <button
            type="button"
            onClick={handleCarryOver}
            className="folio-btn-outline !min-h-[28px] !px-2.5 text-xs whitespace-nowrap"
          >
            Carry over
          </button>
        </div>
      )}

      {/* Fast Task Composer with Priority & Category */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-3">
        <label htmlFor="daily-task-input" className="sr-only">
          Add a work task or to-do item
        </label>
        <input
          id="daily-task-input"
          type="text"
          value={taskInput}
          maxLength={BLUEPRINT_LIMITS.TASK_TEXT_MAX}
          disabled={!canAddMore}
          onChange={(e) => setTaskInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddTask();
            }
          }}
          placeholder={
            canAddMore
              ? 'Add a task for today (press Enter)…'
              : `Maximum ${BLUEPRINT_LIMITS.TASKS_MAX} tasks reached`
          }
          className="folio-input px-3 py-2 text-sm flex-1 min-w-0"
        />

        <div className="flex items-center gap-2 w-full sm:w-auto sm:shrink-0">
          <label htmlFor="daily-task-priority" className="sr-only">
            Task priority
          </label>
          <select
            id="daily-task-priority"
            aria-label="Task priority"
            value={priorityInput}
            disabled={!canAddMore}
            onChange={(e) => setPriorityInput(e.target.value as TaskPriority)}
            className="folio-input flex-1 min-w-0 sm:flex-none sm:!w-auto !h-[38px] px-2.5 text-xs font-medium cursor-pointer"
            style={{ color: PRIORITY_COLOR[priorityInput] }}
          >
            {TASK_PRIORITIES.map((level) => (
              <option key={level} value={level}>
                {TASK_PRIORITY_LABELS[level]}
              </option>
            ))}
          </select>

          <label htmlFor="daily-task-category" className="sr-only">
            Task category
          </label>
          <select
            id="daily-task-category"
            aria-label="Task category"
            value={categoryInput}
            disabled={!canAddMore}
            onChange={(e) => setCategoryInput(e.target.value)}
            className="folio-input flex-1 min-w-0 sm:flex-none sm:!w-auto !h-[38px] px-2.5 text-xs cursor-pointer"
          >
            {DEFAULT_TASK_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleAddTask}
            disabled={!canAddMore || taskInput.trim().length === 0}
            className="folio-btn-primary !min-h-[38px] !px-3.5 text-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip (unboxed editorial tabs) */}
      {presentCategories.length > 1 && (
        <div
          role="group"
          aria-label="Filter tasks by category"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pb-2.5 text-xs"
        >
          <button
            type="button"
            aria-pressed={effectiveCategoryFilter === 'all'}
            onClick={() => setCategoryFilter('all')}
            className="bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap transition-opacity"
            style={{
              color: effectiveCategoryFilter === 'all' ? 'var(--ink)' : 'var(--ink-3)',
              fontWeight: effectiveCategoryFilter === 'all' ? 600 : 400,
              textDecoration: effectiveCategoryFilter === 'all' ? 'underline' : 'none',
              textUnderlineOffset: '4px',
            }}
          >
            All categories
          </button>
          {presentCategories.map((cat) => {
            const active = effectiveCategoryFilter.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategoryFilter(cat)}
                className="bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap transition-opacity"
                style={{
                  color: active ? 'var(--violet-ink)' : 'var(--ink-3)',
                  fontWeight: active ? 600 : 400,
                  textDecoration: active ? 'underline' : 'none',
                  textUnderlineOffset: '4px',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* Task List */}
      {tasks.length === 0 ? (
        <p className="text-xs m-0 pt-1" style={{ color: 'var(--ink-3)' }}>
          Add your top work priorities above—changes save automatically and unfinished items carry forward tomorrow.
        </p>
      ) : visibleTasks.length === 0 ? (
        <div
          className="flex items-center justify-between gap-3 py-4 border-t text-xs"
          style={{ borderColor: 'var(--rule)', color: 'var(--ink-3)' }}
        >
          <span>No tasks match this filter.</span>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setCategoryFilter('all');
            }}
            className="bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer"
            style={{ color: 'var(--violet-ink)' }}
          >
            Show all tasks
          </button>
        </div>
      ) : (
        <ul
          aria-label="Daily tasks"
          className="list-none m-0 p-0 border-t"
          style={{ borderColor: 'var(--rule)' }}
        >
          {visibleTasks.map((task) => {
            const priority = getEffectiveTaskPriority(task);
            const category = getEffectiveTaskCategory(task);
            const isEditing = editingTaskId === task.id;
            const isExpanded = Boolean(expandedTaskIds[task.id]);
            const subSummary = computeSubtaskSummary(task.subtasks);
            const hasNotes = Boolean(task.notes && task.notes.trim().length > 0);

            return (
              <li
                key={task.id}
                className="py-2.5 border-b transition-colors"
                style={{
                  borderColor: 'var(--rule)',
                }}
              >
                <div
                  className="flex items-start justify-between gap-3"
                  style={{
                    opacity: task.done && !isExpanded ? 0.72 : 1,
                  }}
                >
                  {isEditing ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 min-w-0">
                      <label htmlFor={`edit-task-${task.id}`} className="sr-only">
                        Edit task title
                      </label>
                      <input
                        id={`edit-task-${task.id}`}
                        type="text"
                        value={editingText}
                        maxLength={BLUEPRINT_LIMITS.TASK_TEXT_MAX}
                        autoFocus
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitEdit();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            handleCancelEdit();
                          }
                        }}
                        className="folio-input px-2.5 py-1.5 text-sm flex-1 min-w-0"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label="Edit task category"
                          value={editingCategory}
                          onChange={(e) => setEditingCategory(e.target.value)}
                          className="folio-input !w-auto !h-[32px] px-2 text-xs"
                        >
                          {Array.from(new Set([...DEFAULT_TASK_CATEGORIES, editingCategory])).map(
                            (cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            )
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={handleCommitEdit}
                          className="folio-btn-primary !min-h-[32px] !px-2.5 text-xs"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          aria-label="Cancel editing task"
                          className="folio-btn-outline !min-h-[32px] !px-2 text-xs"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={task.done}
                          aria-label={`${task.done ? 'Mark incomplete' : 'Complete'} "${task.text}"`}
                          onClick={() => handleToggleTask(task.id)}
                          className="mt-0.5 w-5 h-5 shrink-0 border flex items-center justify-center bg-transparent cursor-pointer transition-colors"
                          style={{
                            borderColor: task.done ? 'var(--violet)' : 'var(--ink-3)',
                            background: task.done ? 'var(--violet)' : 'transparent',
                            color: 'var(--on-violet)',
                          }}
                        >
                          {task.done && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <span
                            data-discreet={discreetMode ? 'true' : 'false'}
                            className={`block text-sm leading-snug break-words ${
                              task.done ? 'line-through' : 'font-medium'
                            } ${discreetMode ? 'folio-discreet-veil' : ''}`}
                            style={{ color: task.done ? 'var(--ink-3)' : 'var(--ink)' }}
                          >
                            {task.text}
                          </span>

                          {/* Unboxed metadata row: Priority · Category · Subtasks · Notes · Carried date */}
                          <div
                            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-xs"
                            style={{ color: 'var(--ink-3)' }}
                          >
                            <button
                              type="button"
                              onClick={() => handleCyclePriority(task.id)}
                              title="Click to cycle priority (High / Medium / Low)"
                              aria-label={`Priority ${TASK_PRIORITY_LABELS[priority]} for "${task.text}" — click to change`}
                              className="bg-transparent border-0 p-0 text-xs font-medium cursor-pointer hover:underline underline-offset-4"
                              style={{ color: task.done ? 'var(--ink-3)' : PRIORITY_COLOR[priority] }}
                            >
                              {TASK_PRIORITY_LABELS[priority]}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span>{category}</span>

                            {subSummary.total > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleExpand(task.id)}
                                  className="bg-transparent border-0 p-0 text-xs font-mono-tabular cursor-pointer hover:underline underline-offset-4"
                                  style={{
                                    color:
                                      subSummary.completed === subSummary.total
                                        ? 'var(--violet-ink)'
                                        : 'var(--ink-2)',
                                  }}
                                >
                                  {subSummary.completed}/{subSummary.total} subtasks
                                </button>
                              </>
                            )}

                            {hasNotes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleExpand(task.id)}
                                  className="bg-transparent border-0 p-0 text-xs cursor-pointer hover:underline underline-offset-4"
                                  style={{ color: 'var(--violet-ink)' }}
                                >
                                  Notes
                                </button>
                              </>
                            )}

                            {subSummary.total === 0 && !hasNotes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleExpand(task.id)}
                                  className="bg-transparent border-0 p-0 text-xs cursor-pointer hover:underline underline-offset-4"
                                  style={{ color: 'var(--ink-3)' }}
                                >
                                  {isExpanded ? 'Hide details' : 'Subtasks & notes'}
                                </button>
                              </>
                            )}

                            {task.carriedFromDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  Carried from {formatShortDate(task.carriedFromDate)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleExpand(task.id)}
                          aria-expanded={isExpanded}
                          aria-label={
                            isExpanded
                              ? `Hide subtasks and notes for "${task.text}"`
                              : `Open subtasks and notes for "${task.text}"`
                          }
                          title={isExpanded ? 'Hide subtasks & notes' : 'Subtasks & Markdown notes'}
                          className="bg-transparent border-0 p-1.5 cursor-pointer opacity-70 hover:opacity-100"
                          style={{ color: isExpanded ? 'var(--violet-ink)' : 'var(--ink-3)' }}
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-200 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(task)}
                          aria-label={`Edit task "${task.text}"`}
                          className="bg-transparent border-0 p-1.5 cursor-pointer opacity-65 hover:opacity-100"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          aria-label={`Delete task "${task.text}"`}
                          className="bg-transparent border-0 p-1.5 cursor-pointer opacity-65 hover:opacity-100"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {isExpanded && !isEditing && (
                  <TaskDetailsPanel
                    task={task}
                    discreetMode={discreetMode}
                    onUpdateSubtasks={(nextSubs) => handleUpdateTaskSubtasks(task.id, nextSubs)}
                    onUpdateNotes={(nextNotes) => handleUpdateTaskNotes(task.id, nextNotes)}
                    onBlurNotes={() => onFlushAutosave?.()}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
