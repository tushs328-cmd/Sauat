import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

test('kk-extract создаёт лист с полями минимальной fixture-истории', () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'saulat-kk-review-'));
  try {
    execFileSync(process.execPath, [
      'scripts/kk-extract.mjs',
      '--story', 'fixture_test',
      '--out', output,
    ], { cwd: process.cwd(), stdio: 'pipe', encoding: 'utf8' });

    const storyFile = path.join(output, 'kk_review_fixture_test.md');
    const interfaceFile = path.join(output, 'kk_review_interface.md');
    assert.equal(fs.existsSync(storyFile), true);
    assert.equal(fs.existsSync(interfaceFile), true);
    const storyMarkdown = fs.readFileSync(storyFile, 'utf8');
    assert.match(storyMarkdown, /\| title \| ТЕСТОВЫЙ ФРАГМЕНТ: Бумажный мост \| ТЕСТТІК ҮЗІНДІ: Қағаз көпір \|/);
    assert.match(storyMarkdown, /\| tasks\[t1\]\.question \| Какой цвет моста прямо назван в тексте\? \| Мәтінде көпірдің түсі қандай деп жазылған\? \|/);
    assert.match(storyMarkdown, /\| tasks\[t1\]\.options\[a\]\.text \| Синий \| Көк \|/);
    assert.match(fs.readFileSync(interfaceFile, 'utf8'), /\| heroTitle \| Читай историю\. Докажи ответ текстом\. \| Оқиғаны оқы\. Жауабыңды мәтінмен дәлелде\. \|/);
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});
