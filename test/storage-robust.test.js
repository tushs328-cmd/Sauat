import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const projectRoot = process.cwd();

function rememberGlobals(names) {
  return new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
}

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

function restoreGlobals(previous) {
  for (const [name, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
}

function throwingStorage() {
  return {
    getItem() { throw new Error('localStorage недоступен'); },
    setItem() { throw new Error('localStorage недоступен'); },
    removeItem() { throw new Error('localStorage недоступен'); }
  };
}

function fakeIndexedDB() {
  const stores = new Map();
  const operation = (result) => {
    const request = {};
    queueMicrotask(() => { request.result = result; request.onsuccess?.(); });
    return request;
  };
  const database = {
    objectStoreNames: { contains: (name) => stores.has(name) },
    createObjectStore(name) { stores.set(name, new Map()); },
    transaction(name) {
      const store = stores.get(name);
      return { objectStore: () => ({
        get: (key) => operation(store.get(key)),
        getAll: () => operation([...store.values()]),
        put: (value) => { store.set(value.key ?? value.eventId, value); return operation(value); },
        delete: (key) => { store.delete(key); return operation(undefined); }
      }) };
    },
    close() {}
  };
  return {
    open() {
      const request = { result: database };
      queueMicrotask(() => {
        request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    }
  };
}

function event(eventId) {
  return {
    eventId,
    anonId: 'local-test',
    ts: '2026-11-29T00:00:00.000Z',
    contentVersion: 1,
    storyId: 'story-test',
    taskId: 'task-test',
    skill: 'infer',
    mode: 'practice',
    attempt: 1,
    answerCorrect: true,
    evidenceCorrect: true,
    hintsUsed: 0,
    firstTry: true,
    lang: 'ru',
    mentorSource: 'rules'
  };
}

test('storage сохраняет сессию при ошибках localStorage', { concurrency: false }, async () => {
  const previous = rememberGlobals(['localStorage', 'navigator', 'matchMedia', 'window', 'indexedDB']);
  try {
    setGlobal('localStorage', throwingStorage());
    setGlobal('navigator', { language: 'ru-RU', onLine: false });
    setGlobal('matchMedia', () => ({ matches: false }));
    delete globalThis.window;
    delete globalThis.indexedDB;

    const storage = await import(`${pathToFileURL(path.join(projectRoot, 'public/js/storage.js')).href}?robust=${Date.now()}`);
    assert.equal(storage.loadLanguage(), 'ru');
    assert.equal(storage.loadTheme(), 'light');
    assert.equal(storage.hasOnboarded(), false);
    assert.equal(storage.loadDraft(), null);
    assert.deepEqual(await storage.loadProgress(), { schemaVersion: 1, xp: 0, tasks: {}, completedStories: [], history: [] });

    storage.saveLanguage('kk');
    storage.saveTheme('dark');
    storage.finishOnboarding();
    storage.saveDraft({ view: 'task' });
    await storage.saveProgress({ schemaVersion: 1, xp: 7, tasks: {}, completedStories: [], history: [] });
    await storage.queueEvent({ eventId: 'fallback-event' });

    assert.equal(storage.loadLanguage(), 'kk');
    assert.equal(storage.loadTheme(), 'dark');
    assert.equal(storage.hasOnboarded(), true);
    assert.deepEqual(storage.loadDraft(), { schemaVersion: 1, view: 'task' });
    assert.equal((await storage.loadProgress()).xp, 7);
    assert.equal((await storage.exportEvents()).length, 1);
  } finally {
    restoreGlobals(previous);
  }
});

test('собранный static storage безопасно обрабатывает импорт и лимиты', { concurrency: false }, async () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'saulat-static-storage-'));
  const previous = rememberGlobals(['__SAULAT_STATIC__', 'localStorage', 'navigator', 'window', 'indexedDB']);
  try {
    const build = spawnSync(process.execPath, ['scripts/build-static.mjs'], {
      cwd: projectRoot,
      env: { ...process.env, SAULAT_DIST_DIR: output },
      encoding: 'utf8'
    });
    assert.equal(build.status, 0, `${build.stdout}\n${build.stderr}`);

    const storageSource = fs.readFileSync(path.join(output, 'js', 'storage.js'), 'utf8');
    assert.ok(storageSource.indexOf('if (!Array.isArray(incoming))') < storageSource.indexOf('if (incoming.length > 500)'));
    setGlobal('__SAULAT_STATIC__', true);
    setGlobal('localStorage', throwingStorage());
    setGlobal('navigator', { language: 'ru-RU', onLine: false });
    const indexedDB = fakeIndexedDB();
    setGlobal('window', { indexedDB });
    setGlobal('indexedDB', indexedDB);

    const storage = await import(`${pathToFileURL(path.join(output, 'js/storage.js')).href}?robust=${Date.now()}`);
    const validJson = JSON.stringify({ events: [event('object-event')] });
    assert.deepEqual(await storage.importTeacherEvents(JSON.parse(validJson)), { accepted: 1, duplicates: 0, rejected: 0 });
    assert.deepEqual(await storage.importTeacherEvents([event('array-event')]), { accepted: 1, duplicates: 0, rejected: 0 });
    await assert.rejects(() => storage.importTeacherEvents({}), /нет событий/);
    await assert.rejects(() => storage.importTeacherEvents(''), /нет событий/);
    await assert.rejects(() => storage.importTeacherEvents(null), /нет событий/);

    await storage.queueEvent({ eventId: 'static-memory-event' });
    assert.equal((await storage.exportEvents()).length, 1);
  } finally {
    restoreGlobals(previous);
    fs.rmSync(output, { recursive: true, force: true });
  }
});
