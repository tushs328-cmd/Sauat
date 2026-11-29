import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';

test('demo build keeps ordinary progression, jury opt-in, relative assets and versioned cache', async () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'saulat-demo-contract-'));
  try {
    const result = spawnSync(process.execPath, ['scripts/build-static.mjs', '--include-draft'], { cwd: process.cwd(), env: { ...process.env, SAULAT_DIST_DIR: output }, encoding: 'utf8' });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    const manifest = JSON.parse(fs.readFileSync(path.join(output, 'content', 'manifest.json'), 'utf8'));
    assert.equal(manifest.stories.length, 7);
    assert.ok(manifest.stories.every((story) => story.reviewStatus.kk === 'draft' && story.reviewStatus.ru === 'draft'));

    const index = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
    const main = fs.readFileSync(path.join(output, 'js', 'main.js'), 'utf8');
    const webManifest = JSON.parse(fs.readFileSync(path.join(output, 'manifest.webmanifest'), 'utf8'));
    const serviceWorker = fs.readFileSync(path.join(output, 'sw.js'), 'utf8');
    assert.match(index, /href="\.\/sauat\.css(?:\?v=[^\"]+)?"/);
    assert.match(index, /src="\.\/js\/main\.js(?:\?v=[^\"]+)?"/);
    assert.equal(fs.existsSync(path.join(output, 'legacy.html')), false);
    assert.equal(fs.existsSync(path.join(output, 'app.js')), false);
    assert.equal(fs.existsSync(path.join(output, 'styles.css')), false);
    assert.deepEqual(webManifest.icons.map((icon) => icon.src), ['./icons/icon-192.svg', './icons/icon-512.svg']);
    assert.doesNotMatch(main, /if \(demoMode \|\| devMode \|\| state\.juryMode\)/);
    assert.match(main, /if \(devMode \|\| state\.juryMode\) return true/);
    assert.match(main, /taskProgress\(activeProgress\(\), state\.story\.id/);
    assert.match(main, /state\.taskIndex \+ 1\}\/\$\{state\.story\.tasks\.length\}/);
    assert.doesNotMatch(main, /state\.story\.sources\.map/);
    assert.match(main, /class="evidence-group"/);
    assert.match(main, /data-evidence-more/);
    assert.doesNotMatch(main, /<details class="evidence-group"/);
    assert.doesNotMatch(main, /staticUrl\('assets\/hero_student\.webp'\)/);
    assert.doesNotMatch(serviceWorker, /hero_student\.webp/);
    const manifestOnly = createHash('sha256').update(JSON.stringify(manifest)).digest('hex').slice(0, 12);
    assert.doesNotMatch(serviceWorker, new RegExp(`saulat-static-${manifestOnly}-`));

    const start = main.indexOf('function eventErrorType');
    const end = main.indexOf('\nfunction ratio', start);
    const { summarizeEvents } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(main.slice(start, end))}`);
    const syntheticEvent = (eventId, overrides = {}) => ({ synthetic: true, eventId, mode: 'practice', skill: 'infer', firstTry: true, answerCorrect: false, evidenceCorrect: true, hintsUsed: 0, ...overrides });
    const summary = summarizeEvents([
      syntheticEvent('reflect-evidence-synthetic-1'),
      syntheticEvent('reflect-evidence-synthetic-2', { answerCorrect: true }),
      syntheticEvent('reflect-meaning-synthetic-1', { answerCorrect: true, evidenceCorrect: true }),
      syntheticEvent('reflect-connection-synthetic-1'),
      syntheticEvent('event-synthetic-1'),
      syntheticEvent('reflect-ignored-synthetic-1'),
      syntheticEvent('event-jury-synthetic-1', { eventId: 'reflect-meaning-jury-1', mode: 'jury' })
    ]);
    assert.deepEqual(summary.reflection.types, [{ type: 'evidence', count: 2 }, { type: 'meaning', count: 1 }, { type: 'connection', count: 1 }]);
    assert.equal(summary.reflection.total, 4);

    const helperStart = main.indexOf('function isSourceLikeTitle');
    const helperEnd = main.indexOf('\nfunction onboarding', helperStart);
    const { groupEvidenceByDocument, storyResultSummary, storyResultText } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(main.slice(helperStart, helperEnd))}`);
    const groups = groupEvidenceByDocument([
      { title: { ru: 'Досье раскопок' }, segments: [{ id: 'e1' }] },
      { title: { ru: 'Портал «Қазақстан тарихы»' }, segments: [{ id: 'e2' }] }
    ]);
    assert.deepEqual(groups.map((group) => group.label), ['Досье раскопок', 'Документ 2']);
    const story = { id: 'demo', tasks: [{ id: 't1', skill: 'find' }, { id: 't2', skill: 'infer' }, { id: 't3', skill: 'evidence' }] };
    const progress = { tasks: { 'demo:t1': { firstTry: { complete: true } }, 'demo:t2': { firstTry: { complete: false } }, 'demo:t3': { firstTry: { complete: true } } } };
    assert.deepEqual(storyResultSummary(story, progress), { found: 2, total: 3, repeatSkills: ['infer'] });
    assert.equal(storyResultText(story, progress, 'ru'), 'Ты нашёл 2 из 3 с первой попытки');
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});
