const STEPS = [
  { time: '0:00–0:10', action: 'juryStep1Action', say: 'juryStep1Say' },
  { time: '0:10–0:22', action: 'juryStep2Action', say: 'juryStep2Say' },
  { time: '0:22–0:38', action: 'juryStep3Action', say: 'juryStep3Say' },
  { time: '0:38–0:50', action: 'juryStep4Action', say: 'juryStep4Say' },
  { time: '0:50–1:00', action: 'juryStep5Action', say: 'juryStep5Say' }
];

export const JURY_GUIDE_STEPS = STEPS.length;

export function juryGuideScreen({ t, esc, header = () => '', step = 0 }) {
  const current = Math.min(Math.max(0, Number(step) || 0), STEPS.length - 1);
  const item = STEPS[current];
  const steps = STEPS.map((entry, index) => `<li class="jury-guide-step ${index === current ? 'is-current' : index < current ? 'is-done' : ''}">
    <span class="jury-guide-step-index">${index + 1}</span>
    <div><strong>${esc(entry.time)}</strong><span>${esc(t('juryStepLabel'))} ${index + 1}</span></div>
  </li>`).join('');
  const nextLabel = t('juryNextStep');
  return `<div class="app-shell">${header({ back: true })}<main class="page info-page jury-guide-page" id="main">
    <div class="eyebrow">${esc(t('juryGuideEyebrow'))}</div>
    <h1>${esc(t('juryGuideTitle'))}</h1>
    <p class="lead">${esc(t('juryGuideIntro'))}</p>
    <div class="jury-guide-progress" role="status" aria-live="polite">${esc(t('juryStepCount').replace('{current}', String(current + 1)).replace('{total}', String(STEPS.length)))}</div>
    <ol class="jury-guide-timeline" aria-label="${esc(t('juryGuideTitle'))}">${steps}</ol>
    <section class="jury-guide-card" aria-labelledby="jury-guide-action">
      <div class="jury-guide-time">${esc(item.time)}</div>
      <div class="jury-guide-copy"><h2 id="jury-guide-action">${esc(t('juryActionLabel'))}</h2><p>${esc(t(item.action))}</p><h2>${esc(t('jurySayLabel'))}</h2><p class="jury-guide-say">${esc(t(item.say))}</p></div>
    </section>
    <div class="jury-guide-actions">
      <button class="primary-button wide" data-action="jury-guide-next" type="button">${esc(nextLabel)} <span aria-hidden="true">→</span></button>
      <button class="text-button" data-action="map" type="button">${esc(t('openMap'))}</button>
    </div>
  </main></div>`;
}
