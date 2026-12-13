import type { TaskSubtask } from '../types/journal';
import { computeSubtaskSummary } from './rollups';

export interface SubtaskToggleOutcome {
  nextSubtasks: TaskSubtask[];
  toggledId: string | null;
  justCompleted: boolean;
  justUnchecked: boolean;
  allSubtasksJustCompleted: boolean;
  completedCount: number;
  totalCount: number;
  completionRate: number | null;
}

export interface SubtaskSparkVector {
  id: string;
  angleDeg: number;
  tx: number;
  ty: number;
  delayMs: number;
  accent: 'primary' | 'secondary';
  shape: 'ray' | 'diamond';
}

/**
 * Six balanced editorial rays & micro-diamonds radiating tightly (~14-18px)
 * around a checked subtask box so completion feels crisp without visual clutter.
 */
export const SUBTASK_SPARK_VECTORS: ReadonlyArray<SubtaskSparkVector> = [
  { id: 'n', angleDeg: -90, tx: 0, ty: -16, delayMs: 0, accent: 'primary', shape: 'ray' },
  { id: 'ne', angleDeg: -30, tx: 14, ty: -8, delayMs: 20, accent: 'secondary', shape: 'diamond' },
  { id: 'se', angleDeg: 30, tx: 14, ty: 8, delayMs: 10, accent: 'primary', shape: 'ray' },
  { id: 's', angleDeg: 90, tx: 0, ty: 16, delayMs: 25, accent: 'secondary', shape: 'diamond' },
  { id: 'sw', angleDeg: 150, tx: -14, ty: 8, delayMs: 15, accent: 'primary', shape: 'ray' },
  { id: 'nw', angleDeg: -150, tx: -14, ty: -8, delayMs: 30, accent: 'secondary', shape: 'diamond' },
];

export const SUBTASK_BURST_DURATION_MS = 620;
export const SUBTASK_ALL_DONE_DURATION_MS = 1100;

/**
 * Pure state transition when toggling a subtask checkbox.
 * Determines whether the click completed a step, unchecked a step,
 * or crossed the 100% completion threshold for the parent task.
 */
export function evaluateSubtaskToggle(
  subtasks: TaskSubtask[],
  targetId: string
): SubtaskToggleOutcome {
  const prevSummary = computeSubtaskSummary(subtasks);
  let toggled: TaskSubtask | null = null;
  let wasDone = false;

  const nextSubtasks = subtasks.map((sub) => {
    if (sub.id !== targetId) return sub;
    wasDone = sub.done;
    const updated: TaskSubtask = { ...sub, done: !sub.done };
    toggled = updated;
    return updated;
  });

  const nextSummary = computeSubtaskSummary(nextSubtasks);

  if (!toggled) {
    return {
      nextSubtasks: subtasks,
      toggledId: null,
      justCompleted: false,
      justUnchecked: false,
      allSubtasksJustCompleted: false,
      completedCount: prevSummary.completed,
      totalCount: prevSummary.total,
      completionRate: prevSummary.rate,
    };
  }

  const justCompleted = !wasDone;
  const justUnchecked = wasDone;
  const allSubtasksJustCompleted =
    justCompleted &&
    nextSummary.total > 0 &&
    nextSummary.completed === nextSummary.total &&
    prevSummary.completed < prevSummary.total;

  return {
    nextSubtasks,
    toggledId: targetId,
    justCompleted,
    justUnchecked,
    allSubtasksJustCompleted,
    completedCount: nextSummary.completed,
    totalCount: nextSummary.total,
    completionRate: nextSummary.rate,
  };
}
