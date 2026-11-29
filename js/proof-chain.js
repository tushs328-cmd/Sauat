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
    eyebrow: 'Мини-игра · 3 дела', title: 'Собери доказательство', intro: 'Прочитай утверждение. Найди цитату, а затем выбери вывод. Так ты проверишь, что действительно сказано в тексте.',
    claim: 'Утверждение', quote: 'Цитата', conclusion: 'Вывод', check: 'Проверить связь', progress: 'Собрано', done: 'Все три связи собраны', doneText: 'Ты отделил факт от предположения и нашёл подтверждение в тексте.', back: 'К историям', replay: 'Сыграть ещё раз', start: 'Играть', available: 'Новая мини-игра', completed: 'Пройдено',
    caseLabel: 'Дело', sourceLabel: 'По истории', claimPrompt: 'Что нужно проверить?', quotePrompt: 'Нажми на фрагмент, который поможет проверить утверждение.', conclusionPrompt: 'Теперь выбери вывод, который следует из цитаты.', nextPrompt: 'Сначала выбери цитату',
    chooseAll: 'Выбери цитату и вывод.', quoteWrong: 'Эта цитата относится к другому факту. Найди фрагмент про утверждение слева.', conclusionWrong: 'Цитата подходит, но вывод из неё другой. Сравни их ещё раз.', correct: 'Верно! Связь собрана. Переходи к следующему делу.', unavailable: 'История для этой игры пока не загружена.'
  },
  kk: {
    eyebrow: 'Шағын ойын · 3 іс', title: 'Дәлелді құрастыр', intro: 'Тұжырымды оқы. Үзіндіні тауып, содан кейін қорытындыны таңда. Осылайша мәтінде шынымен не айтылғанын тексересің.',
    claim: 'Тұжырым', quote: 'Үзінді', conclusion: 'Қорытынды', check: 'Байланысты тексер', progress: 'Құрастырылды', done: 'Үш байланыс та құрастырылды', doneText: 'Сен фактіні болжамнан ажыратып, мәтіннен дәлел таптың.', back: 'Оқиғаларға оралу', replay: 'Қайта ойнау', start: 'Ойнау', available: 'Жаңа шағын ойын', completed: 'Аяқталды',
    caseLabel: 'Іс', sourceLabel: 'Оқиға бойынша', claimPrompt: 'Нені тексеру керек?', quotePrompt: 'Тұжырымды тексеруге көмектесетін үзіндіні бас.', conclusionPrompt: 'Енді үзіндіден шығатын қорытындыны таңда.', nextPrompt: 'Алдымен үзіндіні таңда',
    chooseAll: 'Үзінді мен қорытындыны таңда.', quoteWrong: 'Бұл үзінді басқа дерек туралы. Сол жақтағы тұжырымға қатысты үзіндіні тап.', conclusionWrong: 'Үзінді сәйкес келеді, бірақ одан басқа қорытынды шығады. Қайта салыстыр.', correct: 'Дұрыс! Байланыс құрастырылды. Келесі іске өт.', unavailable: 'Бұл ойынға қажет тарих әзірге жүктелмеген.'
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
