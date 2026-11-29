import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NO_DATA = 'нет данных';

function extractEvents(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.events)) return payload.events;
  return [];
}

export function readEventsFromDirectory(directory) {
  const absoluteDirectory = path.resolve(directory);
  if (!fs.existsSync(absoluteDirectory) || !fs.statSync(absoluteDirectory).isDirectory()) {
    throw new Error(`Папка не найдена: ${directory}`);
  }

  const eventsById = new Map();
  for (const name of fs.readdirSync(absoluteDirectory).sort()) {
    if (path.extname(name).toLowerCase() !== '.json') continue;
    const filePath = path.join(absoluteDirectory, name);
    if (!fs.statSync(filePath).isFile()) continue;
    try {
      const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      for (const event of extractEvents(payload)) {
        if (event && typeof event === 'object' && typeof event.eventId === 'string' && event.eventId) {
          eventsById.set(event.eventId, event);
        }
      }
    } catch {
      // Один повреждённый экспорт не должен превращать остальные данные в выдуманный результат.
    }
  }
  return [...eventsById.values()];
}

function ratio(num, den) {
  if (!den) return NO_DATA;
  return `${num}/${den} (${((num / den) * 100).toFixed(1).replace('.', ',')}%)`;
}

function percentagePoints(num, den) {
  if (!den) return null;
  return (num / den) * 100;
}

function signedPercentage(value) {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1).replace('.', ',')} п.п.`;
}

export function summarizeEvents(events) {
  const learners = new Set(events.map((event) => event.anonId).filter((value) => typeof value === 'string' && value));
  const entry = events.filter((event) => event.mode === 'diagnostic' && event.firstTry && /^diag_entry(?:_|$)/.test(event.storyId));
  const exit = events.filter((event) => event.mode === 'diagnostic' && event.firstTry && /^diag_exit(?:_|$)/.test(event.storyId));
  const isCorrectWithoutHint = (event) => event.answerCorrect === true && event.evidenceCorrect === true && event.hintsUsed === 0;
  const errorCounts = new Map();
  for (const event of events) {
    if (!event.firstTry || typeof event.errorType !== 'string' || !event.errorType) continue;
    errorCounts.set(event.errorType, (errorCounts.get(event.errorType) || 0) + 1);
  }
  const errors = [...errorCounts.entries()]
    .sort(([leftType, leftCount], [rightType, rightCount]) => rightCount - leftCount || leftType.localeCompare(rightType))
    .map(([type, count]) => ({ type, count }));
  const hinted = events.filter((event) => Number.isInteger(event.hintsUsed) && event.hintsUsed > 0).length;
  const entryCorrect = entry.filter(isCorrectWithoutHint).length;
  const exitCorrect = exit.filter(isCorrectWithoutHint).length;

  return {
    learners: learners.size,
    events: events.length,
    entry: { correct: entryCorrect, total: entry.length, percentage: percentagePoints(entryCorrect, entry.length) },
    exit: { correct: exitCorrect, total: exit.length, percentage: percentagePoints(exitCorrect, exit.length) },
    difference: entry.length && exit.length ? exitCorrect / exit.length * 100 - entryCorrect / entry.length * 100 : null,
    hinted: { count: hinted, total: events.length },
    errors
  };
}

export function formatSummary(summary) {
  if (!summary.events) return NO_DATA;
  const topErrors = summary.errors.length
    ? summary.errors.map(({ type, count }) => `${type} — ${count}`).join('; ')
    : NO_DATA;
  const difference = summary.difference === null ? NO_DATA : signedPercentage(summary.difference);
  return [
    'Пилотная сводка',
    '',
    '| Метрика | Значение |',
    '|---|---:|',
    `| Ученики | ${summary.learners} |`,
    `| События | ${summary.events} |`,
    `| Входная диагностика: верно с первой попытки без подсказок | ${ratio(summary.entry.correct, summary.entry.total)} |`,
    `| Итоговая диагностика: верно с первой попытки без подсказок | ${ratio(summary.exit.correct, summary.exit.total)} |`,
    `| Разница (итоговая − входная) | ${difference} |`,
    `| Использование подсказок | ${ratio(summary.hinted.count, summary.hinted.total)} |`,
    `| Топ типов ошибок (только первые попытки) | ${topErrors} |`
  ].join('\n');
}

export function main(directory) {
  const events = readEventsFromDirectory(directory);
  console.log(formatSummary(summarizeEvents(events)));
}

const scriptPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (scriptPath === path.resolve(fileURLToPath(import.meta.url))) {
  const directory = process.argv[2];
  if (!directory) {
    console.error('Использование: node scripts/pilot-summary.mjs <папка-с-экспортами>');
    process.exitCode = 1;
  } else {
    try {
      main(directory);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
