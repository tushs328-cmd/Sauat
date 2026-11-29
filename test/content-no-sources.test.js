import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const contentDir = path.join(process.cwd(), 'content');
const forbidden = [
  'kazakhstan.travel',
  'unesco',
  'history.kz',
  'e-history',
  'science advances',
  'http',
  'www.',
  '.kz',
  '.org',
  '.com',
  'nasa',
  'usgs',
  'esa'
];

function visibleLanguageStrings(value, pathParts = [], insideSources = false, result = []) {
  if (typeof value === 'string') {
    const language = pathParts.at(-1);
    if (!insideSources && (language === 'ru' || language === 'kk')) {
      result.push({ path: pathParts.join('.'), value });
    }
    return result;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => visibleLanguageStrings(item, [...pathParts, String(index)], insideSources, result));
    return result;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      visibleLanguageStrings(item, [...pathParts, key], insideSources || key === 'sources', result);
    }
  }
  return result;
}

test('видимый RU/KK-контент не содержит названий источников и URL', () => {
  const files = fs.readdirSync(contentDir)
    .filter((file) => file.endsWith('.json') && file !== 'manifest.json')
    .sort();

  for (const file of files) {
    const story = JSON.parse(fs.readFileSync(path.join(contentDir, file), 'utf8'));
    for (const entry of visibleLanguageStrings(story)) {
      const lower = entry.value.toLowerCase();
      const match = forbidden.find((needle) => lower.includes(needle));
      assert.equal(match, undefined, `${file}/${entry.path} содержит запрещённую ссылку или источник: ${match}`);
    }
  }
});
