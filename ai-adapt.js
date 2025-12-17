(() => {
  const PROFILE_KEY = 'np_ai_profile_v2';
  const body = document.body;
  const root = document.documentElement;

  // STORAGE
  const readProfile = () => {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; }
    catch { return {}; }
  };

  const saveProfile = (p) =>
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));

  // STATE
  let metrics = { missClicks: [], zoomEvents: [] };
  let aiBlockedUntil = 0;
  const now = () => Date.now();

  // Лічильник промахів
  let missCount = 0;
  const MISS_THRESHOLD_1 = 6;  
  const MISS_THRESHOLD_2 = 12; 

  // RESET CLASSES
  function hardReset() {
  // Текстові рівні — на <html>
  root.classList.remove('ai-large-text-l1','ai-large-text-l2','ai-large-text-l3');

  // Розмір клікабельних елементів та контраст — на <body>
  body.classList.remove(
    'ai-large-targets-l1','ai-large-targets-l2','ai-large-targets-l3',
    'ai-force-contrast','ai-ultra-contrast',
    'focus-always'
  );
}

  // APPLY PROFILE
  function applyClasses(profile){
    hardReset();

    const {
      textLevel = 0,
      targetLevel = 0,
      forceContrast = false,
      ultra = false,
      focusAlways = false
    } = profile;

    // Text size
   if (textLevel >= 1) root.classList.add('ai-large-text-l1');
   if (textLevel >= 2) root.classList.add('ai-large-text-l2');
   if (textLevel >= 3) root.classList.add('ai-large-text-l3');

    // Target size
    if(targetLevel >= 1) body.classList.add('ai-large-targets-l1');
    if(targetLevel >= 2) body.classList.add('ai-large-targets-l2');
    if(targetLevel >= 3) body.classList.add('ai-large-targets-l3');

    // Contrast
    if(forceContrast) body.classList.add('ai-force-contrast');
    if(ultra) body.classList.add('ai-ultra-contrast');

    // Focus Mode
    if(focusAlways) body.classList.add('focus-always');

    window.dispatchEvent(new CustomEvent('aiProfileChange', {
      detail: { textLevel, targetLevel, forceContrast, ultra, focusAlways }
    }));
  }

  // RECOMPUTE PROFILE (спрощений, виправлений)
  function recomputeProfile(){
    const mode = body.dataset.aiMode || 'auto';
    if (Date.now() < aiBlockedUntil) return;

    // Базові рівні, які AI пропонує зараз
    let textLevel = 0;
    let targetLevel = 0;

   // === Більш плавні пороги ===
if (missCount >= 4) {
  textLevel = 1;
  targetLevel = 1;
}
if (missCount >= 10) {
  textLevel = 2;
  targetLevel = 2;
}
if (missCount >= 18) {
  textLevel = 3;
  targetLevel = 3;
}

    // Якщо вимкнено
    if (mode === 'off'){
      hardReset();
      saveProfile({
        textLevel: 0,
        targetLevel: 0,
        forceContrast: false,
        ultra: false,
        focusAlways: false
      });
      return;
    }

    let profile = readProfile();
    const prevText   = profile.textLevel   ?? 0;
    const prevTarget = profile.targetLevel ?? 0;

    if (mode === 'gentle'){
      // М’який режим: максимум 1-й рівень, але НІКОЛИ не зменшуємо
      const maxLevel = 1;
      profile.textLevel   = Math.min(maxLevel, Math.max(prevText,   textLevel));
      profile.targetLevel = Math.min(maxLevel, Math.max(prevTarget, targetLevel));

      // У gentle не використовуємо авто-контраст
      profile.forceContrast = false;
      profile.ultra = false;
    } else {
      // Авто: можемо тільки ПІДВИЩУВАТИ рівні, не зменшуємо їх
      if (textLevel > (profile.textLevel ?? 0)) {
  profile.textLevel = textLevel;
}

if (targetLevel > (profile.targetLevel ?? 0)) {
  profile.targetLevel = targetLevel;
}
      // forceContrast, ultra та focusAlways не чіпаємо — ними керують інші фічі
    }

    // focusAlways в цьому місці не піднімаємо
    saveProfile(profile);
    applyClasses(profile);
  }

  // METRIC HELPERS
  function recent(list, windowMs){
    prune(list, windowMs);
    return list.length;
  }

  function prune(list, windowMs){
    const cutoff = now() - windowMs;
    for(let i=list.length-1;i>=0;i--){
      if(list[i] < cutoff) list.splice(i,1);
    }
  }

  // MISS CLICK DETECTION (ОСНОВНИЙ + АВТОЗБІЛЬШЕННЯ)
  document.addEventListener("click", (e) => {

    // Якщо влучив по кнопці — скидаємо промахи
    if (e.target.closest("[data-ai-click-target]")) {
      missCount = 0;
      return;
    }

    // Якщо клік усередині панелі — ігноруємо
    if (e.target.closest("#a11y-panel")) return;

    // Якщо клік не в зоні контенту — ігноруємо
    if (!e.target.closest("[data-ai-region]")) return;

    // Шукаємо найближчу кнопку
    const near = findNearbyInteractive(e.clientX, e.clientY, 50);

    if (near) {
      metrics.missClicks.push(now());
      missCount++;
      if (missCount >= 6) {
  body.classList.add("ai-wide-nav");
}

      console.log("Miss click:", missCount);

      // ==== АВТОЗБІЛЬШЕННЯ КНОПОК (через профіль) ====
      let profile = readProfile();
      
      if (missCount >= MISS_THRESHOLD_1 && (profile.targetLevel ?? 0) < 1) {
        profile.targetLevel = 1;
      }

      if (missCount >= MISS_THRESHOLD_2 && (profile.targetLevel ?? 0) < 2) {
        profile.targetLevel = 2;
      }

// 1 — зберегли те, що визначили через промахи
saveProfile(profile);

// 2 — тепер переобчислюємо рівні
recomputeProfile();

const updated = readProfile();

// 3 — застосовуємо вже ПЕРЕРАХОВАНИЙ профіль
applyClasses(readProfile());

// 4 — декоративне підсвічування
highlightButtons();

    }
  });

  function findNearbyInteractive(x, y, r) {
  const elems = document.querySelectorAll(
    'button, a, [role="button"], [data-ai-click-target]'
  );
  const r2 = r * r;

  for (const el of elems) {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = cx - x, dy = cy - y;

    if (dx * dx + dy * dy <= r2) return el;
  }
  return null;
}

// ZOOM DETECTION (zoom теж підсилює рівень)
window.addEventListener('wheel', e=>{
  if (e.ctrlKey) {
    metrics.zoomEvents.push(now());

    // кожен zoom ~ як 1 "важкі" взаємодії
    missCount += 1;

    recomputeProfile();
  }
});

window.addEventListener('keydown', e=>{
  if (e.ctrlKey && ['+', '=', '-', '_'].includes(e.key)) {
    metrics.zoomEvents.push(now());

    // теж трохи піднімаємо "навантаження"
    missCount += 2;

    recomputeProfile();
  }
});

  // Повне скидання всіх автоматичних змін
window.addEventListener("a11y-reset-ai", () => {

  // 1) Скидання внутрішніх лічильників
  missCount = 0;
  metrics = { missClicks: [], zoomEvents: [] };

  // 2) Чистий профіль
  const clean = {
    textLevel: 0,
    targetLevel: 0,
    forceContrast: false,
    ultra: false,
    focusAlways: false
  };
  saveProfile(clean);

  // 3) Видаляємо всі класи з <html> і <body>
  root.classList.remove(
    "ai-large-text-l1",
    "ai-large-text-l2",
    "ai-large-text-l3",
    "ai-line-loose",
    "ai-eye-comfort",
    "ai-stabilize-ui"
  );

  body.classList.remove(
    "ai-large-targets-l1",
    "ai-large-targets-l2",
    "ai-large-targets-l3",
    "ai-force-contrast",
    "ai-ultra-contrast",
    "ai-nav-stable",
    "ai-wide-nav",
    "reduce-motion",
    "focus-always"
  );

  // 4) Підчищаємо intent-hover класи зі всього документа
  document.querySelectorAll(".ai-intent").forEach(el => {
    el.classList.remove("ai-intent");
    el.removeAttribute("data-intentHoverCount");
  });

  // 5) Скидаємо всі ефекти кнопок (підсвічування)
  document.querySelectorAll("[data-ai-click-target]").forEach(btn => {
    btn.style.outline = "";
    btn.style.transform = "";
    btn.style.transition = "";
  });

  // 6) Блокуємо повторні авто-зміни на короткий час
  aiBlockedUntil = Date.now() + 2000;

  // 7) Через 200мс застосовуємо чистий профіль
  setTimeout(() => applyClasses(clean), 200);

  console.log("Automatic adaptation reset complete");
});

  // INIT
  applyClasses(readProfile());

// Scroll behavior analysis
let lastScrollTop = 0;
let lastScrollTime = now();
let scrollHistory = [];

window.addEventListener('scroll', () => {
  const t = now();
  const dy = Math.abs(window.scrollY - lastScrollTop);
  const dt = (t - lastScrollTime) || 1;
  const speed = dy / (dt / 1000);

  lastScrollTop = window.scrollY;
  lastScrollTime = t;

  // 1) Slow scroll → increase
  if (speed < 5) {
    metrics.missClicks.push(t);
    missCount++;

    let profile = readProfile();

    if ((profile.textLevel ?? 0) < 1) profile.textLevel = 1;
    if (missCount >= 8  && (profile.textLevel ?? 0) < 2) profile.textLevel = 2;
    if (missCount >= 14 && (profile.textLevel ?? 0) < 3) profile.textLevel = 3;

    saveProfile(profile);
    applyClasses(profile);
  }

  // 2) Scroll reversals
  scrollHistory.push(window.scrollY);
  if (scrollHistory.length > 25) scrollHistory.shift();

  let reversals = 0;
  for (let i = 2; i < scrollHistory.length; i++) {
    const a = scrollHistory[i] - scrollHistory[i - 1];
    const b = scrollHistory[i-1] - scrollHistory[i - 2];
    if (a * b < 0) reversals++;
  }

  if (reversals >= 6) {
    metrics.missClicks.push(t);
    metrics.missClicks.push(t);
    missCount += 2;
    recomputeProfile();
  }

});

// === AUTO-FOCUS LOCATOR (UPDATED) ===
let focusHoverTimer = null;
let lastFocusedEl = null;

document.addEventListener("mouseover", e => {
  const target = e.target.closest(".card, .hero-card, .nav-pill, button, a, h1, h2, h3");
  if (!target) return;

  // якщо навели на інший елемент — прибрати підсвічування з попереднього
  if (lastFocusedEl && lastFocusedEl !== target) {
    lastFocusedEl.classList.remove("ai-focus-locator");
  }

  clearTimeout(focusHoverTimer);

  focusHoverTimer = setTimeout(() => {
    target.classList.add("ai-focus-locator");
    lastFocusedEl = target;
  }, 800);
});

document.addEventListener("mouseout", e => {
  const target = e.target.closest(".card, .hero-card, .nav-pill, button, a, h1, h2, h3");
  if (!target) return;

  clearTimeout(focusHoverTimer);

  // Прибрали курсор → знімаємо підсвічування
  target.classList.remove("ai-focus-locator");

  if (lastFocusedEl === target) lastFocusedEl = null;
});

// === PARAGRAPH REFLOW ===
function aiReflowParagraphs() {
  const paragraphs = document.querySelectorAll("p.measure, .card-body p, .hero-body p");

  paragraphs.forEach(p => {
    if (p.dataset.reflowed) return;

    const text = p.innerText.trim();
    if (text.length < 220) return;

    const midpoint = Math.floor(text.length / 2);
    let breakPoint = text.indexOf(". ", midpoint);

    if (breakPoint === -1) {
      breakPoint = text.indexOf(" ", midpoint);
      if (breakPoint === -1) return;
    }

    const first = text.slice(0, breakPoint + 1).trim();
    const second = text.slice(breakPoint + 1).trim();

    p.innerHTML = `<span>${first}</span><br><br><span>${second}</span>`;
    p.dataset.reflowed = "1";
  });
}

// запускаємо через 1 секунду після завантаження
setTimeout(aiReflowParagraphs, 1200);

// === NAVIGATION STABILITY ===
let navMoves = [];
let navStableActive = false;

document.addEventListener("mousemove", e => {
  const nowT = Date.now();
  navMoves.push({ x: e.clientX, y: e.clientY, t: nowT });

  navMoves = navMoves.filter(m => nowT - m.t < 2000);

  if (navMoves.length < 8) return;

  let reversals = 0;
  for (let i = 2; i < navMoves.length; i++) {
    const dx1 = navMoves[i].x - navMoves[i-1].x;
    const dx2 = navMoves[i-1].x - navMoves[i-2].x;
    const dy1 = navMoves[i].y - navMoves[i-1].y;
    const dy2 = navMoves[i-1].y - navMoves[i-2].y;

    if (dx1 * dx2 < 0 || dy1 * dy2 < 0) reversals++;
  }

  if (!navStableActive && reversals >= 6) {
    document.body.classList.add("ai-nav-stable");
    navStableActive = true;

    // автоматичне вимкнення через 10 сек
    setTimeout(() => {
      document.body.classList.remove("ai-nav-stable");
      navStableActive = false;
    }, 10000);
  }
});

  // Hover assistance for interactive elements
  document.addEventListener('mouseover', e => {
    const btn = e.target.closest('[data-ai-click-target]');
    if(!btn) return;

    const original = btn.style.transform || "";

    let timer = setTimeout(() => {
      if(!btn.style.transform.includes("scale(1.03)"))
        btn.style.transform = original + " scale(1.03)";
      btn.style.transition = "transform .18s ease";
    }, 900);

    btn.addEventListener('mouseleave', () => {
      clearTimeout(timer);
      btn.style.transform = original;
    }, { once: true });
  });

  // Focus Mode (Tab navigation)
  let tabCount = 0;
  let tabTimer = null;

  document.addEventListener('keydown', e => {
    if (e.key === "Tab") {
      tabCount++;

      if (!tabTimer) {
        tabTimer = setTimeout(() => {
          tabCount = 0;
          tabTimer = null;
        }, 10000);
      }

      if (tabCount >= 4) {
        let profile = readProfile();
        profile.focusAlways = true;
        saveProfile(profile);
        applyClasses(profile);
      }
    }
  });

  // Rage Click Detector
  let rageClicks = [];
  const RAGE_RADIUS = 18;

  document.addEventListener('click', (e) => {
    const t = now();
    rageClicks.push({ x: e.clientX, y: e.clientY, t });

    rageClicks = rageClicks.filter(c => t - c.t < 1500);

    if (rageClicks.length >= 3) {
      const [c3, c2, c1] = rageClicks.slice(-3);

      const close =
        Math.abs(c1.x - c2.x) < RAGE_RADIUS &&
        Math.abs(c2.x - c3.x) < RAGE_RADIUS &&
        Math.abs(c1.y - c2.y) < RAGE_RADIUS &&
        Math.abs(c2.y - c3.y) < RAGE_RADIUS;

      if (close) {
        metrics.missClicks.push(t);
        metrics.missClicks.push(t);

        let profile = readProfile();
        profile.forceContrast = true;
        saveProfile(profile);
        applyClasses(profile);

        highlightButtons();
      }
    }
  });

  // Night Contrast Mode
  function checkNightMode() {
    const hour = new Date().getHours();
    const mode = body.dataset.aiMode || "auto";
    if (mode !== "auto") return;

    let profile = readProfile();
    if ((profile.textLevel || 0) >= 3) return;

    if (hour >= 22 || hour < 6) {
      if (!profile.forceContrast) {
        profile.forceContrast = true;
        saveProfile(profile);
        applyClasses(profile);
      }
    } else {
      if (profile.forceContrast) {
        profile.forceContrast = false;
        saveProfile(profile);
        applyClasses(profile);
      }
    }
  }

  setInterval(checkNightMode, 60000);
  checkNightMode();

  // Disable Animations After Zoom
  window.addEventListener('wheel', e => {
    if (e.ctrlKey) body.classList.add("reduce-motion");
  });

  window.addEventListener('keydown', e => {
    if (e.ctrlKey && ['+','-','='].includes(e.key)) {
      body.classList.add("reduce-motion");
    }
  });

  // Auto line height increase
window.addEventListener('wheel', e => {
  if (e.ctrlKey) {
    let zoomCount = metrics.zoomEvents.length;

    if (zoomCount >= 10) {
      document.documentElement.classList.add("ai-line-loose");
    }
  }
});

  // === EYE-COMFORT MODE ===
  let eyeComfortTimer = 0;
  let lastEyeScrollY = window.scrollY;

  setInterval(() => {
    const nowHour = new Date().getHours();
    const isEvening = (nowHour >= 18 || nowHour <= 7);

    const still = Math.abs(window.scrollY - lastEyeScrollY) < 5;

    if (still) eyeComfortTimer++;
    else eyeComfortTimer = 0;

    lastEyeScrollY = window.scrollY;

    if (eyeComfortTimer > 45 && isEvening) {
      document.documentElement.classList.add("ai-eye-comfort");
    }

  }, 1000);

    // === MICRO-TREMOR DETECTOR ===
  let lastMouseX = 0;
  let lastMouseY = 0;
  let tremorCount = 0;

  document.addEventListener("mousemove", e => {
    const dx = Math.abs(e.clientX - lastMouseX);
    const dy = Math.abs(e.clientY - lastMouseY);

    lastMouseX = e.clientX;
    lastMouseY = e.clientY;

    if (dx <= 1 && dy <= 1) tremorCount++;
    else tremorCount = 0;

    if (tremorCount > 25) {
      document.documentElement.classList.add("ai-stabilize-ui");
    }
  });

    // === LINK INTENT PREDICTOR ===
  document.addEventListener("mousemove", e => {
    const el = e.target.closest("a, button, .nav-pill, .card");
    if (!el) return;

    if (!el.dataset.intentHoverCount) el.dataset.intentHoverCount = 0;

    el.dataset.intentHoverCount++;

    if (el.dataset.intentHoverCount > 40) {
      el.classList.add("ai-intent");
    }

    clearTimeout(el.intentReset);
    el.intentReset = setTimeout(() => {
      el.dataset.intentHoverCount = 0;
      el.classList.remove("ai-intent");
    }, 800);
  });

  // highlightButtons
  function highlightButtons() {
    document.querySelectorAll('[data-ai-click-target]').forEach(btn => {
      btn.style.outline = "3px solid #ffca28";
      btn.style.transition = "outline 0.3s ease";
      setTimeout(() => btn.style.outline = "", 800);
    });
  }

})();