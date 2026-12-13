const steps = {
  en: ['Speak', 'Listen', 'Say yes', 'Start'],
  hi: ['बोलिए', 'सुनिए', 'हाँ कहिए', 'शुरू करें'],
  ta: ['பேசுங்கள்', 'கேளுங்கள்', 'ஆம் சொல்லுங்கள்', 'தொடங்குங்கள்'],
  kn: ['ಮಾತನಾಡಿ', 'ಕೇಳಿ', 'ಹೌದು ಎನ್ನಿ', 'ಪ್ರಾರಂಭಿಸಿ'],
  te: ['మాట్లాడండి', 'వినండి', 'అవును అనండి', 'ప్రారంభించండి'],
  ml: ['സംസാരിക്കൂ', 'കേൾക്കൂ', 'അതെ എന്ന് പറയൂ', 'തുടങ്ങാം'],
  mr: ['बोला', 'ऐका', 'हो म्हणा', 'सुरू करा'],
  bn: ['বলুন', 'শুনুন', 'হ্যাঁ বলুন', 'শুরু করুন'],
};

// "Speak" in many Indian languages, for the background only. BolPay itself supports eight of them.
const speakWords = [
  ['hi','बोलिए'], ['ta','பேசுங்கள்'], ['bn','বলুন'], ['te','మాట్లాడండి'], ['gu','બોલો'], ['kn','ಮಾತನಾಡಿ'], ['pa','ਬੋਲੋ'],
  ['ml','സംസാരിക്കൂ'], ['or','କୁହନ୍ତୁ'], ['mr','बोला'], ['ur','بولیے'], ['as','কওক'], ['ne','बोल्नुहोस्'], ['en','Speak']
];
function fillScripts(wall, count) {
  wall.replaceChildren(...Array.from({ length:count }, (_, i) => {
    const [lang, text] = speakWords[(i * 5) % speakWords.length];
    const word = document.createElement('span');
    word.lang = lang;
    word.textContent = text;
    return word;
  }));
}
// Each word lights up once, starting from the ones nearest the logo.
function spreadFrom(wall, source) {
  const from = source.getBoundingClientRect();
  for (const word of wall.children) {
    const box = word.getBoundingClientRect();
    const distance = Math.hypot(box.x + box.width / 2 - from.x - from.width / 2, box.y + box.height / 2 - from.y - from.height / 2);
    word.style.setProperty('--delay', Math.round(distance * 1.1) + 'ms');
  }
}

export function lineIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

export function closeIntro() {
  document.getElementById('introCover').hidden = true;
  document.body.classList.remove('intro-open');
  document.querySelector('main').inert = false;
}

export function initIntro({ onOpen }) {
  const main = document.querySelector('main');
  const cover = document.getElementById('introCover');
  const coverBegin = document.getElementById('coverBegin');
  const guide = document.getElementById('introSteps');
  const list = document.getElementById('stepList');
  const back = document.getElementById('introBack');
  const begin = document.getElementById('introBegin');
  const choices = document.querySelectorAll('#picker [data-intro-lang]');
  let selected;

  const wall = cover.querySelector('.scripts');
  fillScripts(wall, 110);
  spreadFrom(wall, cover.querySelector('.logo'));
  fillScripts(guide.querySelector('.scripts'), 110);
  fillScripts(main.querySelector('.scripts'), 60);

  function close(screen, target) {
    screen.hidden = true;
    document.body.classList.remove('intro-open');
    main.inert = false;
    target.focus();
  }

  for (const open of cover.querySelectorAll('.open-app')) open.addEventListener('click', () => close(cover, choices[0]));

  for (const choice of choices) {
    choice.addEventListener('click', () => {
      selected = choice;
      const lang = choice.dataset.introLang;
      const [speak, listen, confirm, start] = steps[lang];
      guide.lang = lang;
      list.replaceChildren(...[[speak, 'mic'], [listen, 'speaker'], [confirm, 'check']].map(([text, icon]) => {
        const row = document.createElement('li');
        row.append(lineIcon(icon), text);
        return row;
      }));
      begin.textContent = start;
      begin.dataset.lang = lang;
      onOpen();
      main.inert = true;
      document.body.classList.add('intro-open');
      guide.hidden = false;
      guide.scrollTop = 0;
      back.focus();
    });
  }

  back.addEventListener('click', () => close(guide, selected));
  // Leave Begin in the document so its click reaches the app's language handler.
  begin.addEventListener('click', () => close(guide, document.getElementById('mic')));
  coverBegin.focus({ preventScroll: true });
}
