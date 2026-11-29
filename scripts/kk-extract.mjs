import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = path.join(projectRoot, 'content');
const i18nDir = path.join(projectRoot, 'public', 'js', 'i18n');

function parseArgs(argv) {
  const options = { story: null, all: false, out: path.join(projectRoot, 'docs', 'review') };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--all') {
      options.all = true;
    } else if (argument === '--story') {
      options.story = argv[++index];
    } else if (argument === '--out') {
      options.out = path.resolve(process.cwd(), argv[++index]);
    } else if (argument === '--help' || argument === '-h') {
      console.log('Использование: node scripts/kk-extract.mjs --story <id> [--out <папка>]');
      console.log('           node scripts/kk-extract.mjs --all [--out <папка>]');
      process.exit(0);
    } else {
      throw new Error(`Неизвестный аргумент: ${argument}`);
    }
  }
  if ((options.story && options.all) || (!options.story && !options.all)) {
    throw new Error('Укажите ровно один режим: --story <id> или --all.');
  }
  if (options.story && !/^[A-Za-z0-9_-]+$/.test(options.story)) {
    throw new Error('ID истории содержит недопустимые символы.');
  }
  return options;
}

function readStories() {
  return fs.readdirSync(contentDir)
    .filter((file) => file.endsWith('.json') && file !== 'manifest.json')
    .map((file) => JSON.parse(fs.readFileSync(path.join(contentDir, file), 'utf8')))
    .filter((story) => story && story.id);
}

function selectStories(options) {
  const stories = readStories();
  if (options.story) {
    const story = stories.find((candidate) => candidate.id === options.story);
    if (!story) throw new Error(`История с ID «${options.story}» не найдена в content/.`);
    return [story];
  }
  return stories.filter((story) => !story.isTestFixture);
}

function collectBilingualRows(value, fieldPath = '', rows = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const itemId = item && typeof item === 'object' && typeof item.id === 'string'
        ? item.id
        : String(index + 1);
      collectBilingualRows(item, `${fieldPath}[${itemId}]`, rows);
    });
    return rows;
  }
  if (!value || typeof value !== 'object') return rows;

  const hasRussian = Object.prototype.hasOwnProperty.call(value, 'ru');
  const hasKazakh = Object.prototype.hasOwnProperty.call(value, 'kk');
  if (hasRussian || hasKazakh) {
    const russian = typeof value.ru === 'string' ? value.ru : '';
    const kazakh = typeof value.kk === 'string' ? value.kk : '';
    if (russian || kazakh || hasRussian || hasKazakh) {
      rows.push({ field: fieldPath || '<root>', ru: russian, kk: kazakh });
    }
    return rows;
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === 'reviewStatus') continue;
    collectBilingualRows(child, fieldPath ? `${fieldPath}.${key}` : key, rows);
  }
  return rows;
}

function markdownCell(value) {
  return String(value ?? '')
    .replaceAll('\\', '\\\\')
    .replaceAll('|', '\\|')
    .replaceAll('\r\n', '<br>')
    .replaceAll('\n', '<br>')
    .replaceAll('\r', '<br>');
}

function storyMarkdown(story) {
  const rows = collectBilingualRows(story);
  const lines = [
    `# Проверка казахского текста: ${story.id}`,
    '',
    `- Тип: \`${story.kind ?? 'не указан'}\``,
    `- Текущий статус KK: \`${story.reviewStatus?.kk ?? 'не указан'}\``,
    '- Поля собраны из JSON; значения «комментарий» и «статус» заполняет носитель.',
    '',
    '| id поля | русский текст | казахский текст | комментарий носителя | статус (ок / правка) |',
    '|---|---|---|---|---|',
    ...rows.map((row) => `| ${markdownCell(row.field)} | ${markdownCell(row.ru)} | ${markdownCell(row.kk)} |  |  |`),
    '',
  ];
  return lines.join('\n');
}

async function readInterface() {
  const [ruModule, kkModule] = await Promise.all([
    import(pathToFileURL(path.join(i18nDir, 'ru.js')).href),
    import(pathToFileURL(path.join(i18nDir, 'kk.js')).href),
  ]);
  return { ru: ruModule.default, kk: kkModule.default };
}

async function interfaceMarkdown() {
  const { ru, kk } = await readInterface();
  const keys = [...new Set([...Object.keys(ru), ...Object.keys(kk)])];
  return [
    '# Проверка казахского интерфейса',
    '',
    'Комментарий носителя и решение по формулировке добавляются проверяющим в этом файле или в задаче на правку.',
    '',
    '| ключ | ru | kk |',
    '|---|---|---|',
    ...keys
      .filter((key) => typeof ru[key] === 'string' || typeof kk[key] === 'string')
      .map((key) => `| ${markdownCell(key)} | ${markdownCell(ru[key] ?? '')} | ${markdownCell(kk[key] ?? '')} |`),
    '',
  ].join('\n');
}

async function generate(options) {
  const stories = selectStories(options);
  fs.mkdirSync(options.out, { recursive: true });
  for (const story of stories) {
    fs.writeFileSync(path.join(options.out, `kk_review_${story.id}.md`), storyMarkdown(story), 'utf8');
  }
  fs.writeFileSync(path.join(options.out, 'kk_review_interface.md'), await interfaceMarkdown(), 'utf8');
  console.log(`Создано листов историй: ${stories.length}`);
  console.log(`Папка: ${options.out}`);
}

try {
  await generate(parseArgs(process.argv.slice(2)));
} catch (error) {
  console.error(`Ошибка: ${error.message}`);
  process.exitCode = 1;
}
