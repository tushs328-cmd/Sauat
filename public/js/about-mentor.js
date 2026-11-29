export function aboutMentorScreen({ header, esc, t }) {
  const cards = [
    ['mentorRulesTitle', 'mentorRulesText'],
    ['mentorAiTitle', 'mentorAiText'],
    ['mentorStoredTitle', 'mentorStoredText'],
    ['mentorNeverSentTitle', 'mentorNeverSentText']
  ];

  return `<div class="app-shell">${header({ back: true })}<main class="page info-page" id="main"><div class="eyebrow">${esc(t('mentorAboutEyebrow'))}</div><h1>${esc(t('mentorAboutTitle'))}</h1><p class="lead">${esc(t('mentorAboutIntro'))}</p><div class="info-grid">${cards.map(([title, body]) => `<section class="info-card"><h2>${esc(t(title))}</h2><p>${esc(t(body))}</p></section>`).join('')}</div><section class="info-card"><h2>${esc(t('mentorEraseTitle'))}</h2><p>${esc(t('mentorEraseText'))}</p><button class="secondary-button" data-action="reset" type="button">${esc(t('mentorEraseButton'))}</button></section><button class="primary-button wide" data-action="map" type="button">${esc(t('openMap'))}</button></main></div>`;
}
