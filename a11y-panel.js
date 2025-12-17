(() => {
  const STORAGE_KEY = 'np_a11y_ui_v2';

  const qs  = (sel,root=document) => root.querySelector(sel);
  const qsa = (sel,root=document) => Array.from(root.querySelectorAll(sel));

  const panel     = qs('#a11y-panel');
  const backdrop  = qs('#backdrop');
  const fab       = qs('#a11y-toggle');
  const live      = qs('#a11y-live');
  const close1    = qs('#a11y-close');
  const close2 = qs('#a11y-close2');
  const resetBtn  = qs('#a11y-reset');

  const fontScale   = qs('#font-scale');
  const lineHeight  = qs('#line-height');
  const measureInp  = qs('#measure');
  const letterspace = qs('#letterspace');

  const underlineLinks = qs('#underline-links');
  const thickFocus     = qs('#thick-focus');
  const measureGlobal  = qs('#measure-global');
  const focusAlways    = qs('#focus-always');
  const reduceMotion   = qs('#reduce-motion');
  const aiModeSel      = qs('#ai-mode');

  const ttsVoiceSel  = qs('#tts-voice');
  const ttsRate      = qs('#tts-rate');

  const heroTTS = qs('#hero-tts');
  const ttsSample = qs('#tts-sample');

ttsSample?.addEventListener('click', () => {
  speak("Це приклад озвучки. Ви можете змінювати голос і швидкість у налаштуваннях.");
});

  // STORAGE
  const read = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
  };
  const save = (s) => localStorage.setItem(STORAGE_KEY, JSON.stringify(s));

  const announce = (msg) => {
    if (!live) return;
    live.textContent = '';
    setTimeout(() => (live.textContent = msg), 5);
  };

  // APPLY UI STATE
  function applyState(s){
    const root = document.documentElement;
    const body = document.body;

// Панель більше не затирає модифікації
if (!body.classList.contains('ai-large-text-l1') &&
    !body.classList.contains('ai-large-text-l2') &&
    !body.classList.contains('ai-large-text-l3')) {
  root.style.setProperty('--font-size-base', (s.fontScale ?? 100) + '%');
}
    root.style.setProperty('--line-base', s.lineHeight ?? 1.6);
    root.style.setProperty('--measure-base', (s.measure ?? 68) + 'ch');
    root.style.setProperty('--letter-space-base', (s.letterspace ?? 0) + 'em');

    const theme = s.theme || 'default';
    body.classList.remove(
      'theme-default','theme-dark','theme-high-contrast','theme-sepia'
    );
    body.classList.add('theme-' + theme);

    const fontfam = s.fontfam || 'hyperlegible';
    root.style.setProperty('--font',
      fontfam === 'hyperlegible'
        ? 'var(--font-hyper)'
        : 'var(--font-system)'
    );

    body.classList.toggle('underline-links', !!s.underlineLinks);
    body.classList.toggle('focus-thick', !!s.thickFocus);
    body.classList.toggle('measure-all', s.measureGlobal !== false);
    body.classList.toggle('focus-always', !!s.focusAlways);
    body.classList.toggle('reduce-motion', !!s.reduceMotion);

    body.dataset.aiMode = s.aiMode || 'auto';
  }

  // INIT
  const initState = read();
  applyState(initState);
  stateToUI(initState);

  function stateToUI(s){
    if(s.fontScale) fontScale.value = s.fontScale;
    if(s.lineHeight) lineHeight.value = s.lineHeight;
    if(s.measure) measureInp.value = s.measure;
    if(typeof s.letterspace === 'number') letterspace.value = s.letterspace;

    qs(`input[name="theme"][value="${s.theme || 'default'}"]`).checked = true;
    qs(`input[name="fontfam"][value="${s.fontfam || 'hyperlegible'}"]`).checked = true;

    underlineLinks.checked = !!s.underlineLinks;
    thickFocus.checked = !!s.thickFocus;
    measureGlobal.checked = s.measureGlobal !== false;
    focusAlways.checked = !!s.focusAlways;
    reduceMotion.checked = !!s.reduceMotion;

    aiModeSel.value = s.aiMode || 'auto';

    if(typeof s.ttsRate === 'number') ttsRate.value = s.ttsRate;
  }

  function stateFromUI(){
    return {
      fontScale: Number(fontScale.value),
      lineHeight: Number(lineHeight.value),
      measure: Number(measureInp.value),
      letterspace: Number(letterspace.value),

      theme: qs('input[name="theme"]:checked')?.value || 'default',
      fontfam: qs('input[name="fontfam"]:checked')?.value || 'hyperlegible',

      underlineLinks: underlineLinks.checked,
      thickFocus: thickFocus.checked,
      measureGlobal: measureGlobal.checked,
      focusAlways: focusAlways.checked,
      reduceMotion: reduceMotion.checked,
      aiMode: aiModeSel.value,

      ttsVoice: ttsVoiceSel.value || '',
      ttsRate: Number(ttsRate.value || 1)
    };
  }

  // UI CHANGE HANDLERS
  panel?.querySelectorAll('input,select').forEach(el=>{
    const handler = () => {
      const st = stateFromUI();
      applyState(st);
      save(st);
    };
    el.addEventListener('input', handler);
    el.addEventListener('change', handler);
  });

  // PANEL OPEN / CLOSE
  function openPanel(){
    panel.hidden = false;
    backdrop.hidden = false;
    fab?.setAttribute('aria-expanded','true');
    qs('.panel-head h2')?.focus();
  }

  function closePanel(){
    panel.hidden = true;
    backdrop.hidden = true;
    fab?.setAttribute('aria-expanded','false');
    fab?.focus();
  }

  fab?.addEventListener('click', ()=> panel.hidden ? openPanel() : closePanel());
  close1?.addEventListener('click', closePanel);
  close2?.addEventListener('click', closePanel);
  backdrop?.addEventListener('click', closePanel);

  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape' && !panel.hidden) closePanel();
    if(e.altKey && e.key === '/') openPanel();
  });

resetBtn?.addEventListener('click', ()=>{

  // Стандартний UI reset
  const def = {
    fontScale:100, lineHeight:1.6, measure:68, letterspace:0,
    theme:'default', fontfam:'hyperlegible',
    underlineLinks:false, thickFocus:false,
    measureGlobal:true, focusAlways:false, reduceMotion:false,
    aiMode:'auto', ttsVoice:'', ttsRate:1
  };

  save(def);
  applyState(def);
  stateToUI(def);

// Скидання профілю автоматичної адаптації
  localStorage.removeItem('np_ai_profile_v2');

  // Посилаємо правильний Reset-сигнал
  window.dispatchEvent(new CustomEvent("a11y-reset-ai"));

announce('Повний reset виконано. Автоматична адаптація тимчасово вимкнена.');
});

  // TTS
  let VOICES = [];

  function loadVoices(){
    if(!('speechSynthesis' in window)) return;
    VOICES = speechSynthesis.getVoices()
      .filter(v=>v.lang.startsWith('uk')||v.lang.startsWith('ru')||v.lang.startsWith('en'));

    if(!ttsVoiceSel.options.length){
      VOICES.forEach(v=>{
        const o=document.createElement('option');
        o.value=v.name;
        o.textContent=`${v.name} (${v.lang})`;
        ttsVoiceSel.appendChild(o);
      });

      const saved = read().ttsVoice;
      if(saved) ttsVoiceSel.value = saved;
    }
  }

  window.speechSynthesis.onvoiceschanged = loadVoices;
  loadVoices();

  function speak(text){
    if(!('speechSynthesis' in window)) return alert('TTS не підтримується.');
    const st=read();
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    const v=VOICES.find(x=>x.name===st.ttsVoice)||VOICES[0];
    if(v) u.voice=v;
    u.rate=st.ttsRate||1;
    speechSynthesis.speak(u);
  }

  // Manual TTS HERO
  heroTTS?.addEventListener('click',()=>{
    const h=qs('.hero h1')?.textContent?.trim() || '';
    const m=qs('.hero .meta')?.textContent?.trim() || '';
    speak(`${h}. ${m}`);
  });

  // Manual TTS for CARDS
  qsa('.card').forEach(card=>{
    card.querySelector('.card-tts-btn')?.addEventListener('click',()=>{
      const h=card.querySelector('h3')?.textContent?.trim() || '';
      const p=card.querySelector('p')?.textContent?.trim() || '';
      speak(`${h}. ${p}`);
    });
  });

})();