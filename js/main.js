globalThis.__SAULAT_STATIC__ = true;
const STATIC_BASE = new URL('../', import.meta.url);
const staticUrl = (value) => new URL(String(value).replace(/^\/+/, ''), STATIC_BASE).href;
import { dictionary } from './i18n/index.js';
import { aboutMentorScreen } from './about-mentor.js';
import { loadContent } from './content.js';
import { evaluateTask, hintRevealsAnswer, nextHint, taskLabel } from './engine.js';
import { JURY_GUIDE_STEPS, juryGuideScreen } from './jury-guide.js';
import { prepareOffline } from './offline.js';
import { PROOF_CHAINS, PROOF_COPY, checkProofChain, proofStory } from './proof-chain.js';
import { clearDraft, exportEvents, flushEvents, getAnonId, importTeacherEvents, loadDraft, loadLanguage, loadProgress, loadTeacherEvents, loadTheme, queueEvent, recordAttempt, recordHint, resetProgress, saveDraft, saveLanguage, saveProgress, saveTheme, taskProgress } from './storage.js';

const params = new URLSearchParams(location.search);
const devMode = params.get('dev') === '1';
const demoMode = globalThis.__SAULAT_STATIC__ === true;
const FONT_SIZE_KEY = 'saulat-font-size-v1';
let historyArmed = false;
function loadFontSize() {
  try { return localStorage.getItem(FONT_SIZE_KEY) === 'large' ? 'large' : 'normal'; } catch { return 'normal'; }
}
function saveFontSize(size) { try { localStorage.setItem(FONT_SIZE_KEY, size === 'large' ? 'large' : 'normal'); } catch {} }
const state = {
  lang: loadLanguage(), theme: loadTheme(), fontSize: loadFontSize(), view: 'map', stories: [], story: null, manifest: null,
  taskIndex: 0, selectedOptions: [], selectedEvidence: [], feedback: null, reflectionChoice: null, hint: null, mentorState: 'none', mentorSource: 'none', juryGuideStep: 0,
  proofSelection: { quote: null, conclusion: null }, proofMatched: [], proofFeedback: null,
  progress: { schemaVersion: 1, xp: 0, tasks: {}, completedStories: [], history: [] }, juryProgress: null, teacherEvents: [], importMessage: '', errorMessage: '', offlineReady: false, offlineState: 'checking', juryMode: params.get('jury') === '1', demoMode
};
const app = document.querySelector('#app');
function applyTheme() { document.documentElement.dataset.theme = state.theme; }
function applyFontSize() { document.documentElement.dataset.fontSize = state.fontSize; }
function applyLanguage() { document.documentElement.lang = state.lang; }
applyTheme();
applyFontSize();
applyLanguage();
const t = (key) => dictionary(state.lang)[key] || dictionary('ru')[key] || key;
const text = (value) => value?.[state.lang] || value?.ru || '';
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
const featureCopy = {
  ru: {
    evidenceTrailTitle: 'След доказательств', evidenceTrailIntro: 'Сверь ответ с текстом истории: цвет показывает, как сработало доказательство.',
    evidenceLegendCorrect: 'выбрано и нужно', evidenceLegendExtra: 'выбрано, но не доказывает', evidenceLegendMissed: 'нужно было выбрать', evidenceLegendNeutral: 'не выбрано', evidenceMeaning: 'Что это доказывает',
    errorDiagnosis: 'Диагноз ответа', errorTypeFactNotFound: 'Не нашёл факт', errorTypeSimilarNotProving: 'Выбрал похожее, но не доказывающее', errorTypeConclusionBeyondData: 'Вывод шире данных',
    errorPatternsTitle: 'Типы ошибок', errorPatternsEmpty: 'В импортированных первых попытках ошибок не найдено.', frequentError: 'Частая ошибка', repeatOnLesson: 'Что повторить на уроке',
    repeatFact: 'Искать точный факт и сверять его с фрагментом.', repeatEvidence: 'Отделять похожий фрагмент от доказательства ответа.', repeatInference: 'Не делать вывод шире того, что сказано в тексте.'
  },
  kk: {
    evidenceTrailTitle: 'Дәлел ізі', evidenceTrailIntro: 'Жауапты тарих мәтінімен салыстыр: түс дәлелдің қалай жұмыс істегенін көрсетеді.',
    evidenceLegendCorrect: 'таңдалды және қажет', evidenceLegendExtra: 'таңдалды, бірақ дәлелдемейді', evidenceLegendMissed: 'таңдау керек еді', evidenceLegendNeutral: 'таңдалмады', evidenceMeaning: 'Бұл нені дәлелдейді',
    errorDiagnosis: 'Жауап диагнозы', errorTypeFactNotFound: 'Фактіні таппады', errorTypeSimilarNotProving: 'Ұқсас, бірақ дәлелдемейтін үзіндіні таңдады', errorTypeConclusionBeyondData: 'Қорытынды деректен кең',
    errorPatternsTitle: 'Қате түрлері', errorPatternsEmpty: 'Импортталған бірінші әрекеттерден қате табылмады.', frequentError: 'Жиі кездесетін қате', repeatOnLesson: 'Сабақта қайталау керек',
    repeatFact: 'Нақты фактіні тауып, оны үзіндімен салыстыру.', repeatEvidence: 'Ұқсас үзіндіні жауаптың дәлелінен ажырату.', repeatInference: 'Қорытындыны мәтіндегі деректен кеңейтпеу.'
  }
};
const f = (key) => featureCopy[state.lang]?.[key] || featureCopy.ru[key] || key;
function flushPendingEvents() { if (!globalThis.__SAULAT_STATIC__) flushEvents().catch(() => {}); }
const icon = (name) => ({ compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13.6 5.1-2.7 6-6 2.7 6 2.6 2.7 6 2.6-6 6-2.6-6-2.7-2.6-6Z"/><circle cx="13.6" cy="13.8" r="1.5"/></svg>', lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>', teacher: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 12v4c2 2 8 2 10 0v-4M21 10v6"/></svg>' }[name] || '');
const practiceStories = () => state.stories.filter((story) => story.kind === 'practice');
const diagnosticStories = () => state.stories.filter((story) => story.kind === 'diagnostic');
const heroStory = () => practiceStories()[0] || diagnosticStories()[0] || state.story;
const activeProgress = () => state.juryMode ? (state.juryProgress ||= { schemaVersion: 1, xp: 0, tasks: {}, completedStories: [], history: [] }) : state.progress;
const practiceComplete = () => practiceStories().length > 0 && practiceStories().every((story) => activeProgress().completedStories.includes(story.id));

function header({ back = false } = {}) {
  const offlineLabel = state.offlineReady ? t('offlineReady') : state.offlineState === 'error' ? t('offlineNotReady') : t('offlineChecking');
  const nextThemeLabel = state.theme === 'dark' ? t('themeLight') : t('themeDark');
  const themeIcon = state.theme === 'dark' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.3A8.5 8.5 0 0 1 8.7 3.5 8.5 8.5 0 1 0 20.5 15.3Z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const modeCorner = state.juryMode ? `<div class="mode-corner"><span class="mode-note">${esc(t('juryMode'))} · ${esc(state.lang === 'ru' ? 'все истории открыты' : 'барлық оқиғалар ашық')}</span></div>` : '';
  const languageCode = state.lang === 'ru' ? 'Қазақша' : 'Русский';
  const largeFont = state.fontSize === 'large';
  const fontSizeActionLabel = largeFont ? t('fontSizeNormal') : t('fontSizeLarge');
  return `<header class="topbar"><button class="brand" data-action="map" type="button" aria-label="SAUAT"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false"><path d="M5 11c6-3 12-3 19 1v27c-7-4-13-4-19-1z"/><path d="M43 11c-6-3-12-3-19 1v27c7-4 13-4 19-1z"/><path d="M10 17c3-1 6-1 9 0M10 22c3-1 6-1 9 0M29 17c3-1 6-1 9 0"/><path d="m29 26 3 3 6-7"/></svg></span><span><strong>SAUAT</strong><small>${esc(t('slogan'))}</small></span></button><div class="top-actions">${back ? `<button class="icon-button" data-action="map" type="button" aria-label="${esc(t('back'))}">← <span>${esc(t('back'))}</span></button>` : ''}<span class="offline-status ${state.offlineReady ? 'ready' : ''}" aria-label="${esc(offlineLabel)}" title="${esc(offlineLabel)}" aria-live="polite"><span class="status-dot"></span><span class="offline-label">${esc(offlineLabel)}</span></span><button class="font-size-toggle" data-font-size-toggle type="button" aria-label="${esc(fontSizeActionLabel)}" aria-pressed="${largeFont}" data-large-label="${esc(t('fontSizeNormal'))}" data-normal-label="${esc(t('fontSizeLarge'))}" data-large-aria-label="${esc(t('fontSizeNormal'))}" data-normal-aria-label="${esc(t('fontSizeLarge'))}"><span class="font-size-icon" aria-hidden="true">A</span><span data-font-size-label>${esc(fontSizeActionLabel)}</span></button><button class="theme-toggle" data-action="toggle-theme" type="button" aria-label="${esc(nextThemeLabel)}" aria-pressed="${state.theme === 'dark'}">${themeIcon}<span class="theme-toggle-label">${esc(nextThemeLabel)}</span></button><button class="language-toggle" data-action="toggle-lang" type="button" aria-label="${esc(t('languageLabel'))}">${languageCode}</button></div>${modeCorner}</header>`;
}

function storyBadge(story) { return story?.isTestFixture ? `<span class="tag sand">${esc(t('testBadge'))}</span>` : ''; }
function storyImage(story, className = 'story-image') {
  const image = story?.image;
  const file = image?.file ? String(image.file).replace(/^\/+/, '') : '';
  const src = file && !/^https?:\/\//i.test(file) ? staticUrl(file) : file;
  const alt = text(image?.alt) || t('reconstructionFallback');
  const caption = image?.isReconstruction ? t('reconstruction') : image?.credit || t('reconstructionFallback');
  const figureCaption = className === 'hero-image' ? '' : `<figcaption>${esc(caption)}</figcaption>`;
  return `<figure class="${className}">${src ? `<img src="${esc(src)}" alt="${esc(alt)}">` : ''}<div class="story-placeholder"${src ? ' hidden' : ''}><span aria-hidden="true">◇</span><strong>${esc(t('reconstruction'))}</strong><small>${esc(t('reconstructionFallback'))}</small></div>${figureCaption}</figure>`;
}
function reviewBanner() {
  return '';
}
function taskTotals(story) {
  const total = story?.tasks?.length || 0;
  const progress = activeProgress();
  const solved = story?.tasks?.filter((task) => taskProgress(progress, story.id, task.id).solved).length || 0;
  const xp = story?.kind === 'practice' ? story.tasks.reduce((sum, task) => sum + Number(taskProgress(progress, story.id, task.id).xpEarned || 0), 0) : 0;
  return { total, solved, xp };
}
function taskCountLabel(total) {
  const count = Math.max(0, Number(total) || 0);
  if (state.lang === 'kk') return `${count} \u0442\u0430\u043f\u0441\u044b\u0440\u043c\u0430`;
  const mod10 = count % 10; const mod100 = count % 100;
  const word = mod10 === 1 && mod100 !== 11 ? '\u0437\u0430\u0434\u0430\u043d\u0438\u0435' : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20) ? '\u0437\u0430\u0434\u0430\u043d\u0438\u044f' : '\u0437\u0430\u0434\u0430\u043d\u0438\u0439';
  return `${count} ${word}`;
}
function journeyTotals() {
  const stories = practiceStories();
  const tasks = stories.flatMap((story) => (story.tasks || []).map((task) => ({ story, task })));
  const progress = activeProgress();
  const solved = tasks.filter(({ story, task }) => taskProgress(progress, story.id, task.id).solved).length;
  return { storiesDone: stories.filter((story) => progress.completedStories.includes(story.id)).length, storiesTotal: stories.length, tasksDone: solved, tasksTotal: tasks.length, xp: progress.xp };
}
function storyUnlocked(story) {
  if (!story) return false;
  if (devMode || state.juryMode) return true;
  if (story.kind === 'practice') {
    const list = practiceStories();
    const index = list.findIndex((item) => item.id === story.id);
    return index <= 0 || activeProgress().completedStories.includes(list[index - 1]?.id);
  }
  const list = diagnosticStories();
  const index = list.findIndex((item) => item.id === story.id);
  if (index === 0) return true;
  return practiceComplete() && (index <= 1 || activeProgress().completedStories.includes(list[index - 1]?.id));
}
function render() {
  applyTheme();
  applyFontSize();
  applyLanguage();
  if (!state.story && !['onboarding', 'results', 'error', 'about', 'project',  'mentor-about', 'jury-guide'].includes(state.view))  state.view = 'map';
  app.innerHTML = state.view === 'onboarding' ? onboarding() : state.view === 'map' ? map() : state.view === 'proof' ? proofGame() : state.view === 'story' ? storyIntro() : state.view === 'task' ? taskScreen() : state.view === 'reveal' ? reveal() : state.view === 'diagnostic-complete' ? diagnosticComplete() : state.view === 'about' ? aboutScreen() : state.view === 'project' ? projectScreen() : state.view === 'mentor-about' ? aboutMentorScreen({ header, esc, t }) : state.view === 'teacher-guide' ? teacherGuideScreen() : state.view === 'jury-guide' ? juryGuideScreen({ t, esc, header, step: state.juryGuideStep }) : state.view === 'error' ? errorScreen() : results();
  const skipLink = document.querySelector('.skip-link');
  if (skipLink) skipLink.textContent = t('skipToGame');
  bind();
  document.querySelectorAll('.story-image img, .hero-image img, .reveal-image img').forEach((image) => image.addEventListener('error', () => { image.hidden = true; image.parentElement.classList.add('missing'); image.parentElement.querySelector('.story-placeholder')?.removeAttribute('hidden'); }));
  if (!state.juryMode && (state.view === 'story' || state.view === 'task')) saveDraft({ view: state.view, storyId: state.story?.id, taskIndex: state.taskIndex, selectedOptions: state.selectedOptions, selectedEvidence: state.selectedEvidence, feedback: state.feedback, reflectionChoice: state.reflectionChoice, hint: state.hint, mentorState: state.mentorState, mentorSource: state.mentorSource });
}
function armAppHistory() {
  if (historyArmed) return;
  history.replaceState({ saulat: true, view: state.view }, '', location.href);
  history.pushState({ saulat: true, guard: true }, '', location.href);
  historyArmed = true;
}

function isSourceLikeTitle(title) {
  return /(?:https?:\/\/|www\.|(?:^|\s)[\w-]+\.(?:kz|com|org|net|edu)\b)/iu.test(String(title || '').trim()) || /^(?:портал|сайт|ресурс|website)(?=\s|«|$)/iu.test(String(title || '').trim());
}
export function groupEvidenceByDocument(documents = [], lang = 'ru') {
  const fallback = lang === 'kk' ? 'Құжат' : 'Документ';
  return (Array.isArray(documents) ? documents : []).map((document, index) => {
    const title = document?.title?.[lang] || document?.title?.ru || document?.title?.kk || '';
    return { document, index, label: title && !isSourceLikeTitle(title) ? title : `${fallback} ${index + 1}`, segments: Array.isArray(document?.segments) ? document.segments : [] };
  });
}
export function storyResultSummary(story, progress = {}) {
  const tasks = Array.isArray(story?.tasks) ? story.tasks : [];
  const entries = progress?.tasks || {};
  const firstTry = tasks.map((task) => entries[`${story.id}:${task.id}`]?.firstTry || null);
  const repeatSkills = [...new Set(tasks.filter((task, index) => firstTry[index]?.complete !== true).map((task) => task.skill).filter(Boolean))];
  return { found: firstTry.filter((entry) => entry?.complete === true).length, total: tasks.length, repeatSkills };
}
export function storyResultText(story, progress = {}, lang = 'ru') {
  const summary = storyResultSummary(story, progress);
  return lang === 'kk' ? `Сен бірінші әрекетте ${summary.total} тапсырманың ${summary.found}-ін таптың` : `Ты нашёл ${summary.found} из ${summary.total} с первой попытки`;
}

function onboarding() {
  return `<div class="app-shell">${header()}<main class="page onboarding" id="main"><div class="onboarding-copy"><div class="eyebrow">${esc(t('eyebrow'))}</div><h1>SAUAT</h1><p class="display-title">${esc(t('slogan'))}</p><p class="lead">${esc(t('intro'))}</p><div class="reconstruction-label">${esc(t('reconstruction'))} · SAUAT</div><section class="language-card"><h2>${esc(t('chooseLang'))}</h2><div class="lang-options"><button class="lang-choice ${state.lang === 'ru' ? 'selected' : ''}" data-lang="ru" type="button"><span>РУ</span>Русский</button><button class="lang-choice ${state.lang === 'kk' ? 'selected' : ''}" data-lang="kk" type="button"><span>ҚАЗ</span>Қазақша</button></div><p>${esc(t('languageNote'))}</p></section><button class="primary-button wide" data-action="onboard" type="button">${esc(t('start'))} <span aria-hidden="true">→</span></button></div></main></div>`;
}

function practiceNode(story, index, list) {
  const unlocked = storyUnlocked(story); const totals = taskTotals(story);
  const done = activeProgress().completedStories.includes(story.id);
  const action = unlocked ? `<button class="secondary-button" data-action="open-story" data-story="${esc(story.id)}" type="button">${esc(done ? t('continue') : t('start'))} <span aria-hidden="true">→</span></button>` : `<button class="secondary-button" type="button" disabled>${esc(t('locked'))}</button>`;
  return `<article class="story-card ${unlocked ? 'active' : 'locked'}" data-story-id="${esc(story.id)}"><div class="story-card-top"><span class="story-number">${String(index + 1).padStart(2, '0')}</span><span class="story-card-status">${esc(done ? t('completed') : t('notStarted'))}</span></div><h3>${esc(text(story.title))}</h3><p class="story-question">${esc(text(story.hook))}</p><div class="story-card-meta"><span>${esc(taskCountLabel(totals.total))}</span></div>${action}</article>`;
}
function diagnosticCard(story, index, list) {
  const unlocked = storyUnlocked(story); const label = index === 0 ? t('diagnosticEntry') : index === list.length - 1 ? t('diagnosticExit') : `${t('diagnostic')} ${index + 1}`; const totals = taskTotals(story);
  const action = unlocked ? `<button class="secondary-button" data-action="open-story" data-story="${esc(story.id)}" type="button">${esc(t('openDiagnostic'))} <span aria-hidden="true">→</span></button>` : `<button class="secondary-button" type="button" disabled>${esc(t('locked'))}</button>`;
  return `<article class="story-card diagnostic-story ${unlocked ? 'active' : 'locked'}"><div class="story-card-top"><span class="story-number">${String(index + 1).padStart(2, '0')}</span><span class="story-card-status">${esc(label)} · ${esc(storyProgressLabel(story))}</span></div><h3>${esc(text(story.title))}</h3><p class="story-question">${esc(text(story.hook))}</p><div class="story-card-meta"><span>${esc(taskCountLabel(totals.total))}</span></div>${action}</article>`;
}
function storyProgressLabel(story) { return activeProgress().completedStories.includes(story.id) ? t('completed') : t('notStarted'); }
function proofGame() {
  const copy = PROOF_COPY[state.lang] || PROOF_COPY.ru;
  const story = proofStory(state.stories);
  if (!story) return `<div class="app-shell">${header({ back: true })}<main class="page proof-page" id="main"><h1>${esc(copy.title)}</h1><p>${esc(copy.unavailable)}</p><button class="secondary-button" data-action="map" type="button">${esc(copy.back)}</button></main></div>`;
  const segments = new Map(story.documents.flatMap((document) => document.segments.map((segment) => [segment.id, segment])));
  const round = state.proofMatched.length;
  const current = PROOF_CHAINS[round];
  const done = !current;
  const card = (kind, id, value, index) => `<button class="proof-option ${state.proofSelection[kind] === id ? 'selected' : ''}" data-proof-kind="${kind}" data-proof-id="${esc(id)}" aria-pressed="${state.proofSelection[kind] === id}" type="button"><span class="proof-option-number">${String(index + 1).padStart(2, '0')}</span><span>${esc(value)}</span><span class="proof-option-check" aria-hidden="true">${state.proofSelection[kind] === id ? '✓' : '↗'}</span></button>`;
  const quoteCards = ['inscription', 'gold', 'identity'].map((id) => PROOF_CHAINS.find((chain) => chain.id === id)).map((chain, index) => card('quote', chain.segmentId, text(segments.get(chain.segmentId)?.text), index)).join('');
  const conclusionCards = ['identity', 'inscription', 'gold'].map((id) => PROOF_CHAINS.find((chain) => chain.id === id)).map((chain, index) => card('conclusion', chain.id, text(chain.conclusion), index)).join('');
  const ready = Boolean(state.proofSelection.quote && state.proofSelection.conclusion);
  const feedback = state.proofFeedback ? `<p class="proof-feedback ${state.proofFeedback === 'correct' ? 'correct' : 'retry'}" role="status" aria-live="polite">${esc(copy[state.proofFeedback])}</p>` : '';
  const steps = [copy.claim, copy.quote, copy.conclusion].map((label, index) => {
    const status = index === 0 ? 'done' : index === 1 ? (state.proofSelection.quote ? 'done' : 'current') : state.proofSelection.quote ? (state.proofSelection.conclusion ? 'done' : 'current') : '';
    return `<span class="proof-step ${status}"><b>${index + 1}</b>${esc(label)}</span>`;
  }).join('');
  return `<div class="app-shell">${header({ back: true })}<main class="page proof-page" id="main"><button class="back-link" data-action="map" type="button">← ${esc(copy.back)}</button><div class="proof-intro"><div><p class="eyebrow">${esc(copy.eyebrow)}</p><h1>${esc(copy.title)}</h1><p class="lead">${esc(copy.intro)}</p></div><div class="proof-count"><strong>${round}/${PROOF_CHAINS.length}</strong><span>${esc(copy.progress)}</span></div></div>${done ? `<section class="proof-finish" role="status"><span class="proof-finish-mark" aria-hidden="true">✓</span><h2>${esc(copy.done)}</h2><p>${esc(copy.doneText)}</p><div class="proof-actions"><button class="primary-button" data-action="map" type="button">${esc(copy.back)}</button><button class="secondary-button" data-action="proof-replay" type="button">${esc(copy.replay)}</button></div></section>` : `<div class="proof-round"><span>${esc(copy.caseLabel)} ${String(round + 1).padStart(2, '0')} / ${String(PROOF_CHAINS.length).padStart(2, '0')}</span><div class="proof-round-track">${PROOF_CHAINS.map((_, index) => `<i class="${index <= round ? 'active' : ''}"></i>`).join('')}</div></div><div class="proof-steps" aria-label="${esc(copy.intro)}">${steps}</div><div class="proof-workspace"><section class="proof-claim"><span class="proof-section-number">01 / ${esc(copy.claim)}</span><p class="proof-source">${esc(copy.sourceLabel)}: ${esc(text(story.title))}</p><h2>${esc(copy.claimPrompt)}</h2><blockquote>${esc(text(current.claim))}</blockquote></section><div class="proof-choices"><section class="proof-choice-section"><div class="proof-choice-heading"><span class="proof-section-number">02 / ${esc(copy.quote)}</span><h2>${esc(copy.quotePrompt)}</h2></div><div class="proof-options">${quoteCards}</div></section><section class="proof-choice-section ${state.proofSelection.quote ? '' : 'waiting'}"><div class="proof-choice-heading"><span class="proof-section-number">03 / ${esc(copy.conclusion)}</span><h2>${esc(state.proofSelection.quote ? copy.conclusionPrompt : copy.nextPrompt)}</h2></div>${state.proofSelection.quote ? `<div class="proof-options">${conclusionCards}</div>` : ''}</section></div></div><div class="proof-check">${feedback}<button class="primary-button" data-action="proof-check" type="button" ${ready ? '' : 'disabled'}>${esc(copy.check)} <span aria-hidden="true">→</span></button></div>`}</main></div>`;
}
function map() {
  const practices = practiceStories(); const diagnostics = diagnosticStories(); const focus = heroStory(); const totals = journeyTotals();
  const juryControl = state.juryMode ? `<button class="text-button jury-link" data-action="jury-guide" type="button">${esc(t('juryGuideLink'))}</button><button class="text-button jury-link" data-action="exit-jury" type="button">${esc(t('exitJury'))}</button>` : `<a class="text-button jury-link" href="?jury=1">${esc(t('juryMode'))}</a>`;
  const proofCopy = PROOF_COPY[state.lang] || PROOF_COPY.ru;
  const proofCard = proofStory(state.stories) ? `<section class="proof-promo"><div><p class="eyebrow">${esc(activeProgress().proofChainsCompleted ? proofCopy.completed : proofCopy.available)}</p><h2>${esc(proofCopy.title)}</h2><p>${esc(proofCopy.intro)}</p></div><button class="primary-button" data-action="proof-open" type="button">${esc(proofCopy.start)} <span aria-hidden="true">→</span></button></section>` : '';
  return `<div class="app-shell">${header()}<main class="page map-page" id="main"><section class="landing-hero"><div class="hero-copy"><p class="hero-kicker">SAUAT</p><h1>${esc(t('heroTitle'))}</h1><p class="hero-intro">${esc(t('heroIntro'))}</p>${focus && storyUnlocked(focus) ? `<button class="primary-button" data-action="open-story" data-story="${esc(focus.id)}" type="button">${esc(t('heroStart'))} <span aria-hidden="true">→</span></button>` : ''}</div></section>${reviewBanner(focus)}${proofCard}${practices.length ? `<section class="story-section"><div class="section-heading"><div><p class="section-kicker">${esc(t('browseStories'))}</p><h2>${esc(t('journeyLabel'))}</h2></div><span class="story-count">${practices.length}</span></div><div class="story-grid" data-story-count="${practices.length}">${practices.map((story, index) => practiceNode(story, index, practices)).join('')}</div></section>` : ''}<div class="map-progress-strip" aria-label="${esc(t('progress'))}"><span><strong>${totals.storiesDone}/${totals.storiesTotal}</strong> ${esc(t('progressStories'))}</span><span><strong>${totals.tasksDone}/${totals.tasksTotal}</strong> ${esc(t('progressTasks'))}</span><span class="map-reward"><strong>${totals.xp} XP</strong> ${esc(t('rewardTease'))}</span></div>${diagnostics.length ? `<section class="diagnostic-section"><div class="section-heading"><div><p class="section-kicker">${esc(t('assessment'))}</p><h2>${esc(t('diagnostic'))}</h2></div><span class="story-count">${diagnostics.length}</span></div><div class="story-grid diagnostic-grid">${diagnostics.map((story, index) => diagnosticCard(story, index, diagnostics)).join('')}</div></section>` : ''}<section class="teacher-actions"><button class="primary-button teacher-cabinet-button" data-action="results" data-testid="teacher-cabinet" type="button">${icon('teacher')}<span>${esc(t('teacherCabinet'))}</span></button><button class="secondary-button" data-action="export" data-testid="export-results" type="button">${esc(t('exportResults'))}</button><button class="secondary-button" data-action="teacher-guide" type="button">${esc(t('teacherGuideLink'))}</button><button class="secondary-button" data-action="mentor-about" type="button">${esc(t('mentorAboutLink'))}</button><p class="teacher-hint">${esc(t('teacherFlow'))}</p></section><div class="map-footer-actions">${juryControl}<button class="text-button info-link" data-action="about" type="button">${esc(t('aboutLink'))}</button><button class="text-button info-link" data-action="project" type="button">${esc(t('projectLink'))}</button><button class="text-button info-link" data-action="mentor-about" type="button">${esc(t('mentorAboutLink'))}</button><button class="text-button reset-button" data-action="reset" type="button">${esc(t('reset'))}</button></div></main></div>`;
}

function aboutScreen() {
  return `<div class="app-shell">${header({ back: true })}<main class="page info-page" id="main"><div class="eyebrow">${esc(t('aboutEyebrow'))}</div><h1>${esc(t('aboutTitle'))}</h1><p class="lead">${esc(t('aboutIntro'))}</p><div class="info-grid"><section class="info-card"><h2>${esc(t('aboutProblemTitle'))}</h2><p>${esc(t('aboutProblem'))}</p></section><section class="info-card"><h2>${esc(t('aboutHowTitle'))}</h2><p class="flow-line">${esc(t('aboutHowFlow'))}</p><p>${esc(t('aboutHowText'))}</p></section><section class="info-card"><h2>${esc(t('aboutLimitsTitle'))}</h2><p>${esc(t('aboutLimits'))}</p></section></div><button class="primary-button wide" data-action="map" type="button">${esc(t('openMap'))}</button></main></div>`;
}
function projectScreen() {
  const attribution = state.lang === 'ru' ? 'Иллюстрация главного экрана создана с помощью OpenAI ImageGen (автор материалов — друг/команда), визуальная полировка по методике unslop (CC BY 4.0, Дамир Соколовский).' : 'Басты экран иллюстрациясы OpenAI ImageGen көмегімен жасалды (материал авторы — досы/команда), визуалды өңдеу unslop әдістемесімен орындалды (CC BY 4.0, Дамир Соколовский).';
  return `<div class="app-shell">${header({ back: true })}<main class="page info-page" id="main"><div class="eyebrow">${esc(t('projectEyebrow'))}</div><h1>${esc(t('projectTitle'))}</h1><p class="lead">${esc(t('projectIntro'))}</p><section class="info-card ai-disclosure-card"><h2>${esc(t('projectToolsTitle'))}</h2><p class="ai-disclosure">${esc(t('aiDisclosure'))}</p><p>${esc(t('projectTools'))}</p></section><section class="info-card"><h2>${esc(t('projectTrustTitle'))}</h2><p>${esc(t('projectTrust'))}</p></section><p class="project-attribution">${esc(attribution)}</p><button class="primary-button wide" data-action="map" type="button">${esc(t('openMap'))}</button></main></div>`;
}
function errorScreen() {
  return `<main class="page error-page" id="main" aria-live="assertive"><div class="eyebrow">SAUAT</div><h1>${esc(t('contentErrorTitle'))}</h1><p class="lead">${esc(state.errorMessage || t('contentErrorText'))}</p><p class="error-detail">${esc(navigator.onLine ? t('contentErrorHint') : t('offlineErrorHint'))}</p><button class="primary-button" data-action="retry" type="button">${esc(t('retry'))}</button></main>`;
}
function teacherGuideScreen() {
  const steps = [
    [t('teacherStep1Title'), t('teacherStep1Text')],
    [t('teacherStep2Title'), t('teacherStep2Text')],
    [t('teacherStep3Title'), t('teacherStep3Text')]
  ];
  return `<div class="app-shell">${header({ back: true })}<main class="page info-page teacher-guide-page" id="main"><div class="eyebrow">${esc(t('teacherGuideEyebrow'))}</div><h1>${esc(t('teacherGuideTitle'))}</h1><p class="lead">${esc(t('teacherGuideIntro'))}</p><ol class="guide-steps">${steps.map(([title, body], index) => `<li class="guide-step"><span class="guide-step-number">${index + 1}</span><div><h2>${esc(title)}</h2><p>${esc(body)}</p></div></li>`).join('')}</ol><button class="primary-button wide" data-action="map" type="button">${esc(t('openMap'))}</button></main></div>`;
}

function storyIntro() {
  const diagnostic = state.story.kind === 'diagnostic';
  return `<div class="app-shell">${header({ back: true })}<main class="page story-page" id="main"><div class="story-hero"><div><span class="tag teal">${esc(diagnostic ? t('diagnostic') : t('hook'))}</span>${storyBadge(state.story)}<h1>${esc(text(state.story.title))}</h1><p class="story-hook">${esc(text(state.story.hook))}</p></div></div>${reviewBanner(state.story)}<section class="document-section"><div class="section-heading"><div><div class="eyebrow">${esc(t('documents'))}</div><h2>${esc(t('read'))}</h2></div><span class="progress-chip">${state.story.documents.length} ${esc(t('document'))}</span></div><div class="documents">${state.story.documents.map((doc) => `<article class="document-card"><div class="document-top"><span class="doc-id">${esc(doc.id.toUpperCase())}</span>${storyBadge(state.story)}</div><h3>${esc(text(doc.title))}</h3><div class="segments">${doc.segments.map((segment) => `<div class="segment"><span class="segment-id">${esc(segment.id)}</span><p>${esc(text(segment.text))}</p></div>`).join('')}</div></article>`).join('')}</div></section><button class="primary-button wide" data-action="start-tasks" type="button">${esc(diagnostic ? t('beginDiagnostic') : t('beginTasks'))} <span aria-hidden="true">→</span></button></main></div>`;
}
function evidenceGroups(story, selected) {
  const groups = groupEvidenceByDocument(story.documents, state.lang);
  return groups.map(({ label, segments }) => {
    const count = segments.filter((segment) => selected.includes(segment.id)).length;
    const visibleSegments = segments.length > 6 ? [...segments.slice(0, 5), ...segments.slice(5).filter((segment) => selected.includes(segment.id))] : segments;
    const rows = visibleSegments.map((segment) => {
      const isSelected = selected.includes(segment.id);
      const number = String(segment.id).replace(/^e/i, '');
      return `<button class="evidence-choice ${isSelected ? 'selected' : ''}" data-evidence="${esc(segment.id)}" type="button" aria-pressed="${isSelected}"><span class="segment-id" aria-hidden="true">${esc(number)}</span><span class="evidence-text">${esc(text(segment.text))}</span><span class="evidence-state" aria-hidden="true">${isSelected ? '✓' : ''}</span></button>`;
    }).join('');
    const hiddenRows = segments.length > 6 ? segments.slice(5).filter((segment) => !selected.includes(segment.id)).map((segment) => {
      const isSelected = selected.includes(segment.id);
      const number = String(segment.id).replace(/^e/i, '');
      return `<button class="evidence-choice ${isSelected ? 'selected' : ''}" data-evidence="${esc(segment.id)}" data-evidence-extra hidden type="button" aria-pressed="${isSelected}"><span class="segment-id" aria-hidden="true">${esc(number)}</span><span class="evidence-text">${esc(text(segment.text))}</span><span class="evidence-state" aria-hidden="true">${isSelected ? '✓' : ''}</span></button>`;
    }).join('') : '';
    const more = segments.length > 6 ? `<button class="evidence-more" data-evidence-more type="button" aria-expanded="false" data-total="${segments.length}">${esc(t('taskShowAllEvidence'))} (${segments.length})</button>` : '';
    const heading = groups.length > 1 ? `<div class="evidence-group-heading"><span>${esc(label)}</span><span class="evidence-group-count">${esc(t('taskSelectedCount'))}: ${count}</span></div>` : '';
    return `<section class="evidence-group">${heading}<div class="evidence-grid">${rows}${hiddenRows}${more}</div></section>`;
  }).join('');
}
function errorTypeLabel(type) { return f(type === 'fact_not_found' ? 'errorTypeFactNotFound' : type === 'similar_not_proving' ? 'errorTypeSimilarNotProving' : 'errorTypeConclusionBeyondData'); }
function reflectionTypeLabel(type) { return t({ evidence: 'reflectionEvidence', connection: 'reflectionConnection', meaning: 'reflectionMeaning' }[type] || 'noData'); }
function evidenceTrail(task) {
  const selected = new Set(state.selectedEvidence);
  const needed = new Set(task.acceptedEvidenceSets?.[0] || []);
  const segmentClass = (id) => selected.has(id) && needed.has(id) ? 'is-correct' : selected.has(id) ? 'is-extra' : 'is-missed';
  const segmentLabel = (id) => selected.has(id) && needed.has(id) ? t('taskEvidenceFits') : selected.has(id) ? t('taskEvidenceExtra') : t('taskEvidenceMissed');
  const segments = state.story.documents.flatMap((doc) => doc.segments.filter((segment) => selected.has(segment.id) || needed.has(segment.id)).map((segment) => `<article class="evidence-trace ${segmentClass(segment.id)}"><div><strong>${esc(segment.id)}</strong><span>${esc(segmentLabel(segment.id))}</span></div><p>${esc(text(segment.text))}</p></article>`)).join('');
  if (!segments) return '';
  return `<section class="evidence-trail" aria-label="${esc(t('taskRelevantEvidence'))}"><div class="eyebrow">${esc(t('taskRelevantEvidence'))}</div><div class="evidence-trace-list">${segments}</div></section>`;
}
function mentorBadge() { const label = state.mentorState === 'offline' ? t('mentorOffline') : t('mentorRules'); return `<span class="mentor-state ${state.mentorState}"><span class="status-dot"></span>${esc(label)}</span>`; }
function reflectionPrompt() {
  const choices = [
    ['evidence', 'reflectionEvidence'],
    ['connection', 'reflectionConnection'],
    ['meaning', 'reflectionMeaning']
  ];
  return `<section class="reflection-prompt" aria-labelledby="reflection-question"><div class="eyebrow">${esc(t('reflectionEyebrow'))}</div><h2 id="reflection-question">${esc(t('reflectionQuestion'))}</h2><p>${esc(t('reflectionIntro'))}</p><div class="reflection-options">${choices.map(([id, key]) => `<button class="secondary-button reflection-option" data-reflection="${id}" type="button">${esc(t(key))}</button>`).join('')}</div></section>`;
}
function taskScreen() {
  const task = state.story.tasks[state.taskIndex]; const diagnostic = state.story.kind === 'diagnostic'; const progress = taskProgress(activeProgress(), state.story.id, task.id);
  const feedback = state.feedback ? `<div class="feedback ${state.feedback.complete ? 'success' : state.feedback.answerCorrect ? 'partial' : 'error'}" role="status"><strong>${esc(state.feedback.complete ? t('taskFeedbackCorrect') : state.feedback.answerCorrect ? t('taskFeedbackPartial') : t('taskFeedbackWrong'))}</strong><p class="feedback-next">${esc(state.feedback.complete ? t('taskNextCorrect') : state.feedback.answerCorrect ? t('taskNextPartial') : t('taskNextWrong'))}</p></div>` : '';
  const details = state.feedback ? `<details class="feedback-details"><summary>${esc(t('taskDetails'))}</summary><p>${esc(state.feedback.complete ? t('taskDetailCorrect') : state.feedback.answerCorrect ? t('taskDetailEvidence') : t('taskDetailAnswer'))}</p>${diagnostic && task.explanation ? `<p>${esc(text(task.explanation))}</p>` : ''}${task.requireEvidence ? evidenceTrail(task) : ''}</details>` : '';
  const hint = !diagnostic && state.hint ? `<div class="hint-box" role="region" aria-live="polite" aria-atomic="true" aria-labelledby="hint-title">${mentorBadge()}<span class="hint-level" id="hint-title">${esc(t('hintLevel'))} ${state.hint.level}</span><p>${esc(text(state.hint.text))}</p><small>${esc(state.mentorState === 'offline' ? t('mentorOffline') : t('mentorRules'))}</small></div>` : '';
  const action = state.feedback ? `<button class="primary-button wide" data-action="advance" type="button">${esc(state.taskIndex === state.story.tasks.length - 1 ? (diagnostic ? t('finishDiagnostic') : t('reveal')) : t('nextTask'))} <span aria-hidden="true">→</span></button>` : `<button class="primary-button wide" data-action="submit" type="button">${esc(t('check'))}</button>`;
  const needsReflection = !diagnostic && state.feedback && !state.feedback.complete && !state.reflectionChoice;
  const hintButton = !diagnostic && !state.feedback?.complete && state.feedback && state.reflectionChoice && progress.hintsUsed < 3 ? `<button class="secondary-button wide" data-action="hint" type="button">${esc(t('hintNext'))} · ${progress.hintsUsed + 1}</button>` : '';
  const submitBar = task.requireEvidence && !state.feedback ? `<div class="task-submit-bar"><span data-selected-count>${esc(t('taskSelectedCount'))}: ${state.selectedEvidence.length}</span>${action}</div>` : action;
  return `<div class="app-shell">${header({ back: true })}<main class="page task-page" id="main"><div class="task-progress"><button class="back-link" data-action="story" type="button">← ${esc(t('documents'))}</button><span>${state.taskIndex + 1}/${state.story.tasks.length}</span></div><div class="progress-bar" role="progressbar" aria-label="${esc(t('task'))}" aria-valuemin="1" aria-valuemax="${state.story.tasks.length}" aria-valuenow="${state.taskIndex + 1}"><i aria-hidden="true" style="width:${((state.taskIndex + 1) / state.story.tasks.length) * 100}%"></i></div>${reviewBanner(state.story)}<section class="task-card" aria-labelledby="task-question"><div class="task-heading"><span class="task-type-label">${esc(taskLabel(task, dictionary(state.lang)))}</span>${storyBadge(state.story)}${diagnostic ? `<span class="tag sand">${esc(t('diagnosticNoHints'))}</span>` : ''}</div><h1 id="task-question">${esc(text(task.question))}</h1>${task.claim ? `<blockquote class="claim">«${esc(text(task.claim.text))}»</blockquote>` : ''}<fieldset class="answer-fieldset"><legend>${esc(t('answer'))}</legend><div class="option-grid">${task.options.map((option) => `<button class="choice ${state.selectedOptions.includes(option.id) ? 'selected' : ''}" data-option="${esc(option.id)}" type="button" aria-pressed="${state.selectedOptions.includes(option.id)}"><span class="choice-marker">${esc(option.id.toUpperCase())}</span><span>${esc(text(option.text))}</span></button>`).join('')}</div></fieldset>${task.requireEvidence ? `<fieldset class="evidence-fieldset" aria-describedby="evidence-help"><legend>${esc(t('evidence'))}</legend><p class="helper" id="evidence-help">${esc(t('chooseEvidence'))}</p>${evidenceGroups(state.story, state.selectedEvidence)}</fieldset>` : ''}${feedback}${details}${needsReflection ? reflectionPrompt() : ''}${hint}<div class="task-actions">${submitBar}${hintButton}</div></section></main></div>`;
}

function reveal() {
  const totals = taskTotals(state.story); const summary = storyResultSummary(state.story, state.juryMode && state.juryProgress ? state.juryProgress : state.progress); const repeat = summary.repeatSkills.map((skill) => t({ find: 'taskRepeatFind', infer: 'taskRepeatInfer', evidence: 'taskRepeatEvidence' }[skill] || 'taskRepeatOther')).join(', ');
  return `<div class="app-shell">${header({ back: true })}<main class="page reveal-page" id="main"><div class="reveal-art">${storyImage(state.story, 'reveal-image')}<div class="reveal-glow"></div><div class="artifact">S</div><div class="confetti confetti-one"></div><div class="confetti confetti-two"></div><div class="confetti confetti-three"></div></div>${reviewBanner(state.story)}<div class="eyebrow">${esc(t('reward'))}</div><h1>${esc(text(state.story.reward.title))}</h1><p class="lead">${esc(text(state.story.reward.text))}</p><section class="reveal-result" aria-label="${esc(t('storySummary'))}"><p class="reveal-result-line">${esc(storyResultText(state.story, state.juryMode && state.juryProgress ? state.juryProgress : state.progress, state.lang))}</p>${repeat ? `<p class="reveal-repeat"><strong>${esc(t('taskRepeatTitle'))}:</strong> ${esc(repeat)}</p>` : ''}</section><div class="reward-stats"><span><strong>+${totals.xp}</strong> XP</span><span><strong>${totals.solved}/${totals.total}</strong> ${esc(t('missions'))}</span></div><button class="primary-button wide" data-action="map" type="button">${esc(t('nextStep'))} <span aria-hidden="true">→</span></button></main></div>`;
}
function diagnosticComplete() {
  const totals = taskTotals(state.story); const firstAttempts = activeProgress().history.filter((entry) => entry.storyId === state.story.id && entry.firstTry); const correct = firstAttempts.filter((entry) => entry.complete).length;
  return `<div class="app-shell">${header({ back: true })}<main class="page diagnostic-complete" id="main"><div class="completion-mark">✓</div><div class="eyebrow">${esc(t('diagnostic'))}</div><h1>${esc(t('diagnosticFinished'))}</h1><p class="lead">${esc(text(state.story.title))}</p><div class="reward-stats"><span><strong>${correct}/${totals.total}</strong> ${esc(t('correctAnswers'))}</span><span>${esc(t('firstAttemptOnly'))}</span></div><p class="diagnostic-note">${esc(t('diagnosticScoreNote'))}</p><button class="primary-button wide" data-action="map" type="button">${esc(t('openMap'))} <span aria-hidden="true">→</span></button></main></div>`;
}

function eventErrorType(event) {
  if (event.errorType) return event.errorType;
  if (event.answerCorrect && event.evidenceCorrect) return null;
  if (!event.answerCorrect && event.skill === 'find') return 'fact_not_found';
  if (!event.evidenceCorrect) return 'similar_not_proving';
  return 'conclusion_beyond_data';
}
function reflectionType(event) {
  return String(event.eventId || '').match(/^reflect-(evidence|connection|meaning)(?:-|$)/)?.[1] || null;
}
export function summarizeEvents(events) {
  const classEvents = events.filter((event) => event.mode !== 'jury');
  const first = classEvents.filter((event) => event.firstTry);
  const skills = Object.fromEntries(['find', 'infer', 'evidence'].map((skill) => { const rows = first.filter((event) => event.skill === skill); const num = rows.filter((event) => event.answerCorrect && (skill === 'find' || event.evidenceCorrect)).length; return [skill, { num, den: rows.length }]; }));
  const diagnostic = first.filter((event) => event.mode === 'diagnostic');
  const counts = new Map();
  for (const event of first) { const type = eventErrorType(event); if (type) counts.set(type, (counts.get(type) || 0) + 1); }
  const errorTypes = [...counts.entries()].sort((left, right) => right[1] - left[1]).map(([type, count]) => ({ type, count }));
  const reflectionEvents = classEvents.map((event) => ({ event, type: reflectionType(event) })).filter(({ type }) => type);
  const reflectionCounts = new Map();
  for (const { type } of reflectionEvents) reflectionCounts.set(type, (reflectionCounts.get(type) || 0) + 1);
  const reflectionTypes = [...reflectionCounts.entries()].sort((left, right) => right[1] - left[1]).map(([type, count]) => ({ type, count }));
  return {
    totalEvents: classEvents.length,
    skills,
    errorTypes,
    mainMetric: { num: diagnostic.filter((event) => event.answerCorrect && event.evidenceCorrect && event.hintsUsed === 0).length, den: diagnostic.length },
    reflection: {
      total: reflectionEvents.length,
      types: reflectionTypes
    }
  };
}
function ratio(metric) { return metric.den ? `${metric.num}/${metric.den}` : t('noData'); }
function percent(metric) { return metric.den ? `${Math.round((metric.num / metric.den) * 100)}%` : t('noData'); }
function results() {
  const summary = summarizeEvents(state.teacherEvents);
  const empty = state.teacherEvents.length === 0 ? `<p class="empty-state" role="status">${esc(t('emptyCabinet'))}</p>` : '';
  const errorCards = summary.errorTypes.length ? summary.errorTypes.map(({ type, count }) => `<article class="error-pattern"><span>${esc(f('frequentError'))}</span><strong>${esc(errorTypeLabel(type))}</strong><b>${count}</b></article>`).join('') : `<p class="error-patterns-empty">${esc(f('errorPatternsEmpty'))}</p>`;
  const repeat = summary.errorTypes[0] ? f(summary.errorTypes[0].type === 'fact_not_found' ? 'repeatFact' : summary.errorTypes[0].type === 'similar_not_proving' ? 'repeatEvidence' : 'repeatInference') : f('errorPatternsEmpty');
  const reflectionCards = summary.reflection.types.length ? summary.reflection.types.map(({ type, count }) => `<article><span>${esc(reflectionTypeLabel(type))}</span><strong>${count}/${summary.reflection.total}</strong><small>${esc(percent({ num: count, den: summary.reflection.total }))}</small></article>`).join('') : `<p class="error-patterns-empty">${esc(t('noData'))}</p>`;
  return `<div class="app-shell">${header({ back: true })}<main class="page results-page" id="main"><div class="eyebrow">${esc(t('teacherCabinet'))}</div><h1>${esc(t('results'))}</h1><p class="lead">${esc(t('resultsIntro'))}</p><section class="results-tools"><button class="primary-button" data-action="export" data-testid="export-results" type="button">${esc(t('exportResults'))}</button><button class="secondary-button" data-action="teacher-guide" type="button">${esc(t('teacherGuideLink'))}</button><label class="file-picker" data-testid="import-results"><span>${esc(t('importResults'))}</span><input data-import-files type="file" accept="application/json,.json" multiple></label><p class="import-message" role="status" aria-live="polite">${esc(state.importMessage)}</p></section>${empty}<section class="metric-card"><div class="eyebrow">${esc(t('mainMetric'))}</div><strong>${esc(ratio(summary.mainMetric))}</strong><p>${esc(t('mainMetricHint'))}</p></section><section class="skills-card"><div class="section-heading"><h2>${esc(t('skills'))}</h2><span>${summary.totalEvents} ${esc(t('events'))}</span></div><div class="skill-grid">${[['find', t('find')], ['infer', t('infer')], ['evidence', t('evidence')]].map(([key, label]) => `<article><span>${esc(label)}</span><strong>${esc(ratio(summary.skills[key]))}</strong></article>`).join('')}</div></section><section class="skills-card reflection-summary"><div class="section-heading"><div><h2>${esc(t('reflectionSummaryTitle'))}</h2><p>${esc(t('reflectionSummaryIntro'))} ${summary.reflection.total} ${esc(t('events'))}.</p></div></div><div class="skill-grid">${reflectionCards}</div></section><section class="error-patterns"><div class="section-heading"><div><h2>${esc(f('errorPatternsTitle'))}</h2></div></div><div class="error-pattern-grid">${errorCards}</div><div class="lesson-repeat"><strong>${esc(f('repeatOnLesson'))}</strong><p>${esc(repeat)}</p></div></section></main></div>`;
}

function bind() {
  document.querySelectorAll('[data-lang]').forEach((button) => button.addEventListener('click', () => { state.lang = button.dataset.lang; saveLanguage(state.lang); render(); }));
  document.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => void action(button.dataset.action, button.dataset.story)));
  document.querySelectorAll('[data-font-size-toggle]').forEach((button) => button.addEventListener('click', () => { state.fontSize = state.fontSize === 'large' ? 'normal' : 'large'; saveFontSize(state.fontSize); render(); }));
  document.querySelectorAll('[data-option]').forEach((button) => button.addEventListener('click', () => { state.selectedOptions = [button.dataset.option]; render(); }));
  document.querySelectorAll('[data-evidence]').forEach((button) => button.addEventListener('click', () => { const id = button.dataset.evidence; const isSelected = state.selectedEvidence.includes(id); state.selectedEvidence = isSelected ? state.selectedEvidence.filter((value) => value !== id) : [...state.selectedEvidence, id]; button.classList.toggle('selected', !isSelected); button.setAttribute('aria-pressed', String(!isSelected)); const marker = button.querySelector('.evidence-state'); if (marker) marker.textContent = isSelected ? '' : '✓'; const group = button.closest('.evidence-group'); const groupCount = group?.querySelector('.evidence-group-count'); if (groupCount) groupCount.textContent = `${t('taskSelectedCount')}: ${group.querySelectorAll('[data-evidence].selected').length}`; const total = document.querySelector('[data-selected-count]'); if (total) total.textContent = `${t('taskSelectedCount')}: ${state.selectedEvidence.length}`; }));
  document.querySelectorAll('[data-evidence-more]').forEach((button) => button.addEventListener('click', () => { const expanded = button.getAttribute('aria-expanded') === 'true'; const group = button.closest('.evidence-group'); group?.querySelectorAll('[data-evidence-extra]').forEach((row) => { row.hidden = expanded && !state.selectedEvidence.includes(row.dataset.evidence); }); button.setAttribute('aria-expanded', String(!expanded)); button.textContent = expanded ? `${t('taskShowAllEvidence')} (${button.dataset.total})` : t('taskHideExtraEvidence'); }));
  document.querySelectorAll('[data-reflection]').forEach((button) => button.addEventListener('click', () => void selectReflection(button.dataset.reflection)));
  document.querySelectorAll('[data-proof-kind]').forEach((button) => button.addEventListener('click', () => {
    const { proofKind: kind, proofId: id } = button.dataset;
    state.proofSelection[kind] = state.proofSelection[kind] === id ? null : id;
    if (kind === 'quote') state.proofSelection.conclusion = null;
    state.proofFeedback = null;
    render();
    document.querySelector(`[data-proof-kind="${kind}"][data-proof-id="${id}"]`)?.focus();
  }));
  document.querySelector('[data-import-files]')?.addEventListener('change', (event) => void importFiles(event.target.files));
}
async function action(name, storyId) {
  if (name === 'toggle-lang') { state.lang = state.lang === 'ru' ? 'kk' : 'ru'; saveLanguage(state.lang); return render(); }
  if (name === 'toggle-theme') { state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveTheme(state.theme); return render(); }
  if (name === 'onboard') { state.view = 'map'; return render(); }
  if (name === 'map') { clearDraft(); state.view = 'map'; state.story = heroStory(); state.feedback = null; return render(); }
  if (name === 'results') { state.view = 'results'; state.teacherEvents = await loadTeacherEvents(); return render(); }
  if (name === 'about' || name === 'project' || name === 'mentor-about') { state.view = name; return render(); }
  if (name === 'teacher-guide') { state.view = 'teacher-guide'; return render(); }
  if (name === 'jury-guide') { state.juryGuideStep = 0; state.view = 'jury-guide'; return render(); }
  if (name === 'jury-guide-next') { state.juryGuideStep = (state.juryGuideStep + 1) % JURY_GUIDE_STEPS; return render(); }
  if (name === 'proof-open' || name === 'proof-replay') { state.proofSelection = { quote: null, conclusion: null }; state.proofMatched = []; state.proofFeedback = null; state.view = 'proof'; return render(); }
  if (name === 'proof-check') {
    if (!state.proofSelection.quote || !state.proofSelection.conclusion) return;
    const current = PROOF_CHAINS[state.proofMatched.length];
    if (!current) return;
    const result = checkProofChain({ claim: current.id, ...state.proofSelection });
    if (!result.complete) { state.proofFeedback = result.quoteCorrect ? 'conclusionWrong' : 'quoteWrong'; return render(); }
    state.proofMatched.push(current.id);
    state.proofSelection = { quote: null, conclusion: null };
    state.proofFeedback = state.proofMatched.length === PROOF_CHAINS.length ? null : 'correct';
    if (state.proofMatched.length === PROOF_CHAINS.length) { activeProgress().proofChainsCompleted = true; if (!state.juryMode) await saveProgress(state.progress); }
    return render();
  }
  if (name === 'retry') { state.errorMessage = ''; state.offlineState = 'checking'; state.view = 'map'; return init(); }
  if (name === 'exit-jury') { const next = new URL(location.href); next.searchParams.delete('jury'); history.replaceState(null, '', `${next.pathname}${next.search}${next.hash}`); state.juryMode = false; state.juryProgress = null; state.view = 'map'; state.story = heroStory(); return render(); }
  if (name === 'export') return downloadResults();
  if (name === 'open-story') { const story = state.stories.find((item) => item.id === storyId); if (!story || !storyUnlocked(story)) return; state.story = story; state.view = 'story'; void prepareOffline(state.manifest, state.manifest.stories.find((item) => item.id === story.id) || null); return render(); }
  if (name === 'story') { state.view = 'story'; state.feedback = null; return render(); }
  if (name === 'start-tasks') { if (!storyUnlocked(state.story)) return; state.taskIndex = state.story.tasks.findIndex((task) => !taskProgress(activeProgress(), state.story.id, task.id).solved); if (state.taskIndex < 0) { state.view = state.story.kind === 'diagnostic' ? 'diagnostic-complete' : 'reveal'; return render(); } state.selectedOptions = []; state.selectedEvidence = []; state.feedback = null; state.reflectionChoice = null; state.hint = null; state.mentorState = 'none'; state.mentorSource = 'none'; state.view = 'task'; return render(); }
  if (name === 'submit') return submitTask();
  if (name === 'hint') return showHint();
  if (name === 'advance') { if (state.taskIndex === state.story.tasks.length - 1) state.view = state.story.kind === 'diagnostic' ? 'diagnostic-complete' : 'reveal'; else { state.taskIndex += 1; state.selectedOptions = []; state.selectedEvidence = []; state.feedback = null; state.reflectionChoice = null; state.hint = null; state.mentorState = 'none'; state.mentorSource = 'none'; } return render(); }
  if (name === 'reset' && window.confirm(t('resetConfirm'))) { await resetProgress(); clearDraft(); state.progress = await loadProgress(); state.view = 'map'; state.feedback = null; return render(); }
}
async function submitTask() {
  const task = state.story.tasks[state.taskIndex]; if (state.story.kind === 'diagnostic' && state.feedback) return;
  const progress = activeProgress(); const result = evaluateTask(task, state.selectedOptions, state.selectedEvidence); const entry = await recordAttempt(progress, state.story, task, result, { persist: !state.juryMode, selectedOptions: state.selectedOptions, selectedEvidence: state.selectedEvidence }); state.feedback = { ...result, firstAttempt: entry.isFirstAttempt }; state.reflectionChoice = null; state.hint = null;
  const event = { eventId: globalThis.crypto?.randomUUID?.() || `event-${Date.now()}-${Math.random().toString(16).slice(2)}`, anonId: await getAnonId(), ts: new Date().toISOString(), contentVersion: state.manifest?.contentVersion || state.story.contentVersion, storyId: state.story.id, taskId: task.id, skill: task.skill, mode: state.juryMode ? 'jury' : state.story.kind, attempt: entry.attempts, answerCorrect: result.answerCorrect, evidenceCorrect: result.evidenceCorrect, errorType: result.errorType, hintsUsed: entry.hintsUsed, firstTry: entry.isFirstAttempt, lang: state.lang, mentorSource: state.story.kind === 'diagnostic' ? 'none' : state.mentorSource };
  await queueEvent(event); flushPendingEvents(); render();
}
async function selectReflection(choiceId) {
  const task = state.story?.tasks?.[state.taskIndex];
  if (!task || state.story.kind === 'diagnostic' || !state.feedback || state.feedback.complete || state.reflectionChoice || !['evidence', 'connection', 'meaning'].includes(choiceId)) return;
  state.reflectionChoice = choiceId;
  const progress = activeProgress();
  const entry = taskProgress(progress, state.story.id, task.id);
  const event = { eventId: `reflect-${choiceId}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`, anonId: await getAnonId(), ts: new Date().toISOString(), contentVersion: state.manifest?.contentVersion || state.story.contentVersion, storyId: state.story.id, taskId: task.id, skill: task.skill, mode: state.juryMode ? 'jury' : state.story.kind, attempt: Math.max(1, entry.attempts || 1), answerCorrect: state.feedback.answerCorrect, evidenceCorrect: state.feedback.evidenceCorrect, errorType: null, hintsUsed: entry.hintsUsed, firstTry: false, lang: state.lang, mentorSource: 'none' };
  await queueEvent(event);
  flushPendingEvents();
  return showHint();
}
async function showHint() {
  if (state.story.kind === 'diagnostic' || !state.feedback || state.feedback.complete || !state.reflectionChoice) return;
  const progress = activeProgress(); const task = state.story.tasks[state.taskIndex]; const entry = await recordHint(progress, state.story.id, task.id, { persist: !state.juryMode }); const errorProfile = { answerWrong: Boolean(state.feedback && !state.feedback.answerCorrect), evidenceWrong: Boolean(state.feedback && !state.feedback.evidenceCorrect), attempt: entry.attempts || 1, hintsUsed: entry.hintsUsed, lastHintLevel: Math.max(0, entry.hintsUsed - 1) };
  state.mentorSource = 'rules'; state.mentorState = navigator.onLine ? 'rules' : 'offline'; let hint = nextHint(task, entry.hintsUsed - 1);
  if (navigator.onLine && !globalThis.__SAULAT_STATIC__) { try { const response = await fetch('/api/mentor', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ storyId: state.story.id, taskId: task.id, skill: task.skill, errorProfile, lang: state.lang }), signal: AbortSignal.timeout(3500) }); if (!response.ok) throw new Error(`mentor HTTP ${response.status}`); const result = await response.json(); const remoteHint = task.hints.find((item) => item.id === result.hintId && !hintRevealsAnswer(item, task)); if (remoteHint) hint = remoteHint; if (result.source === 'ai') { state.mentorState = 'ai'; state.mentorSource = 'ai'; } } catch { state.mentorState = 'offline'; } }
  state.hint = hint; render();
}
async function downloadResults() { const events = await exportEvents(); const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), events }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'saulat-events.json'; link.click(); URL.revokeObjectURL(url); }
async function importFiles(files) {
  const messages = [];
  for (const file of files || []) { try { if (file.size > 2 * 1024 * 1024) throw new Error('Файл событий больше 2 МБ.'); const payload = JSON.parse(await file.text()); const result = await importTeacherEvents(payload); messages.push(`${file.name}: ${t('importAccepted')} ${result.accepted}, ${t('duplicates')} ${result.duplicates}`); } catch (error) { messages.push(`${file.name}: ${t('importRejected')} — ${error.message}`); } }
  state.teacherEvents = await loadTeacherEvents(); state.importMessage = messages.join(' · '); render();
}
async function init() {
  try {
    state.progress = await loadProgress(); const bundle = await loadContent(); state.manifest = bundle.manifest; state.stories = bundle.stories; state.story = heroStory();
    const draft = state.juryMode ? null : loadDraft(); const draftStory = draft && state.stories.find((story) => story.id === draft.storyId);
    if (draftStory && (draft.view === 'story' || draft.view === 'task')) {
      state.story = draftStory; state.view = draft.view; state.taskIndex = Math.min(Math.max(0, Number(draft.taskIndex) || 0), Math.max(0, draftStory.tasks.length - 1));
      state.selectedOptions = Array.isArray(draft.selectedOptions) ? draft.selectedOptions : []; state.selectedEvidence = Array.isArray(draft.selectedEvidence) ? draft.selectedEvidence : [];
      state.feedback = draft.feedback || null; state.reflectionChoice = draft.reflectionChoice || null; state.hint = draft.hint || null; state.mentorState = draft.mentorState || 'none'; state.mentorSource = draft.mentorSource || 'none';
    } else if (draft) clearDraft();
    state.teacherEvents = await loadTeacherEvents(); state.offlineReady = await prepareOffline(state.manifest, state.manifest.stories.find((item) => item.id === state.story?.id) || null); state.offlineState = state.offlineReady ? 'ready' : 'error'; render(); flushPendingEvents();
  }
  catch (error) { state.offlineState = 'error'; state.errorMessage = error.message || t('contentErrorText'); state.view = 'error'; state.story = null; render(); }
}
window.addEventListener('online', () => { state.offlineState = state.offlineReady ? 'ready' : 'checking'; render(); flushPendingEvents(); });
window.addEventListener('offline', () => { state.offlineState = 'error'; render(); });
window.addEventListener('popstate', () => {
  if (!historyArmed) return;
  clearDraft(); state.view = 'map'; state.story = heroStory(); state.feedback = null; state.hint = null; render();
  history.pushState({ saulat: true, guard: true }, '', location.href);
});
armAppHistory();
init();
