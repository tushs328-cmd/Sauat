export const PROOF_STORY_ID = 'case_001';

export const PROOF_CHAINS = [
  {
    id: 'gold', segmentId: 'e5',
    claim: { ru: 'Во втором погребении нашли более 4000 золотых предметов.', kk: 'Екінші қабірден 4000-нан астам алтын зат табылған.' },
    conclusion: { ru: 'Описание находки прямо подтверждает это утверждение.', kk: 'Табылым сипаттамасы бұл тұжырымды тікелей растайды.' }
  },
  {
    id: 'identity', segmentId: 'e6',
    claim: { ru: 'Пол погребённого точно установлен.', kk: 'Жерленген адамның жынысы нақты анықталған.' },
    conclusion: { ru: 'Это утверждение нельзя считать доказанным.', kk: 'Бұл тұжырымды дәлелденген деп санауға болмайды.' }
  },
  {
    id: 'inscription', segmentId: 'e7',
    claim: { ru: 'Надпись на серебряной чаше уже расшифрована.', kk: 'Күміс тостағандағы жазу қазірдің өзінде оқылған.' },
    conclusion: { ru: 'Содержание надписи пока неизвестно.', kk: 'Жазудың мазмұны әзірге белгісіз.' }
  }
];

export const PROOF_COPY = {
  ru: {
    eyebrow: 'Мини-игра · 3 связи', title: 'Собери доказательство', intro: 'Соедини утверждение, цитату из истории и вывод. Не каждое утверждение окажется верным.',
    claim: 'Утверждение', quote: 'Цитата', conclusion: 'Вывод', check: 'Проверить связь', progress: 'Собрано', done: 'Все три связи собраны', doneText: 'Ты отделил факт от предположения и нашёл подтверждение в тексте.', back: 'К историям', replay: 'Сыграть ещё раз', start: 'Играть', available: 'Новая мини-игра', completed: 'Пройдено',
    chooseAll: 'Выбери по одной карточке в каждом столбце.', quoteWrong: 'Эта цитата не подтверждает выбранное утверждение. Сравни слова внимательнее.', conclusionWrong: 'Цитата подходит, но вывод не следует из неё. Попробуй другой вывод.', correct: 'Связь собрана. Выбери следующую цепочку.', unavailable: 'История для этой игры пока не загружена.'
  },
  kk: {
    eyebrow: 'Шағын ойын · 3 байланыс', title: 'Дәлелді құрастыр', intro: 'Тұжырымды, тарих үзіндісін және қорытындыны байланыстыр. Әр тұжырым дұрыс бола бермейді.',
    claim: 'Тұжырым', quote: 'Үзінді', conclusion: 'Қорытынды', check: 'Байланысты тексер', progress: 'Құрастырылды', done: 'Үш байланыс та құрастырылды', doneText: 'Сен фактіні болжамнан ажыратып, мәтіннен дәлел таптың.', back: 'Оқиғаларға оралу', replay: 'Қайта ойнау', start: 'Ойнау', available: 'Жаңа шағын ойын', completed: 'Аяқталды',
    chooseAll: 'Әр бағаннан бір карточка таңда.', quoteWrong: 'Бұл үзінді таңдалған тұжырымды растамайды. Сөздерді мұқият салыстыр.', conclusionWrong: 'Үзінді сәйкес келеді, бірақ қорытынды одан шықпайды. Басқа қорытындыны таңда.', correct: 'Байланыс құрастырылды. Келесі тізбекті таңда.', unavailable: 'Бұл ойынға қажет тарих әзірге жүктелмеген.'
  }
};

export function proofStory(stories = []) {
  const story = stories.find((item) => item.id === PROOF_STORY_ID);
  const ids = new Set(story?.documents?.flatMap((document) => document.segments.map((segment) => segment.id)) || []);
  return PROOF_CHAINS.every((chain) => ids.has(chain.segmentId)) ? story : null;
}

export function checkProofChain(selection) {
  const chain = PROOF_CHAINS.find((item) => item.id === selection.claim);
  const quoteCorrect = Boolean(chain && chain.segmentId === selection.quote);
  const conclusionCorrect = Boolean(chain && chain.id === selection.conclusion);
  return { quoteCorrect, conclusionCorrect, complete: quoteCorrect && conclusionCorrect };
}
