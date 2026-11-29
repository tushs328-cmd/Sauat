import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { hintRevealsAnswer } from '../public/js/engine.js';

const contentDir = path.join(process.cwd(), 'content');
const languages = ['ru', 'kk'];
const commonWords = new Set([
  'будет', 'были', 'быть', 'весь', 'вот', 'где', 'для', 'если', 'есть', 'ещё', 'же', 'или', 'как',
  'когда', 'который', 'может', 'можно', 'надо', 'нужно', 'один', 'одна', 'одной', 'одного', 'после',
  'перед', 'под', 'поэтому', 'правильно', 'при', 'просто', 'также', 'такой', 'текст', 'только', 'три',
  'уже', 'что', 'чтобы', 'этот', 'эта', 'эти', 'это', 'ответ', 'вариант', 'вывод', 'данные', 'действия',
  'событие', 'сведения', 'фрагмент', 'условие', 'цель', 'часть', 'результат', 'объект', 'место', 'верно',
  'бар', 'бұл', 'бір', 'болды', 'болады', 'болып', 'деген', 'дейін', 'және', 'жоқ', 'үшін', 'кейін',
  'кезде', 'қалай', 'қандай', 'қай', 'қажет', 'керек', 'мүмкін', 'туралы', 'тек', 'осы', 'сол', 'әр',
  'бірге', 'бойынша', 'сияқты', 'оның', 'оны', 'олар'
]);
const normalize = (value) => String(value ?? '')
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

function words(value) {
  return new Set(normalize(value).split(/\s+/u).filter(Boolean));
}

function answerKeywords(task, language) {
  const questionWords = words(task.question?.[language]);
  return task.options
    .filter((option) => task.correctOptionIds.includes(option.id))
    .flatMap((option) => [...words(option.text?.[language])])
    .filter((word) => word.length >= 5 && !questionWords.has(word) && !commonWords.has(word));
}

function evidenceReferences(value) {
  return [...String(value ?? '').matchAll(/(?<![\p{L}\p{N}_])e\d+(?![\p{L}\p{N}_])/giu)]
    .map((match) => match[0].toLowerCase());
}

test('подсказки не раскрывают полный ответ и значимые слова правильного варианта', () => {
  const files = fs.readdirSync(contentDir)
    .filter((file) => file.endsWith('.json') && file !== 'manifest.json')
    .sort();

  for (const file of files) {
    const story = JSON.parse(fs.readFileSync(path.join(contentDir, file), 'utf8'));
    for (const task of story.tasks || []) {
      const keywordsByLanguage = Object.fromEntries(
        languages.map((language) => [language, answerKeywords(task, language)])
      );

      for (const hint of task.hints || []) {
        const location = `${file}/${task.id}/${hint.id}`;
        assert.equal(hintRevealsAnswer(hint, task), false, `${location} раскрывает полный текст ответа`);

        for (const language of languages) {
          const references = evidenceReferences(hint.text?.[language]);
          if (hint.level === 1) {
            assert.equal(references.length, 0, `${location}/${language} уровень 1 называет фрагмент`);
          }
          if (hint.level === 2) {
            assert.ok(references.length <= 1, `${location}/${language} уровень 2 называет больше одного фрагмента`);
            for (const evidenceSet of task.acceptedEvidenceSets || []) {
              const namesAllAccepted = evidenceSet.length > 0
                && evidenceSet.every((evidenceId) => references.includes(evidenceId.toLowerCase()));
              assert.equal(
                namesAllAccepted,
                false,
                `${location}/${language} уровень 2 называет все правильные фрагменты набора ${evidenceSet.join(', ')}`
              );
            }
          }
          const hintWords = words(hint.text?.[language]);
          for (const keyword of keywordsByLanguage[language]) {
            assert.equal(
              hintWords.has(keyword),
              false,
              `${location}/${language} содержит ключевое слово правильного ответа «${keyword}»`
            );
          }
        }
      }
    }
  }
});
