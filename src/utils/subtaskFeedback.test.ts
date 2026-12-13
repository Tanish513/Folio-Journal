import test from 'node:test';
import assert from 'node:assert/strict';
import type { TaskSubtask } from '../types/journal';
import {
  evaluateSubtaskToggle,
  SUBTASK_SPARK_VECTORS,
} from './subtaskFeedback';

test('evaluateSubtaskToggle flags justCompleted without all-done when other steps remain', () => {
  const initial: TaskSubtask[] = [
    { id: 's1', text: 'Draft outline', done: false },
    { id: 's2', text: 'Review copy', done: false },
  ];

  const res = evaluateSubtaskToggle(initial, 's1');
  assert.equal(res.toggledId, 's1');
  assert.equal(res.justCompleted, true);
  assert.equal(res.justUnchecked, false);
  assert.equal(res.allSubtasksJustCompleted, false);
  assert.equal(res.completedCount, 1);
  assert.equal(res.totalCount, 2);
  assert.equal(res.completionRate, 50);
  assert.equal(res.nextSubtasks[0].done, true);
  assert.equal(res.nextSubtasks[1].done, false);
});

test('evaluateSubtaskToggle flags allSubtasksJustCompleted when final subtask is checked', () => {
  const initial: TaskSubtask[] = [
    { id: 's1', text: 'Draft outline', done: true },
    { id: 's2', text: 'Review copy', done: false },
  ];

  const res = evaluateSubtaskToggle(initial, 's2');
  assert.equal(res.justCompleted, true);
  assert.equal(res.justUnchecked, false);
  assert.equal(res.allSubtasksJustCompleted, true);
  assert.equal(res.completedCount, 2);
  assert.equal(res.totalCount, 2);
  assert.equal(res.completionRate, 100);
});

test('evaluateSubtaskToggle handles unchecking from 100% without triggering celebration', () => {
  const initial: TaskSubtask[] = [
    { id: 's1', text: 'Draft outline', done: true },
    { id: 's2', text: 'Review copy', done: true },
  ];

  const res = evaluateSubtaskToggle(initial, 's1');
  assert.equal(res.justCompleted, false);
  assert.equal(res.justUnchecked, true);
  assert.equal(res.allSubtasksJustCompleted, false);
  assert.equal(res.completedCount, 1);
  assert.equal(res.completionRate, 50);
  assert.equal(res.nextSubtasks[0].done, false);
});

test('evaluateSubtaskToggle safely ignores missing subtask IDs', () => {
  const initial: TaskSubtask[] = [{ id: 's1', text: 'Step 1', done: false }];
  const res = evaluateSubtaskToggle(initial, 'missing-id');
  assert.equal(res.toggledId, null);
  assert.equal(res.justCompleted, false);
  assert.equal(res.justUnchecked, false);
  assert.equal(res.allSubtasksJustCompleted, false);
  assert.deepEqual(res.nextSubtasks, initial);
});

test('SUBTASK_SPARK_VECTORS provides balanced, compact radial micro-burst geometry', () => {
  assert.equal(SUBTASK_SPARK_VECTORS.length, 6);
  const sumX = SUBTASK_SPARK_VECTORS.reduce((acc, v) => acc + v.tx, 0);
  const sumY = SUBTASK_SPARK_VECTORS.reduce((acc, v) => acc + v.ty, 0);
  assert.equal(sumX, 0);
  assert.equal(sumY, 0);
  for (const v of SUBTASK_SPARK_VECTORS) {
    const radius = Math.hypot(v.tx, v.ty);
    assert.ok(radius >= 14 && radius <= 20, `Expected compact radius for ${v.id}, got ${radius}`);
  }
});
