import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { formatSummary, readEventsFromDirectory, summarizeEvents } from '../scripts/pilot-summary.mjs';

// Синтетические фикстуры: это не реальные ученики и не результаты пилота.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saulat-pilot-synthetic-'));
try {
  const syntheticEntry = {
    eventId: 'synthetic-entry-1', anonId: 'synthetic-student-a', storyId: 'diag_entry_001', taskId: 't1',
    mode: 'diagnostic', firstTry: true, answerCorrect: true, evidenceCorrect: true, hintsUsed: 0
  };
  const syntheticExit = {
    eventId: 'synthetic-exit-1', anonId: 'synthetic-student-a', storyId: 'diag_exit_001', taskId: 't1',
    mode: 'diagnostic', firstTry: true, answerCorrect: false, evidenceCorrect: true, hintsUsed: 0, errorType: 'fact_not_found'
  };
  const syntheticPractice = {
    eventId: 'synthetic-practice-1', anonId: 'synthetic-student-b', storyId: 'case_001', taskId: 't1',
    mode: 'practice', firstTry: true, answerCorrect: false, evidenceCorrect: false, hintsUsed: 1, errorType: 'similar_not_proving'
  };
  fs.writeFileSync(path.join(directory, 'student-a.json'), JSON.stringify({ events: [syntheticEntry, syntheticExit] }));
  fs.writeFileSync(path.join(directory, 'student-b.json'), JSON.stringify([syntheticPractice, syntheticPractice]));

  const events = readEventsFromDirectory(directory);
  const summary = summarizeEvents(events);
  assert.equal(events.length, 3, 'дубликат eventId в синтетическом экспорте удаляется');
  assert.deepEqual(summary.entry, { correct: 1, total: 1, percentage: 100 });
  assert.deepEqual(summary.exit, { correct: 0, total: 1, percentage: 0 });
  assert.equal(summary.learners, 2);
  assert.equal(summary.hinted.count, 1);
  assert.equal(summary.errors[0].type, 'fact_not_found');
  assert.match(formatSummary(summary), /Разница.*-100,0 п\.п\./u);
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
