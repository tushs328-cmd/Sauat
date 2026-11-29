import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { taskProgress, recordHint } from '../public/js/storage.js';

const source = fs.readFileSync(new URL('../public/js/main.js', import.meta.url), 'utf8');
function sliceFunction(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `${start} exists`);
  return source.slice(from, to);
}

test('jury resumes its own unsolved task and leaves regular progress untouched', async () => {
  const state = {
    juryMode: true,
    juryProgress: null,
    progress: { schemaVersion: 1, xp: 25, tasks: { 'story:one': { solved: true } }, completedStories: [], history: [] },
    story: { id: 'story', kind: 'practice', tasks: [{ id: 'one' }, { id: 'two' }] },
    view: 'story'
  };
  const activeProgress = new Function('state', `${sliceFunction('const activeProgress =', '\nfunction header')}; return activeProgress;`)(state);
  const action = new Function('state', 'storyUnlocked', 'taskProgress', 'activeProgress', 'render', `${sliceFunction('async function action(', '\nasync function submitTask')}; return action;`)(state, () => true, taskProgress, activeProgress, () => {});

  await action('start-tasks');
  assert.equal(state.taskIndex, 0);
  assert.equal(state.juryProgress.tasks['story:one'], undefined);
  assert.equal(state.progress.tasks['story:one'].solved, true);

  state.juryProgress.tasks['story:one'] = { solved: true };
  await action('start-tasks');
  assert.equal(state.taskIndex, 1);
});

test('jury hint button uses its own hint count and stops at level three', async () => {
  const state = {
    juryMode: true,
    juryProgress: { schemaVersion: 1, xp: 0, tasks: { 'story:one': { attempts: 1, hintsUsed: 1 } }, completedStories: [], history: [] },
    progress: { schemaVersion: 1, xp: 0, tasks: { 'story:one': { attempts: 1, hintsUsed: 0 } }, completedStories: [], history: [] },
    story: { id: 'story', kind: 'practice', tasks: [{ id: 'one', type: 'find', question: { ru: 'Question' }, options: [{ id: 'a', text: { ru: 'A' } }], requireEvidence: false }] },
    taskIndex: 0, lang: 'ru', selectedOptions: [], selectedEvidence: [], feedback: { complete: false, answerCorrect: false, evidenceCorrect: true, errorType: 'fact_not_found' }, reflectionChoice: 'evidence', hint: null
  };
  const activeProgress = () => state.juryProgress;
  const taskScreen = new Function('state', 'taskProgress', 'activeProgress', 'header', 't', 'f', 'esc', 'text', 'taskLabel', 'dictionary', 'storyBadge', 'reviewBanner', 'evidenceTrail', 'errorTypeLabel', `${sliceFunction('function taskScreen()', '\nfunction reveal()')}; return taskScreen;`)(
    state, taskProgress, activeProgress, () => '', (key) => key, (key) => key, String, (value) => value?.ru || '', () => 'find', () => ({}), () => '', () => '', () => '', () => 'error'
  );
  assert.match(taskScreen(), /hintNext · 2/);
  await recordHint(state.juryProgress, 'story', 'one', { persist: false });
  assert.match(taskScreen(), /hintNext · 3/);
  await recordHint(state.juryProgress, 'story', 'one', { persist: false });
  assert.doesNotMatch(taskScreen(), /hintNext · 4/);
  assert.equal(state.progress.tasks['story:one'].hintsUsed, 0);
});

test('jury reflection is exported as jury data, not teacher class data', async () => {
  const state = {
    juryMode: true,
    juryProgress: { tasks: { 'story:one': { attempts: 1, hintsUsed: 0 } } },
    progress: { tasks: {} },
    story: { id: 'story', kind: 'practice', contentVersion: 1, tasks: [{ id: 'one', skill: 'infer' }] },
    taskIndex: 0, feedback: { complete: false, answerCorrect: false, evidenceCorrect: true }, reflectionChoice: null, lang: 'ru', manifest: { contentVersion: 1 }
  };
  const queued = [];
  const selectReflection = new Function('state', 'activeProgress', 'taskProgress', 'getAnonId', 'queueEvent', 'flushPendingEvents', 'showHint', `${sliceFunction('async function selectReflection(', '\nasync function showHint')}; return selectReflection;`)(
    state, () => state.juryProgress, taskProgress, async () => 'anon-1', async (event) => queued.push(event), () => {}, () => {}
  );
  await selectReflection('evidence');
  assert.equal(queued.length, 1);
  assert.equal(queued[0].mode, 'jury');
  assert.equal(state.reflectionChoice, 'evidence');
});
