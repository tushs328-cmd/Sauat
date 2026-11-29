import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('каждый модуль, импортируемый main.js, есть в офлайн-списках', () => {
  const imports = [...read('public/js/main.js').matchAll(/from '\.\/([\w.-]+\.js)'/g)].map((match) => match[1]);
  assert.ok(imports.length > 3);
  for (const file of ['scripts/build-static.mjs', 'public/sw.js']) {
    const source = read(file);
    for (const name of imports) {
      if (name.startsWith('i18n')) continue;
      assert.ok(source.includes(`js/${name}`), `${file}: нет js/${name} в офлайн-списке`);
    }
  }
});

test('сборка не вставляет второе объявление activeProgress поверх исходного', () => {
  const source = read('public/js/main.js');
  const declarations = source.match(/(?:const|function)\s+activeProgress/g) || [];
  assert.ok(declarations.length <= 1, 'в исходнике больше одного объявления activeProgress');
  const build = read('scripts/build-static.mjs');
  assert.ok(build.includes('activeProgress\\b/.test(main)'),'build-static.mjs должен проверять существующее объявление activeProgress до вставки');
});
