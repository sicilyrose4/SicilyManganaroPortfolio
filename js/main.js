// Site-wide scripts

// Arriving from a dark page adds html.from-dark (inline script in <head>): the background fades
// dark → light for this long before anything else enters.
const enterOffset = document.documentElement.classList.contains('from-dark') &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 700 : 0;

// Leaving a dark page through one of our own links: tell the next (light) page to start dark.
if (document.body.classList.contains('page-dark')) {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (link.origin !== location.origin && location.protocol !== 'file:') return;
    try { sessionStorage.setItem('arrive-from-dark', '1'); } catch (err) {}
  });
}

// Back link on project pages. The Work page is out of the navigation for now, so every back link
// already reads "BACK TO HOME" (index.html#work); this only matters again if work.html comes back.
const ENTERED_KEY = 'entered-from';
if (document.querySelector('.hero, .work-grid')) {
  const here = document.querySelector('.work-grid') ? 'work' : 'home';
  document.addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) { try { sessionStorage.setItem(ENTERED_KEY, here); } catch (err) {} }
  });
}
const backLinks = document.querySelectorAll('.back-link');
if (backLinks.length) {
  let from = null;
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === location.origin) {
      if (/\/work\.html$/.test(ref.pathname)) from = 'work';
      else if (/\/(index\.html)?$/.test(ref.pathname)) from = 'home';
    }
  } catch (err) {}
  try {
    if (from) sessionStorage.setItem(ENTERED_KEY, from);
    else from = sessionStorage.getItem(ENTERED_KEY);
  } catch (err) {}
  if (from === 'home') {
    backLinks.forEach((backLink) => {
      backLink.href = 'index.html#work';
      const label = [...backLink.childNodes].reverse().find((n) => n.nodeType === 3 && n.textContent.trim());
      if (label) label.textContent = label.textContent.replace('BACK TO WORK', 'BACK TO HOME');
    });
  }
}

// Fetch DM Mono Medium up front so the first hover-bold doesn't wait on a download.
if (document.fonts) document.fonts.load('500 14px "DM Mono"');

// Home heading: each word becomes a span so they can fade in one after the other (style.css, word-in).
(() => {
  const title = document.querySelector('.hero__title');
  if (!title) return;
  title.setAttribute('aria-label', title.textContent.trim());
  let wi = 0;
  const texts = [];
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode);
  texts.forEach((node) => {
    const parts = document.createDocumentFragment();
    node.textContent.split(/( )/).forEach((part) => {
      if (!part) return;
      if (part === ' ') { parts.append(' '); return; }
      const word = document.createElement('span');
      word.className = 'word';
      word.textContent = part;
      word.style.setProperty('--wi', wi++);
      parts.append(word);
    });
    node.replaceWith(parts);
  });
  title.querySelectorAll('.line').forEach((line) => line.setAttribute('aria-hidden', 'true'));
  title.style.setProperty('--n', wi);
  title.classList.add('is-split');
})();

// Pencil over the home headline (mouse only): moving across it draws a grainy line in the marks' blue. Each speck of
// the line lasts about a second, then goes at its own moment, so the line crumbles away from its oldest end.
(() => {
  const title = document.querySelector('.hero__title');
  if (!title || !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__pencil';
  canvas.setAttribute('aria-hidden', 'true');
  const tip = document.createElement('div'); // the pencil itself, at the mouse
  tip.className = 'hero__pencil-tip';
  tip.setAttribute('aria-hidden', 'true');
  tip.innerHTML = '<img src="assets/images/hero/pencil-cursor@2x.png" width="54" height="54" alt="">';
  const ctx = canvas.getContext('2d');
  let specks = [];
  let last = null, mid = null, run = 0, raf = 0, arrived = 0;

  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = title.offsetWidth, h = title.offsetHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent');
  };
  const draw = (now) => {
    specks = specks.filter((s) => s.until > now);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    specks.forEach((s) => { ctx.moveTo(s.x + s.r, s.y); ctx.arc(s.x, s.y, s.r, 0, 6.3); });
    ctx.fill();
    raf = specks.length ? requestAnimationFrame(draw) : 0;
  };
  // a curve from a to b, bending toward c
  const stroke = (a, c, b, now) => {
    const steps = Math.ceil((Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y)) / 0.7);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      run += 0.7;
      const width = 1.25 * Math.min(1, 0.4 + run / 14) * (1 + 0.2 * Math.sin(run / 17) + 0.12 * Math.sin(run / 5.3));
      specks.push({
        x: u * u * a.x + 2 * u * t * c.x + t * t * b.x + (Math.random() - 0.5) * 0.7,
        y: u * u * a.y + 2 * u * t * c.y + t * t * b.y + (Math.random() - 0.5) * 0.7,
        r: width * (0.75 + Math.random() * 0.4),
        until: now + 900 + Math.random() * 500,
      });
    }
  };
  const lift = () => { last = mid = null; run = 0; arrived = 0; tip.classList.remove('is-on'); title.classList.remove('is-penciled'); };
  const start = () => {
    if (title.classList.contains('has-pencil')) return;
    title.classList.add('has-pencil');
    title.append(canvas);
    document.body.append(tip);
    fit();
    window.addEventListener('resize', () => { lift(); fit(); });
    title.addEventListener('pointerleave', lift);
    let at = null, check = 0; // scrolling slides the projects over a still mouse: put the pencil away as soon as they reach it
    title.addEventListener('pointermove', (e) => { at = e; });
    window.addEventListener('scroll', () => {
      if (!arrived || !at || check) return;
      check = requestAnimationFrame(() => { check = 0; const el = document.elementFromPoint(at.clientX, at.clientY); if (arrived && !(el && title.contains(el))) lift(); });
    }, { passive: true });
    if (document.fonts) document.fonts.ready.then(fit);
    // The normal cursor hides only once the pencil is showing, so a mouse resting there never vanishes
    const show = (e) => {
      if (e.pointerType !== 'mouse') return;
      tip.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      if (!arrived) { arrived = performance.now(); tip.classList.add('is-on'); title.classList.add('is-penciled'); }
    };
    title.addEventListener('pointerover', show); // also catches a mouse already resting on the text as the page loads
    title.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      show(e);
      const box = canvas.getBoundingClientRect(), now = performance.now();
      if (now - arrived < 180) return; // no line until the pencil has grown in
      const moves = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (moves.length ? moves : [e]).forEach((m) => {
        const p = { x: m.clientX - box.left, y: m.clientY - box.top };
        if (last) {
          const next = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
          stroke(mid || last, last, next, now);
          mid = next;
        }
        last = p;
      });
      if (!raf) raf = requestAnimationFrame(draw);
    });
  };
  start(); // from the first word: no waiting for the marks to finish drawing
})();

// Hero doodles: when idle, one random doodle at a time does a single bob. Hovering pauses
// that and bobs the hovered doodle until the cursor leaves (finishing its current bob).
// .is-ambient (1 cycle) and .is-bobbing (looping) share the same keyframes, so switching
// between them mid-bob continues smoothly instead of restarting.
const doodles = [...document.querySelectorAll('.doodle')].filter((d) => !d.closest('.hero__art'));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const AMBIENT_GAP_MS = 200; // pause between one doodle's bob and the next
let hoveredDoodle = null;
let ambientTimer = null;
let lastAmbient = null;

const scheduleAmbient = (delay) => {
  clearTimeout(ambientTimer);
  if (reduceMotion || !doodles.length) return; // pages without the hero have no doodles
  ambientTimer = setTimeout(() => {
    if (hoveredDoodle || doodles.some((d) => d.classList.contains('is-bobbing'))) return;
    // Only doodles on screen: every page also carries the phone screen's drawing, hidden on desktop
    const choices = doodles.filter((d) => d !== lastAmbient && d.offsetParent !== null);
    if (!choices.length) { scheduleAmbient(1000); return; }
    lastAmbient = choices[Math.floor(Math.random() * choices.length)];
    lastAmbient.classList.add('is-ambient');
  }, delay);
};

doodles.forEach((doodle) => {
  // entrance stagger order, counted within each drawing
  doodle.style.setProperty('--i', [...doodle.parentElement.querySelectorAll(':scope > .doodle')].indexOf(doodle));
  doodle.addEventListener('mouseenter', () => {
    hoveredDoodle = doodle;
    clearTimeout(ambientTimer);
    doodle.classList.add('is-bobbing');
    doodle.classList.remove('is-ambient');
  });
  doodle.addEventListener('mouseleave', () => {
    if (hoveredDoodle === doodle) hoveredDoodle = null;
  });
  doodle.addEventListener('animationiteration', () => {
    if (hoveredDoodle !== doodle) {
      doodle.classList.remove('is-bobbing');
      if (!hoveredDoodle) scheduleAmbient(AMBIENT_GAP_MS);
    }
  });
  doodle.addEventListener('animationend', (e) => {
    if (e.animationName !== 'bob') return;
    doodle.classList.remove('is-ambient');
    if (!hoveredDoodle) scheduleAmbient(AMBIENT_GAP_MS);
  });
});
scheduleAmbient(2600 + enterOffset); // after the page-load entrance finishes

// Featured work: the left column shows the text of whichever panel crosses the middle of the window.
// Each project's text is copied from its .fw-item__head, so it's only written once in the HTML.
(() => {
  const fw = document.querySelector('.fw');
  if (!fw) return;
  const items = [...fw.querySelectorAll('.fw-item')];
  const box = fw.querySelector('.fw-rail__slides');
  const slides = items.map((item) => {
    const a = document.createElement('a');
    a.className = 'fw-slide';
    a.href = item.getAttribute('href');
    a.tabIndex = -1; // the panel itself is the keyboard link
    item.querySelectorAll('.fw-item__head > *').forEach((el) => {
      const p = document.createElement('p');
      p.className = el.className;
      p.textContent = el.textContent;
      a.appendChild(p);
    });
    box.appendChild(a);
    return a;
  });
  let current = -1;
  const update = () => {
    const mid = innerHeight / 2;
    let n = 0;
    items.forEach((item, i) => { if (item.getBoundingClientRect().top <= mid) n = i; });
    if (n === current) return;
    current = n;
    slides.forEach((s, i) => s.classList.toggle('is-on', i === n));
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
})();

// Featured work: over a panel the mouse becomes Sicily's cursor doodle (.fw-cursor in style.css).
// Mouse and trackpad only. Scrolling moves the panels under a still mouse, so it's rechecked then too.
// The arrow turns on its tip to face the way the mouse is moving and keeps facing that way when it stops.
(() => {
  const fw = document.querySelector('.fw');
  if (!fw || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const dot = document.createElement('div');
  dot.className = 'fw-cursor';
  dot.setAttribute('aria-hidden', 'true');
  dot.innerHTML = '<img src="assets/images/work/cursor-arrow@2x.png" width="60" height="62" alt="">';
  document.body.appendChild(dot);
  fw.classList.add('fw--cursor');
  let x = -1, y = -1, raf = 0;
  const over = (el) => dot.classList.toggle('is-on', !!(el && el.closest && el.closest('.fw-panel')));
  const REST = 12.6; // the way the drawing points: degrees clockwise from straight up
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let vx = 0, vy = 0, angle = 0, target = 0, turning = 0, last = 0, moved = 0;
  const turn = (now) => {
    const dt = Math.max(0, Math.min(50, now - last)); last = now;
    angle += (target - angle) * (1 - Math.exp(-dt / 85));
    if (Math.abs(target - angle) < 0.2) angle = target;
    dot.firstChild.style.rotate = angle.toFixed(2) + 'deg';
    turning = angle === target ? 0 : requestAnimationFrame(turn);
  };
  const steer = (dx, dy) => {
    if (still) return;
    const now = performance.now(), keep = Math.exp((moved - now) / 60); moved = now;
    vx = vx * keep + dx; vy = vy * keep + dy; // the last moment's movement, so one shaky step doesn't swing it
    if (Math.hypot(vx, vy) < 7) return;
    const to = Math.atan2(vx, -vy) * 180 / Math.PI - REST;
    target = angle + ((to - angle) % 360 + 540) % 360 - 180; // the short way round
    if (!dot.classList.contains('is-on')) angle = target; // already facing the right way when it appears
    if (!turning) { last = performance.now(); turning = requestAnimationFrame(turn); }
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return over(null);
    if (x >= 0) steer(e.clientX - x, e.clientY - y);
    x = e.clientX; y = e.clientY;
    dot.style.transform = `translate(${x}px, ${y}px)`;
    over(e.target);
  }, { passive: true });
  addEventListener('scroll', () => {
    if (x < 0 || raf) return;
    raf = requestAnimationFrame(() => { raf = 0; if (x >= 0) over(document.elementFromPoint(x, y)); });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { x = -1; over(null); });
})();

// Hero illustration: blink every ~1.5–4s (occasionally a double blink).
// (Every page has the phone screen's copy of the drawing too, so blink them all.)
const arts = document.querySelectorAll('.hero__art');
if (arts.length) {
  const BLINK_MS = 250;
  const blink = (then) => {
    arts.forEach((a) => a.classList.add('is-blinking'));
    setTimeout(() => { arts.forEach((a) => a.classList.remove('is-blinking')); then(); }, BLINK_MS);
  };
  const scheduleBlink = () => {
    setTimeout(() => {
      if (Math.random() < 0.15) blink(() => setTimeout(() => blink(scheduleBlink), 150));
      else blink(scheduleBlink);
    }, 1500 + Math.random() * 2500);
  };
  scheduleBlink();
}

// Hero motion (style.css "Hero motion"): each doodle gets its own wiggle and start offset so they never
// move in step, plus an accent-blue tint in its exact shape for hover; the mouse position (-1…1 from the
// drawing's center) drives her lean and the doodle circle's drift. Mouse only: touch leaves them centered.
(() => {
  const art = document.querySelector('.hero__art');
  if (!art || !art.querySelector('.hero__figure')) return;
  const rnd = (a, b) => a + Math.random() * (b - a);
  art.querySelectorAll('.doodle').forEach((d, i) => {
    d.style.setProperty('--i', i); // entrance stagger order
    d.style.setProperty('--t', rnd(3.5, 6).toFixed(2) + 's');
    d.style.setProperty('--d', (-rnd(0, 6)).toFixed(2) + 's');
    d.style.setProperty('--dy', rnd(2, 4).toFixed(1) + 'px');
    d.style.setProperty('--r', (rnd(4, 8) * (Math.random() < 0.5 ? -1 : 1)).toFixed(1) + 'deg');
    const img = d.querySelector('img');
    const tint = document.createElement('span');
    tint.className = 'doodle__tint';
    tint.style.setProperty('--m', `url("${img.src}")`);
    d.appendChild(tint);
  });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let raf = 0;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = art.getBoundingClientRect();
      const mx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9)));
      const my = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 0.9)));
      art.style.setProperty('--mx', mx.toFixed(3));
      art.style.setProperty('--my', my.toFixed(3));
    });
  }, { passive: true });
})();

// Torn paper (home, style.css "Torn paper"): Featured work slides up over the hero as a torn sheet. The strip above
// it is drawn here: white torn core, then the sheet, with the first project's color printed right up to the tear.
(() => {
  const hero = document.querySelector('.page-home .hero'), fw = document.querySelector('.fw');
  if (!hero || !fw) return;
  const main = hero.parentElement, list = fw.querySelector('.fw-list'), panel = fw.querySelector('.fw-panel');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches, touch = window.matchMedia('(hover: none)');
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.className = 'fw-tear'; cv.setAttribute('aria-hidden', 'true'); fw.prepend(cv); main.classList.add('has-paper');
  const PAD = 80, TILT = 1.1;
  const css = getComputedStyle(fw), grain = new Image();
  // Touch: the hero is fixed to the screen and the sheet scrolls over it; if it doesn't all fit (small or sideways phones) it scrolls normally
  let sheetTop = 0, resting = 0;
  const hold = () => {
    const top = main.offsetTop;
    const bottom = (el) => { let y = el.offsetHeight; while (el && el !== hero) { y += el.offsetTop; el = el.offsetParent; } return y; }; // ignores the fade-in's movement
    const end = Math.max(bottom(hero.querySelector('.hero__note')), bottom(hero.querySelector('.hero__art')));
    main.style.setProperty('--held-top', top + 'px');
    main.style.setProperty('--held-h', hero.offsetHeight + 'px');
    main.classList.toggle('is-held', touch.matches && top + end <= innerHeight + 8);
    sheetTop = fw.offsetTop;
  };
  const slide = () => {
    hero.classList.add('is-scrolling'); clearTimeout(resting); resting = setTimeout(() => hero.classList.remove('is-scrolling'), 180);
    hero.classList.toggle('is-covered', scrollY > sheetTop + 120);
  };
  const draw = () => {
    const W = document.documentElement.clientWidth + PAD * 2, H = W < 1060 ? 40 : 54, d = Math.min(devicePixelRatio || 1, 2);
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; // same tear every visit
    const noise = (step) => { const a = Array.from({ length: Math.ceil(W / step) + 3 }, () => r() - 0.5); return (x) => { const i = Math.floor(x / step), t = x / step - i; return a[i] + (a[i + 1] - a[i]) * t * t * (3 - 2 * t); }; };
    const n1 = noise(190), n2 = noise(46), n3 = noise(11), n4 = noise(2.5), n5 = noise(70), n6 = noise(7), n7 = noise(2.5);
    cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; c.setTransform(d, 0, 0, d, 0, 0);
    const top = (x) => 15 + n1(x) * 17 + n2(x) * 7 + n3(x) * 3 + n4(x) * 1.6;   // the rip
    const face = (x) => top(x) + 7 + n5(x) * 8 + n6(x) * 2.4 + n7(x) * 1.4;     // where the sheet's surface starts
    const fill = (f, color, from = 0) => { c.beginPath(); c.moveTo(from, H); for (let x = from; x <= W; x += 0.5) c.lineTo(x, f(x)); c.lineTo(W, H); c.fillStyle = color; c.fill(); };
    fill(top, '#fff'); fill(face, '#e9ebf0'); fill((x) => face(x) + 1.4, '#fff');
    if (grain.naturalWidth) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    if (window.innerWidth >= 900) fill((x) => face(x) + 0.6, css.getPropertyValue('--lead').trim(), PAD + list.offsetLeft); // below 900px the text is on top, on plain paper
    fw.style.setProperty('--ph', panel.offsetHeight + 'px');
    hold();
    hero.style.setProperty('--pin', Math.min(main.offsetTop, window.innerHeight - hero.offsetHeight) + 'px'); // a hero taller than the window shows its bottom first
  };
  let cur = scrollY, raf = 0, width = 0;
  const paint = () => {
    const y = fw.offsetTop - cur, p = Math.min(1, Math.max(0, (innerHeight * 0.95 - y) / (innerHeight * 0.8)));
    fw.style.setProperty('--tilt', still || touch.matches ? '0deg' : (TILT * (1 - p) ** 2 * (innerWidth < 768 ? 1.5 : 1)).toFixed(3) + 'deg');
    hero.style.opacity = y < -120 && !touch.matches ? 0 : ''; // fully covered: keeps it from showing behind the footer
  };
  const loop = () => { cur += (scrollY - cur) * 0.18; if (Math.abs(scrollY - cur) < 0.3) cur = scrollY; paint(); raf = cur === scrollY ? 0 : requestAnimationFrame(loop); };
  const size = () => { if (touch.matches && innerWidth === width) return; width = innerWidth; draw(); paint(); }; // phones: ignore the address bar sliding away
  grain.onload = draw;
  grain.src = (css.getPropertyValue('--grain').match(/url\("(.*?)"\)/) || [])[1] || '';
  size();
  addEventListener('load', () => { draw(); paint(); });
  if (document.fonts) document.fonts.ready.then(hold);
  addEventListener('resize', size);
  addEventListener('scroll', () => {
    if (touch.matches) slide();
    else if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
})();

// Luna (.lv): runs before the page fade-in below so it can take these elements out of it.
// 1) Big headings: each word drifts up in turn. 2) Sketch → arrow → screen rows: the sketch
// rises in, the arrow draws left to right, then the next screen rises in (style.css, .lv-*).
(() => {
  const lv = document.querySelector('.lv');
  if (!lv || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const once = (el, fn, threshold = 0.2) => {
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); fn(); } }, { threshold });
    o.observe(el);
  };
  lv.querySelectorAll('h2.lv__t').forEach((h) => {
    h.removeAttribute('data-reveal');
    const words = h.textContent.trim().split(/\s+/);
    h.setAttribute('aria-label', h.textContent.trim());
    h.innerHTML = words.map((w, i) => `<span class="lv-word" aria-hidden="true" style="--i:${i}">${w}</span>`).join(' ');
    h.classList.add('lv-words');
    once(h, () => h.classList.add('is-in'), 0.6);
  });
  const box = (el) => {
    const v = (k) => parseFloat(el.style.getPropertyValue(k));
    return { x: v('--x'), y: v('--y'), w: v('--w'), h: v('--h') || 0 };
  };
  const imgs = [...lv.querySelectorAll(':scope > .lv__img')].map((el) => ({ el, ...box(el) }));
  const chains = [];
  lv.querySelectorAll(':scope > .lv__arrow').forEach((a) => {
    const b = box(a); const cy = b.y + 6;
    const row = imgs.filter((m) => m.y <= cy && m.y + m.h >= cy);
    const left = row.filter((m) => m.x + m.w <= b.x + 4).sort((p, q) => (q.x + q.w) - (p.x + p.w))[0];
    const right = row.filter((m) => m.x >= b.x + b.w - 4).sort((p, q) => p.x - q.x)[0];
    if (!left || !right) return;
    let c = chains.find((ch) => ch.includes(left.el) || ch.includes(right.el));
    if (!c) chains.push(c = []);
    [left.el, a, right.el].forEach((el) => { if (!c.includes(el)) c.push(el); });
  });
  chains.forEach((c) => {
    c.sort((p, q) => box(p).x - box(q).x);
    c.forEach((el, i) => {
      el.removeAttribute('data-reveal');
      el.classList.add(el.classList.contains('lv__arrow') ? 'lv-draw' : 'lv-rise');
      el.style.setProperty('--d', `${i * 380}ms`);
    });
    once(c[0], () => c.forEach((el) => el.classList.add('is-in')));
  });
})();

// Clique: headings and statements drift in word by word; each [data-seq] group plays its pieces in order
// (its value is the gap in ms). Arrows and before/after images draw left to right.
(() => {
  const cq = document.querySelector('.cq');
  if (!cq || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const once = (el, fn, threshold) => {
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); fn(); } }, { threshold });
    o.observe(el);
  };
  cq.querySelectorAll('.cq-h2, [data-words]').forEach((h) => {
    h.removeAttribute('data-reveal');
    const text = h.textContent.trim();
    h.innerHTML = `<span class="visually-hidden">${text}</span>` + text.split(/\s+/).map((w, i) => `<span class="lv-word" aria-hidden="true" style="--i:${i}">${w}</span>`).join(' ');
    h.classList.add('lv-words');
    once(h, () => h.classList.add('is-in'), 0.5);
  });
  cq.querySelectorAll('[data-seq]').forEach((g) => {
    const gap = +g.dataset.seq || 160;
    const items = [...g.children];
    items.forEach((el, i) => {
      el.classList.add(el.matches('.cq-arrow, .cq-wipe') ? 'lv-draw' : 'lv-rise');
      el.style.setProperty('--d', `${i * gap}ms`);
    });
    // Browsers don't lazy-load an image while a clip-path hides it, so fetch each group's images well
    // before it's reached, and start its motion only once they can be drawn (or after 2.5s at most).
    const pics = [...g.querySelectorAll('img')];
    const near = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      near.disconnect();
      pics.forEach((im) => { im.loading = 'eager'; });
    }, { rootMargin: '1500px 0px' });
    near.observe(g);
    once(g, () => {
      pics.forEach((im) => { im.loading = 'eager'; });
      const ready = Promise.all(pics.map((im) => im.decode().catch(() => {})));
      Promise.race([ready, new Promise((r) => setTimeout(r, 2500))]).then(() => items.forEach((el) => el.classList.add('is-in')));
    }, 0.15);
  });
})();

// Home covers: short product clips (Luna, Whim) play only while their card is on screen.
// With reduced motion they stay on their poster frame.
(() => {
  const vids = document.querySelectorAll('video[data-cover-video]');
  if (!vids.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const onScreen = new Set();
  const play = (v) => v.play().catch(() => {});
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { onScreen.add(v); if (v.preload === 'none') { v.preload = 'auto'; v.load(); } play(v); }
    else { onScreen.delete(v); v.pause(); }
  }), { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
  // iPhones in Low Power Mode refuse to autoplay until the visitor touches the page, and pause
  // clips when the tab is left: try the ones on screen again on a touch and on coming back.
  const retry = () => { if (!document.hidden) onScreen.forEach((v) => { if (v.paused) play(v); }); };
  ['touchend', 'click'].forEach((t) => document.addEventListener(t, retry, { passive: true }));
  document.addEventListener('visibilitychange', retry);
  window.addEventListener('pageshow', retry);
})();

// Page fade-in for every page: [data-reveal] blocks fade up (see style.css). Blocks on screen
// at load get the full entrance, staggered in order; blocks reached by scrolling rise in
// once a fifth of them is on screen, so the motion is actually seen.
const revealBlocks = document.querySelectorAll('[data-reveal]');
if (revealBlocks.length) {
  let batchStart = performance.now();
  let batchIndex = 0;
  let initialBatch = true;
  // Dark pages fade their background in from the light one first (style.css, 700ms);
  // the first batch waits for that so the content doesn't appear over a changing color.
  const reduceMotionReveal = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const firstBatchDelay = (document.body.classList.contains('page-dark') && !reduceMotionReveal ? 700 : 0) + enterOffset;
  const observer = new IntersectionObserver((entries) => {
    const now = performance.now();
    if (now - batchStart > 100) { batchStart = now; batchIndex = 0; }
    const visible = entries.filter((e) => e.isIntersecting);
    visible.forEach((e) => {
      const delay = initialBatch ? firstBatchDelay + batchIndex++ * 120 : batchIndex++ * 80;
      e.target.style.setProperty('--reveal-delay', `${delay}ms`);
      if (!initialBatch) e.target.classList.add('is-scroll-revealed');
      e.target.classList.add('is-revealed');
      observer.unobserve(e.target);
    });
    initialBatch = false; // the observer's first report is the page-load state, even if nothing was visible yet
  }, { threshold: 0.2 }); // start once a fifth of the block is on screen (the footer can always reach this)
  revealBlocks.forEach((el) => observer.observe(el));
}

// Password gate (workshop-locked.html). A light gate for a static site: it keeps casual visitors
// out, but anything published can still be found by someone determined. The answer is stored
// base64-encoded so it isn't sitting in plain text. Unlocks last until the tab is closed.
const PROJECT_PASSWORDS = { workshop: 'ZGVzaWdu' };
const gate = document.querySelector('[data-password-gate]');
if (gate) {
  const project = gate.dataset.passwordGate;
  const next = gate.dataset.next;
  const form = gate.querySelector('.lock__form');
  const field = gate.querySelector('.lock__field');
  const input = gate.querySelector('.lock__input');
  const error = gate.querySelector('.lock__error');
  const unlockKey = `unlocked:${project}`;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let ok = false;
    try { ok = btoa(input.value.trim()) === PROJECT_PASSWORDS[project]; } catch (err) {}
    if (ok) {
      try { sessionStorage.setItem(unlockKey, '1'); } catch (err) {}
      location.href = next;
      return;
    }
    error.textContent = 'That password isn’t right.';
    field.classList.remove('is-wrong');
    void field.offsetWidth; // restart the shake on repeated misses
    field.classList.add('is-wrong');
    input.value = '';
    input.focus();
  });
  input.addEventListener('input', () => { error.textContent = ''; });

  // "Reveal password" (under the form): the text blows apart into particles
  // that drift outward and fade, and "Password: …" fades in where it was.
  const reveal = gate.querySelector('.lock__reveal');
  const shown = gate.querySelector('.lock__password');
  if (reveal && shown) {
    let password = '';
    try { password = atob(PROJECT_PASSWORDS[project]); } catch (err) {}
    reveal.addEventListener('click', () => {
      if (!password || reveal.classList.contains('is-gone')) return;
      shown.innerHTML = `Password: <strong>${password}</strong>`;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) burst(reveal);
      reveal.classList.add('is-gone');
      reveal.setAttribute('aria-hidden', 'true');
      shown.classList.add('is-shown');
      input.focus({ preventScroll: true });
    });
  }
}

// Draws the pill (its current color and label) onto a canvas, then breaks it into 2px specks that
// fly outward from its center with a little upward drift, shrinking and fading over about a second.
function burst(el) {
  const wrap = el.parentElement;
  const r = el.getBoundingClientRect();
  const wr = wrap.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = r.width, h = r.height;

  // 1. the pill as an image, to sample colors from
  const src = document.createElement('canvas');
  src.width = Math.ceil(w * dpr); src.height = Math.ceil(h * dpr);
  const s = src.getContext('2d');
  s.scale(dpr, dpr);
  s.fillStyle = cs.backgroundColor;
  s.beginPath();
  if (s.roundRect) s.roundRect(0, 0, w, h, h / 2); else s.rect(0, 0, w, h);
  s.fill();
  s.fillStyle = cs.color;
  s.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  s.textAlign = 'center';
  s.textBaseline = 'middle';
  s.fillText(el.textContent.trim(), w / 2, h / 2 + 0.5);
  const data = s.getImageData(0, 0, src.width, src.height).data;

  // 2. the specks
  const step = 2;
  const parts = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (Math.floor(y * dpr) * src.width + Math.floor(x * dpr)) * 4;
      if (data[i + 3] < 128) continue;
      const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2);
      const ang = Math.atan2(dy * 1.6, dx) + (Math.random() - 0.5) * 0.9;
      const dist = 40 + Math.random() * 110 * (0.5 + Math.hypot(dx, dy) / 2);
      parts.push({
        x, y,
        tx: Math.cos(ang) * dist,
        ty: Math.sin(ang) * dist * 0.8 - 20 - Math.random() * 30,
        c: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
        delay: Math.random() * 180 + Math.abs(dx) * 60,
        life: 650 + Math.random() * 500,
      });
    }
  }

  // 3. a canvas over the pill with room around it for the specks to travel
  const pad = 170;
  const cv = document.createElement('canvas');
  cv.className = 'lock__burst';
  cv.width = Math.ceil((w + pad * 2) * dpr); cv.height = Math.ceil((h + pad * 2) * dpr);
  cv.style.width = `${w + pad * 2}px`; cv.style.height = `${h + pad * 2}px`;
  cv.style.left = `${r.left - wr.left - pad}px`; cv.style.top = `${r.top - wr.top - pad}px`;
  wrap.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);

  const start = performance.now();
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const frame = (now) => {
    const ms = now - start;
    ctx.clearRect(0, 0, w + pad * 2, h + pad * 2);
    let alive = 0;
    for (const p of parts) {
      const t = Math.min(Math.max((ms - p.delay) / p.life, 0), 1);
      if (t >= 1) continue;
      alive++;
      const e = ease(t);
      const size = step * (1 - t * 0.6);
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.c;
      ctx.fillRect(pad + p.x + p.tx * e, pad + p.y + p.ty * e, size, size);
    }
    if (alive) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

// Footer car (home page): the car rides the footer's road (the SVG path), wheels on the line and
// tilted to the slope. When it's fully on screen it drives left, up the hill toward the email; about
// 15px from the text it stops, rolls back down to where it started, and goes again. It switches
// frames every 40px travelled either way. Once scrolled completely out of view it resets.
const road = document.querySelector('.footer-road');
if (road) {
  const car = road.querySelector('.footer-car');
  const path = road.querySelector('path');
  const svg = road.querySelector('svg');
  const email = document.querySelector('.site-footer__email');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Figma frame: 1440 wide, footer from y 3019, 284 tall. The car starts with its rear wheel at x 1080.
  const FIGMA_W = 1440, FIGMA_TOP = 3019, FIGMA_H = 284, START_REAR_X = 1080;
  const REAR = [0.7925, 0.99], FRONT = [0.1196, 0.99]; // wheel contact points, as fractions of the car box
  // Top and front edge of the car drawing (fractions of the box), for measuring the gap to the text
  const OUTLINE = [[0, 0.689], [0.029, 0.579], [0.041, 0.496], [0.078, 0.408], [0.158, 0.395],
    [0.238, 0.386], [0.318, 0.364], [0.354, 0.246], [0.385, 0.162], [0.439, 0.127], [0.479, 0.035],
    [0.52, 0.009], [0.6, 0.07]];
  const TEXT_GAP = 15;     // stop this far from the email
  const EDGE_GAP = 16;     // ...or from the window's left edge (the gutter), whichever comes first
  const MAX_TILT = (20 * Math.PI) / 180; // ...or once the slope gets this steep (small screens squeeze the hill)
  const FLIP_EVERY = 40;   // px travelled per frame switch, so the wheels turn in step with the speed
  const UP_MS = 5000, DOWN_MS = 3000, REST_MS = 500;
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

  // The road as a polyline in the road box's px, with running length.
  let pts = [], lens = [], carW = 0, carH = 0, startLen = 0, stopLen = 0;
  const measure = () => {
    const kx = road.clientWidth / FIGMA_W, ky = svg.clientHeight / FIGMA_H;
    const total = path.getTotalLength();
    pts = []; lens = [];
    for (let i = 0, run = 0; i <= 1000; i++) {
      const p = path.getPointAtLength((total * i) / 1000);
      const q = [p.x * kx, (p.y - FIGMA_TOP) * ky];
      if (i) run += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]);
      pts.push(q); lens.push(run);
    }
    carW = car.offsetWidth; carH = car.offsetHeight;
    const startX = START_REAR_X * kx;
    startLen = lens[pts.findIndex((q) => q[0] >= startX)];
    stopLen = findStop();
  };
  const pointAt = (len) => {
    let i = lens.findIndex((l) => l >= len);
    if (i <= 0) return pts[Math.max(i, 0)];
    const t = (len - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
    return [pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1])];
  };
  // Rear wheel at `len` along the road; the front wheel is one wheelbase further on (to the left).
  const pose = (len) => {
    const rear = pointAt(len);
    const base = (REAR[0] - FRONT[0]) * carW;
    let fl = len - base, front = pointAt(fl);
    for (let k = 0; k < 4; k++) { // walk until the straight-line gap equals the wheelbase
      fl += Math.hypot(rear[0] - front[0], rear[1] - front[1]) - base;
      front = pointAt(fl);
    }
    const angle = Math.atan2(rear[1] - front[1], rear[0] - front[0]);
    return { rear, angle };
  };
  const place = (len) => {
    const { rear, angle } = pose(len);
    const lift = 1; // half the road's 2px stroke: tyres sit on top of the line
    car.style.transform = `translate(${rear[0]}px, ${rear[1] - lift}px) rotate(${angle}rad) ` +
      `translate(${-REAR[0] * carW}px, ${-REAR[1] * carH}px)`;
  };
  // Gap between the car's outline and the email (and the window's left edge), for the car at `len`.
  const gaps = (len) => {
    const { rear, angle } = pose(len);
    const r = road.getBoundingClientRect(), e = email.getBoundingClientRect();
    const box = [e.left - r.left, e.top - r.top, e.right - r.left, e.bottom - r.top];
    const cos = Math.cos(angle), sin = Math.sin(angle);
    let min = Infinity, left = Infinity;
    OUTLINE.forEach(([fx, fy]) => {
      const lx = (fx - REAR[0]) * carW, ly = (fy - REAR[1]) * carH;
      const x = rear[0] + lx * cos - ly * sin, y = rear[1] - 1 + lx * sin + ly * cos;
      const dx = Math.max(box[0] - x, 0, x - box[2]), dy = Math.max(box[1] - y, 0, y - box[3]);
      min = Math.min(min, Math.hypot(dx, dy));
      left = Math.min(left, x + r.left);
    });
    return { text: min, edge: left };
  };
  // Drive left in small steps until the car is TEXT_GAP from the email, EDGE_GAP from the window's
  // edge, tilted MAX_TILT, or out of road.
  const findStop = () => {
    const minLen = (REAR[0] - FRONT[0]) * carW + 20;
    let len = startLen;
    const clear = (l) => {
      const g = gaps(l);
      return g.text > TEXT_GAP && g.edge >= EDGE_GAP && pose(l).angle <= MAX_TILT;
    };
    while (len - 2 > minLen && clear(len - 2)) len -= 2;
    return len;
  };

  let raf = 0, timer = 0, running = false;
  const setFrame = (travelled) => car.classList.toggle('show-frame-2', Math.floor(travelled / FLIP_EVERY) % 2 === 1);
  const stop = () => { cancelAnimationFrame(raf); clearTimeout(timer); running = false; };
  const reset = () => { stop(); measure(); place(startLen); car.classList.remove('show-frame-2'); };
  // One leg of the trip: from `from` to `to` along the road over `ms`, then `then()`.
  const leg = (from, to, ms, travelledBefore, then) => {
    const begin = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - begin) / ms);
      const len = from + (to - from) * easeInOut(t);
      place(len);
      setFrame(travelledBefore + Math.abs(len - from));
      if (t < 1) raf = requestAnimationFrame(step);
      else then(travelledBefore + Math.abs(to - from));
    };
    raf = requestAnimationFrame(step);
  };
  const cycle = () => {
    measure();
    leg(startLen, stopLen, UP_MS, 0, (travelled) => {
      leg(stopLen, startLen, DOWN_MS, travelled, () => { timer = setTimeout(cycle, REST_MS); });
    });
  };

  const init = () => {
    reset();
    if (reduce) return;
    new IntersectionObserver((entries) => {
      const ratio = entries[entries.length - 1].intersectionRatio;
      if (ratio >= 0.99 && !running) {
        running = true;
        timer = setTimeout(cycle, 350); // let the footer's fade-in land first
      } else if (ratio === 0) {
        reset(); // fully out of view: back to the start for next time
      }
    }, { threshold: [0, 0.99] }).observe(car);
  };
  // the email's width (web font) decides where the car stops, so wait for fonts
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(init);
  addEventListener('resize', () => {
    const wasRunning = running;
    reset();
    if (wasRunning && !reduce) { running = true; timer = setTimeout(cycle, 350); }
  });
}

// Phone menu (Figma 579:20053). Opening: the three lines turn into the X, then About / Contact / Resume
// fade up one by one. Closing plays it backwards. Escape or the X closes it. Steps are timed here; the
// motion itself is in style.css (.mgate).
const mgate = document.querySelector('[data-mobile-gate]');
if (mgate) {
  const toggle = mgate.querySelector('.mgate__toggle');
  const menu = mgate.querySelector('.mgate__menu');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LINKS_IN_MS = still ? 0 : 250;  // links start once the X is mostly drawn
  const LINKS_OUT_MS = still ? 0 : 320; // last link finishes fading out
  let step = null;
  const setOpen = (open) => {
    clearTimeout(step);
    mgate.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('mgate-open', open); // no scrolling behind the menu
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) {
      menu.classList.remove('is-out');
      step = setTimeout(() => {
        menu.hidden = false;
        menu.classList.add('is-in');
      }, LINKS_IN_MS);
    } else {
      menu.classList.remove('is-in');
      menu.classList.add('is-out');
      step = setTimeout(() => {
        menu.hidden = true;
        menu.classList.remove('is-out');
      }, LINKS_OUT_MS);
    }
  };
  toggle.addEventListener('click', () => setOpen(!mgate.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) setOpen(false); }); // Work, on the home page itself
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mgate.classList.contains('is-open')) { setOpen(false); toggle.focus(); } });
}

// Header logo: on hover the SM turns into the snail (.sm-snail in style.css). Both marks are read from their own files and
// drawn in one SVG, so the artwork lives in one place; if either can't be read, the plain logo image simply stays.
(() => {
  const img = document.querySelector('.site-header__logo img');
  if (!img || !window.matchMedia('(hover: hover)').matches) return;
  const read = async (src) => {
    const r = await fetch(src);
    if (!r.ok) throw new Error(src);
    return [...new DOMParser().parseFromString(await r.text(), 'image/svg+xml').querySelectorAll('path')];
  };
  Promise.all([read(img.src), read(img.src.replace('logo-sm.svg', 'logo-snail.svg'))]).then(([sm, snail]) => {
    if (sm.length !== 2 || snail.length !== 6) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 35 26.8086');
    svg.setAttribute('class', 'sm-snail');
    svg.setAttribute('aria-hidden', 'true');
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', 'translate(-2 -6.6) scale(0.735)'); // the snail stands a little taller than the SM, on the same baseline
    const add = (to, path, name) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', path.getAttribute('d'));
      p.setAttribute('fill', path.getAttribute('fill'));
      p.setAttribute('class', `sm-snail__part sm-snail__${name}`);
      to.appendChild(p);
    };
    ['body', 'shell', 'horn', 'horn', 'eye', 'eye'].forEach((name, i) => add(g, snail[i], name));
    svg.appendChild(g);
    add(svg, sm[0], 's');
    add(svg, sm[1], 'm');
    img.replaceWith(svg);
  }).catch(() => {});
})();

// See more projects (every project page): the arrows (or a swipe) slide the row one tile at a time and
// stop at the ends; each arrow fades out when there's nothing more on its side.
document.querySelectorAll('[data-carousel]').forEach((carousel) => {
  const track = carousel.querySelector('.more__track');
  const viewport = carousel.querySelector('.more__viewport');
  const prev = carousel.querySelector('.more__arrow--prev');
  const next = carousel.querySelector('.more__arrow--next');
  const tiles = [...track.children];
  // Two tiles show at once on desktop, one on phones (see .more in style.css)
  const perView = () => (window.matchMedia('(max-width: 767px)').matches ? 1 : 2);
  let last = Math.max(0, tiles.length - perView());
  let index = 0;
  const show = () => {
    last = Math.max(0, tiles.length - perView());
    index = Math.min(index, last);
    track.style.transform = `translateX(${-tiles[index].offsetLeft}px)`;
    prev.classList.toggle('is-hidden', index === 0);
    next.classList.toggle('is-hidden', index === last);
  };
  prev.addEventListener('click', () => { if (index > 0) { index -= 1; show(); } });
  next.addEventListener('click', () => { if (index < last) { index += 1; show(); } });
  addEventListener('resize', show);
  // Swiping the row on a touch screen does the same as the arrows (a mostly sideways swipe of 40px+)
  let touchX = null, touchY = 0;
  viewport.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
  viewport.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0 && index < last) index += 1;
    else if (dx > 0 && index > 0) index -= 1;
    show();
  });
  // Tabbing onto a tile that's out of view slides it in (and undoes the browser's own scroll)
  track.addEventListener('focusin', (e) => {
    const i = tiles.indexOf(e.target.closest('.work-tile'));
    viewport.scrollLeft = 0;
    if (i < index || i > index + perView() - 1) { index = Math.min(i, last); show(); }
  });
  show();
});

// Magnifier (Workshop user flow, Bone Dry game logic): hovering shows a round lens that follows the cursor and shows that
// spot at 3x from a high-res copy, loaded on first hover. Mouse/trackpad only.
const ZOOM = 3;
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('[data-magnify]').forEach((box) => {
    const img = box.querySelector('img');
    const lens = box.querySelector('.magnify__lens');
    let loaded = false;
    const move = (e) => {
      const r = img.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      lens.style.left = `${x}px`;
      lens.style.top = `${y}px`;
      lens.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
      lens.style.backgroundPosition = `${lens.offsetWidth / 2 - x * ZOOM}px ${lens.offsetHeight / 2 - y * ZOOM}px`;
    };
    box.addEventListener('mouseenter', (e) => {
      if (!loaded) { lens.style.backgroundImage = `url("${box.dataset.magnify}")`; loaded = true; }
      move(e);
      box.classList.add('is-zooming');
    });
    box.addEventListener('mousemove', move);
    box.addEventListener('mouseleave', () => box.classList.remove('is-zooming'));
  });
}


// Phone-only videos (Luna's restacked collage tiles): nothing downloads on desktop; on phones they
// load and loop like the desktop collage (muted, inline). Reduced motion keeps the posters.
document.querySelectorAll('[data-phone-videos]').forEach((group) => {
  const phone = window.matchMedia('(max-width: 767px)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = () => {
    if (!phone.matches) return;
    group.querySelectorAll('video').forEach((v) => {
      if (v.dataset.poster && !v.poster) v.poster = v.dataset.poster;
      if (still) return;
      v.preload = 'auto';
      v.play().catch(() => {});
    });
  };
  start();
  phone.addEventListener('change', start);
});

// Home page: the header (the phone bar on phones) stays out of the way while you scroll down and slides
// back in at the top of the window as soon as you scroll up; at the very top it's just the normal header.
if (document.body.classList.contains('page-home')) {
  const bars = [document.querySelector('.site-header'), document.querySelector('.mgate')].filter(Boolean);
  let lastY = scrollY;
  const update = () => {
    const y = scrollY;
    const menuOpen = document.documentElement.classList.contains('mgate-open');
    bars.forEach((bar) => {
      bar.classList.toggle('is-stuck', y > 0);
      if (y <= bar.offsetHeight || menuOpen) bar.classList.remove('is-tucked');
      else if (y > lastY + 4) bar.classList.add('is-tucked');
      else if (y < lastY - 4) bar.classList.remove('is-tucked');
    });
    if (Math.abs(y - lastY) > 4) lastY = y;
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

// Whim case study (whim.html) ---------------------------------------------------------------
// Feature recordings play only while on screen; the stack-card row deals in; the pebble tab bar
// (Process 05) moves its green blob like the app: it stretches across to the new tab, then settles.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vids = document.querySelectorAll('video[data-inview-play]');
  if (vids.length) {
    const vo = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.preload = 'auto'; e.target.play().catch(() => {}); } else e.target.pause();
    }), { threshold: 0.35 });
    vids.forEach((v) => vo.observe(v));
  }
  document.querySelectorAll('[data-deal]').forEach((row) => {
    [...row.children].forEach((c, i) => c.style.setProperty('--i', i));
    const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { row.classList.add('is-dealt'); o.disconnect(); } }, { threshold: 0.35 });
    o.observe(row);
  });
  // The app's tab bar (Shell.tsx): two soft dots under a goo filter. Changing tabs, the front dot sets off first and
  // the back one follows 120ms later, so a waist stretches between them; each dot shrinks as it passes a neck.
  const bar = document.querySelector('[data-tabbar]');
  if (!bar) return;
  const tabs = [...bar.querySelectorAll('.wh-tab')];
  const dots = [...bar.querySelectorAll('.wh-tabbar__dot')];
  const STEP = 90, DOT_X = 7.5;
  const x = (i) => i * STEP + DOT_X;
  let cur = tabs.findIndex((t) => t.hasAttribute('aria-current'));
  let anims = [];
  const go = (to) => {
    if (to === cur) return;
    const from = cur; cur = to;
    tabs.forEach((t, k) => (k === to ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')));
    anims.forEach((a) => a.cancel());
    dots.forEach((d) => (d.style.transform = `translateX(${x(to)}px)`));
    if (reduce) return;
    const d = Math.abs(to - from);
    const at = (f) => x(from) + (x(to) - x(from)) * f;
    const frames = [{ offset: 0, transform: `translateX(${x(from)}px) scale(1)` }];
    for (let m = 0; m < d; m++) {
      const f = (m + 0.5) / d;
      frames.push({ offset: f, transform: `translateX(${at(f)}px) scale(0.42, 0.5)` });
      if (m < d - 1) frames.push({ offset: (m + 1) / d, transform: `translateX(${at((m + 1) / d)}px) scale(0.8)` });
    }
    frames.push({ offset: 1, transform: `translateX(${x(to)}px) scale(1)` });
    const timing = { duration: 380 + 120 * (d - 1), easing: 'cubic-bezier(0.55, 0, 0.3, 1)', fill: 'backwards' };
    anims = [dots[0].animate(frames, timing), dots[1].animate(frames, { ...timing, delay: 120 })];
  };
  let auto = 0, userTook = false, step = 0;
  const order = [2, 0, 1, 2, 1, 0];
  const startAuto = () => { if (!userTook && !auto && !reduce) auto = setInterval(() => go(order[step++ % order.length]), 1600); };
  const stopAuto = () => { clearInterval(auto); auto = 0; };
  tabs.forEach((t, i) => t.addEventListener('click', () => { userTook = true; stopAuto(); go(i); }));
  new IntersectionObserver((es) => (es[0].isIntersecting ? startAuto() : stopAuto()), { threshold: 0.6 }).observe(bar);
})();

// Whim crit notes: one at a time; the dots (tabs) switch, arrow keys move between them
(() => {
  const box = document.querySelector('[data-crits]');
  if (!box) return;
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const show = (i, focus) => {
    tabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      panels[k].hidden = !on;
      panels[k].classList.toggle('is-active', on);
    });
    if (focus) tabs[i].focus();
  };
  box.querySelectorAll('[data-crit-step]').forEach((b) => b.addEventListener('click', () => {
    const cur = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    show((cur + +b.dataset.critStep + tabs.length) % tabs.length);
  }));
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); show((i + d + tabs.length) % tabs.length, true); }
    });
  });
})();

// Whim word web: play the loop only while it is on screen.
(() => {
  const ww = document.querySelector('[data-ww]');
  if (!ww || !('IntersectionObserver' in window)) { ww && ww.classList.add('is-playing'); return; }
  new IntersectionObserver(([e]) => ww.classList.toggle('is-playing', e.isIntersecting), { threshold: 0.35 }).observe(ww);
})();

// Whim principle cards: while on screen, each card takes its hover look in turn; hovering a card
// stops the cycle (that card shows its own hover) and it picks up again from the next card after.
(() => {
  const grid = document.querySelector('.wh-principles');
  if (!grid || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cards = [...grid.querySelectorAll('.wh-card')];
  let i = -1, timer = null, inView = false, hovering = false;
  const clear = () => cards.forEach((c) => c.classList.remove('is-hot'));
  const step = () => { clear(); i = (i + 1) % cards.length; cards[i].classList.add('is-hot'); };
  const start = () => { if (timer || !inView || hovering) return; step(); timer = setInterval(step, 1800); };
  const stop = () => { clearInterval(timer); timer = null; };
  grid.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; hovering = true; stop(); clear(); });
  grid.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; hovering = false; start(); });
  cards.forEach((c, k) => c.addEventListener('pointerenter', () => { if (hovering) i = k; }));
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? start() : (stop(), clear()); }, { threshold: 0.5 }).observe(grid);
})();

// Whim shell loop: play only while on screen.
(() => {
  const sh = document.querySelector('[data-sh]');
  if (!sh) return;
  if (!('IntersectionObserver' in window)) { sh.classList.add('is-playing'); return; }
  new IntersectionObserver(([e]) => sh.classList.toggle('is-playing', e.isIntersecting), { threshold: 0.35 }).observe(sh);
})();

// Whim shell loop: the copied outline. Timed off the CSS loop (the outline-drawing animation), it appears over
// the plate, slides right, then each of its six corners moves onto the save button's hexagon while the corners
// round, the line fades and the inside fills green; the real button (with its bookmark) fades in on top.
(() => {
  const sh = document.querySelector('[data-sh]');
  const path = sh && sh.querySelector('.wh-sh__morph path');
  const clock = sh && sh.querySelector('.wh-sh__outline--on path');
  if (!path || !clock || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const T = 12000;
  // corners in order: top, upper left, lower left, bottom, lower right, upper right
  const plate = [[65, 3.72], [3.5, 30.72], [3.5, 158.72], [65, 185.72], [129.5, 163.22], [129.5, 23.22]].map(([x, y]) => [x + 93.5, y + 74.28]);
  const button = [[55, 0], [7.37, 27.5], [7.37, 82.5], [55, 110], [102.63, 82.5], [102.63, 27.5]].map(([x, y]) => [x + 519, y + 114]);
  const SLIDE = 422, ROUND = 13.75;
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const lerp = (a, b, p) => a + (b - a) * p;
  // corners use the button's own curve (a cubic whose handles sit 62% of the way to the corner), so the
  // shape the copy ends on is exactly the button's
  const K = 0.619;
  const shape = (pts, r) => {
    const n = pts.length; let d = '';
    const f = (v) => v.toFixed(2);
    pts.forEach((c, i) => {
      const p = pts[(i + n - 1) % n], q = pts[(i + 1) % n];
      const toward = (o, dist) => { const dx = o[0] - c[0], dy = o[1] - c[1], L = Math.hypot(dx, dy) || 1; return [c[0] + dx / L * dist, c[1] + dy / L * dist]; };
      const a = toward(p, r), b = toward(q, r), h1 = toward(p, r * (1 - K)), h2 = toward(q, r * (1 - K));
      d += (i ? 'L' : 'M') + f(a[0]) + ' ' + f(a[1]) + 'C' + f(h1[0]) + ' ' + f(h1[1]) + ' ' + f(h2[0]) + ' ' + f(h2[1]) + ' ' + f(b[0]) + ' ' + f(b[1]);
    });
    return d + 'Z';
  };
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeSoft = (p) => -(Math.cos(Math.PI * p) - 1) / 2;
  const frame = () => {
    requestAnimationFrame(frame);
    if (!sh.classList.contains('is-playing')) return;
    const anim = clock.getAnimations()[0];
    if (!anim || anim.currentTime == null) return;
    const t = (anim.currentTime % T) / T * 100;
    const show = seg(t, 21.7, 23) * (1 - seg(t, 49, 50.5));
    const slide = ease(seg(t, 23, 31.7));
    const raw = seg(t, 35, 46);
    const m = easeSoft(raw);                      // the corners travel on a soft, even curve
    const round = easeOut(Math.min(1, raw / 0.6)); // corners round early, so it never looks sharp at the end
    const fill = easeOut(Math.min(1, raw / 0.5));  // fills green in the first half
    const line = 1 - easeOut(Math.min(1, raw / 0.45)); // the white line is gone before it gets small
    const pts = plate.map(([x, y], i) => [lerp(x + SLIDE * slide, button[i][0], m), lerp(y, button[i][1], m)]);
    path.setAttribute('d', shape(pts, ROUND * round));
    path.style.opacity = show;
    path.style.fill = `rgb(187 210 155 / ${fill})`;
    path.style.stroke = `rgb(255 255 255 / ${line})`;
    path.style.strokeWidth = 7 * line + 0.01;
  };
  requestAnimationFrame(frame);
})();

/* Whim, phones: the side-scrolling strips (desktop -> phone, the five screens, the moodboard, the stack evolution)
   drift slowly on their own, back and forth, while on screen. A touch, drag or wheel takes over; the drift
   picks up again from wherever the user left it a few seconds later. */
(() => {
  const strips = document.querySelectorAll('.wh-pan, .wh-evo');
  if (!strips.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const phone = window.matchMedia('(max-width: 767px)');
  const SPEED = 22, HOLD = 1200, IDLE = 2500;
  strips.forEach((el) => {
    let pos = 0, dir = 1, last = 0, visible = false, userUntil = 0, holdUntil = 0, set = -1, raf = 0;
    const user = (ms = IDLE) => { userUntil = performance.now() + ms; el.classList.remove('is-drifting'); };
    ['pointerdown', 'touchstart', 'wheel'].forEach((t) => el.addEventListener(t, () => user(60000), { passive: true }));
    ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach((t) => el.addEventListener(t, () => user(), { passive: true }));
    el.addEventListener('wheel', () => { clearTimeout(el._w); el._w = setTimeout(() => user(), 150); }, { passive: true });
    el.addEventListener('scroll', () => {
      if (Math.abs(el.scrollLeft - set) > 2) { pos = el.scrollLeft; if (userUntil < performance.now() + IDLE) user(); }
    }, { passive: true });
    const tick = (now) => {
      raf = 0;
      if (!visible || !phone.matches) return;
      const dt = last ? Math.min(now - last, 64) : 0; last = now;
      const max = el.scrollWidth - el.clientWidth;
      if (max > 4 && now > userUntil && now > holdUntil) {
        el.classList.add('is-drifting');
        pos += dir * SPEED * dt / 1000;
        if (pos >= max) { pos = max; dir = -1; holdUntil = now + HOLD; }
        else if (pos <= 0) { pos = 0; dir = 1; holdUntil = now + HOLD; }
        el.scrollLeft = pos; set = el.scrollLeft;
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf && visible && phone.matches) { last = 0; raf = requestAnimationFrame(tick); } };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }, { threshold: 0.3 }).observe(el);
    phone.addEventListener('change', start);
  });
})();

// Play page sphere (play.html, Figma 836:11105) — PROTOTYPE. Drawn with WebGL (three.js, loaded
// from jsDelivr on this page only) so every piece is a curved patch of the ball's surface that bends
// with it, not a flat card. The pieces sit in rows like lines of latitude: every tile in a row is the
// same height, each keeps its real proportions, and rows are packed with one even gap. The <ul> of
// images/videos in the page is the source list; it stays hidden and feeds the textures (a repeated
// video shares one texture, so it decodes once). The ball spins slowly on its own; dragging turns it,
// and on release it keeps the flick's momentum and eases back into its own spin.
(() => {
  const sphere = document.querySelector('[data-sphere]');
  if (!sphere) return;
  const list = sphere.querySelector('.sphere__ball');
  // Each <li> holds an <img> or <video>, or is an empty placeholder with data-ratio (width / height)
  // that draws as a gray tile until the real piece is added.
  const pool = [...list.children].map((li) => li.querySelector('img, video') || { placeholder: true, ratio: parseFloat(li.dataset.ratio) || 1 });
  const ROWS = 9;       // rows from pole to pole
  const SPAN = 68;      // row centers run −68°…68°; the cramped rows right at the poles are left out
  const GAP = 10;       // px between tiles, along a row and between rows
  const RADIUS = 6;     // px, tile corners
  const TILT = 0.17;    // radians: the ball leans its top slightly toward you

  const ratioOf = (m) => new Promise((done) => {
    if (m.placeholder) { done(m.ratio); return; }
    const read = () => {
      const w = m.naturalWidth || m.videoWidth, h = m.naturalHeight || m.videoHeight;
      done(w && h ? w / h : 1);
    };
    if ((m.tagName === 'IMG' && m.complete && m.naturalWidth) || (m.tagName === 'VIDEO' && m.readyState >= 1)) read();
    else { m.addEventListener(m.tagName === 'IMG' ? 'load' : 'loadedmetadata', read, { once: true }); m.addEventListener('error', () => done(1), { once: true }); setTimeout(read, 4000); }
  });

  Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'), Promise.all(pool.map(ratioOf))])
    .then(([THREE, ratios]) => start(THREE, ratios))
    .catch(() => sphere.classList.add('is-unsupported'));

  function start(THREE, ratios) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // The canvas covers the whole window (so the unfolded wall has room); the camera's view offset
    // keeps the ball drawn exactly over the .sphere box while it's closed.
    const canvas = renderer.domElement;
    canvas.className = 'sphere__canvas';
    document.body.appendChild(canvas);
    const backdrop = document.createElement('div');
    backdrop.className = 'sphere__backdrop';
    document.body.appendChild(backdrop);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'sphere__close';
    close.textContent = 'CLOSE';
    document.body.appendChild(close);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 30);
    const D0 = 3.9; // camera distance while it's a ball
    const ball = new THREE.Group();
    scene.add(ball);
    const loader = new THREE.TextureLoader();
    const blank = new THREE.DataTexture(new Uint8Array([224, 224, 224, 255]), 1, 1); // the Figma placeholder gray, #e0e0e0
    blank.colorSpace = THREE.SRGBColorSpace;
    blank.needsUpdate = true;
    const textures = pool.map((m) => {
      if (m.placeholder) return blank;
      const t = m.tagName === 'VIDEO' ? new THREE.VideoTexture(m) : loader.load(m.currentSrc || m.src);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      if (m.tagName === 'VIDEO') m.play().catch(() => {});
      return t;
    });

    // Shared by every tile: how far unfolded (0 ball → 1 flat), which piece is centered, and the
    // ball's rotation undone, so the flat wall always faces the camera.
    const shared = {
      uMorph: { value: 0 }, uPhiSel: { value: 0 }, uLatSel: { value: 0 },
      uInvRot: { value: new THREE.Matrix3() },
    };
    const vertex = `
      #define PI 3.141592653589793
      uniform float uMorph; uniform float uPhiSel; uniform float uLatSel; uniform mat3 uInvRot;
      uniform float uPhiC; uniform float uLatRow;
      varying vec2 vUv; varying float vFacing;
      float wrapA(float a) { return mod(a + PI, 2.0 * PI) - PI; }
      void main() {
        vUv = uv;
        vec3 p = position;
        // Where this point lands on the flat wall: its row unrolled to the row's true length,
        // centered on the selected piece.
        float theta = acos(clamp(p.y, -1.0, 1.0));
        float phi = atan(p.z, -p.x);
        float fx = (wrapA(uPhiC - uPhiSel) + wrapA(phi - uPhiC)) * cos(uLatRow);
        float fy = (PI * 0.5 - theta) - uLatSel;
        vec3 flatP = uInvRot * vec3(fx, fy, 1.0);
        vec3 pos = mix(p, flatP, uMorph);
        vec3 n = normalize(normalMatrix * normalize(mix(normal, uInvRot * vec3(0.0, 0.0, 1.0), uMorph)));
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vFacing = dot(n, normalize(-mv.xyz));
        gl_Position = projectionMatrix * mv;
      }`;
    const fragment = `
      uniform sampler2D map; uniform vec2 uSize; uniform float uRadius; uniform vec4 uCrop;
      uniform float uMorph; uniform float uSel;
      varying vec2 vUv; varying float vFacing;
      void main() {
        vec2 p = (vUv - 0.5) * uSize;
        vec2 q = abs(p) - (uSize * 0.5 - uRadius);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
        float edge = clamp(0.5 - d, 0.0, 1.0);
        if (edge <= 0.0) discard;
        vec4 c = texture2D(map, vUv * uCrop.xy + uCrop.zw);
        float onBall = 0.35 + 0.65 * smoothstep(0.0, 0.55, vFacing);
        float onWall = mix(0.4, 1.0, uSel);           // the open piece stays bright, the rest dim
        gl_FragColor = vec4(c.rgb, edge * mix(onBall, onWall, uMorph));
        #include <colorspace_fragment>
      }`;

    let tiles = []; // { mesh, phiC, latRow, wU, hU }
    let pxPerUnit = 1;
    const layout = () => {
      const size = sphere.clientWidth;
      pxPerUnit = size / 2;
      ball.clear();
      tiles = [];
      const step = (2 * SPAN) / (ROWS - 1) * Math.PI / 180;
      const gapA = GAP / pxPerUnit;
      const rowH = (step - gapA) * pxPerUnit;
      const widthOf = (i) => rowH * Math.min(Math.max(ratios[i], 0.45), 2.4);
      const queue = [];
      for (let r = 0; r < ROWS; r++) {
        const lat = (-SPAN * Math.PI / 180) + r * step;
        const ringPx = 2 * Math.PI * pxPerUnit * Math.cos(lat);
        const row = [];
        let used = 0;
        while (row.length < 80) {
          while (queue.length < pool.length * 2) queue.push(...pool.map((_, k) => k));
          const k = queue.slice(0, 14).findIndex((i) => widthOf(i) <= ringPx - used - GAP);
          if (k < 0) break;
          const [i] = queue.splice(k, 1);
          row.push({ i, w: widthOf(i) }); used += widthOf(i) + GAP;
        }
        const gap = row.length ? (ringPx - row.reduce((s, t) => s + t.w, 0)) / row.length : 0;
        let along = (r % 2) * 40;
        const thetaStart = Math.PI / 2 - lat - (step - gapA) / 2;
        for (const { i, w } of row) {
          const phiLen = (w / ringPx) * Math.PI * 2;
          const phiStart = (along / ringPx) * Math.PI * 2;
          const geo = new THREE.SphereGeometry(1, Math.max(8, Math.ceil(phiLen / 0.04)), 10, phiStart, phiLen, thetaStart, step - gapA);
          const tileRatio = w / rowH, imgRatio = ratios[i];
          const crop = imgRatio > tileRatio
            ? new THREE.Vector4(tileRatio / imgRatio, 1, (1 - tileRatio / imgRatio) / 2, 0)
            : new THREE.Vector4(1, imgRatio / tileRatio, 0, (1 - imgRatio / tileRatio) / 2);
          const mat = new THREE.ShaderMaterial({
            uniforms: {
              ...shared,
              map: { value: textures[i] }, uSize: { value: new THREE.Vector2(w, rowH) }, uRadius: { value: RADIUS },
              uCrop: { value: crop }, uPhiC: { value: phiStart + phiLen / 2 }, uLatRow: { value: lat }, uSel: { value: 0 },
            },
            vertexShader: vertex, fragmentShader: fragment, transparent: true, side: THREE.FrontSide,
          });
          const mesh = new THREE.Mesh(geo, mat);
          ball.add(mesh);
          tiles.push({ mesh, phiC: phiStart + phiLen / 2, latRow: lat, wU: w / pxPerUnit, hU: rowH / pxPerUnit });
          along += w + gap;
        }
      }
    };

    // Camera: sized so the ball (radius 1, at distance D0) exactly fills the .sphere box.
    let W = 1, H = 1, tanHalf = 0.38;
    const view = { cx: 0, cy: 0 }; // where the scene's center sits on screen, in px
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      renderer.setSize(W, H);
      camera.aspect = W / H;
      const box = sphere.clientWidth;
      tanHalf = (H * Math.tan(Math.asin(1 / D0)) * 1.01) / box;
      camera.fov = 2 * Math.atan(tanHalf) * 180 / Math.PI;
      camera.updateProjectionMatrix();
    };
    layout();
    resize();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!open) { layout(); resize(); } }, 150); });

    // State: spin and drag while closed; unfold, zoom and pan while open.
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const AUTO = reduce ? 0 : 0.0021;
    const K = 0.005;
    let rx = TILT, ry = 0, vx = 0, vy = AUTO;
    let open = false, anim = null, sel = null;
    const cam = new THREE.Vector3(0, 0, D0);
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const animate = (ms, step, done) => {
      const t0 = performance.now();
      anim = (now) => {
        const t = Math.min((now - t0) / (reduce ? 1 : ms), 1);
        step(ease(t));
        if (t >= 1) { anim = null; done && done(); }
      };
    };
    const flatOf = (t) => {
      const wrap = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      return new THREE.Vector2(wrap(t.phiC - shared.uPhiSel.value) * Math.cos(t.latRow), t.latRow - shared.uLatSel.value);
    };
    const zoomFor = (t) => {
      // Fill about 62% of the window's height, or 80% of its width for wide pieces.
      const fit = Math.max(t.hU / 0.62, (t.wU / 0.8) * (H / W));
      return 1 + fit / (2 * tanHalf);
    };
    const highlight = (t) => tiles.forEach((x) => { x.mesh.material.uniforms.uSel.value = x === t ? 1 : 0; });

    const openTile = (t) => {
      open = true; sel = t;
      document.documentElement.classList.add('sphere-open');
      // 1. turn the ball so the piece faces you, 2. unroll the surface and zoom in on it.
      let targetY = Math.PI / 2 - t.phiC;
      targetY += Math.round((ry - targetY) / (2 * Math.PI)) * 2 * Math.PI;
      const fromX = rx, fromY = ry;
      highlight(t);
      animate(450, (e) => { rx = fromX + (t.latRow - fromX) * e; ry = fromY + (targetY - fromY) * e; }, () => {
        shared.uPhiSel.value = t.phiC; shared.uLatSel.value = t.latRow;
        const z = zoomFor(t);
        const c0 = view.cx, c1 = view.cy;
        animate(1000, (e) => {
          shared.uMorph.value = e;
          cam.set(0, 0, D0 + (z - D0) * e);
          view.cx = c0 + (W / 2 - c0) * e; view.cy = c1 + (H / 2 - c1) * e;
        });
      });
    };
    const panTo = (t) => {
      sel = t; highlight(t);
      const f = flatOf(t), z = zoomFor(t), from = cam.clone();
      animate(650, (e) => cam.set(from.x + (f.x - from.x) * e, from.y + (f.y - from.y) * e, from.z + (z - from.z) * e));
    };
    const fold = () => {
      if (!open || anim) return;
      const from = cam.clone();
      const box = sphere.getBoundingClientRect();
      const tx = box.left + box.width / 2, ty = box.top + box.height / 2, c0 = view.cx, c1 = view.cy;
      animate(900, (e) => {
        shared.uMorph.value = 1 - e;
        cam.set(from.x * (1 - e), from.y * (1 - e), from.z + (D0 - from.z) * e);
        view.cx = c0 + (tx - c0) * e; view.cy = c1 + (ty - c1) * e;
      }, () => {
        open = false; sel = null; highlight(null); vx = 0; vy = AUTO;
        document.documentElement.classList.remove('sphere-open');
      });
    };
    close.addEventListener('click', fold);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') fold(); });

    // Pointer: a drag turns the ball; a click (barely moved) opens, pans to, or closes a piece.
    const ray = new THREE.Raycaster();
    const pick = (e) => {
      ray.setFromCamera(new THREE.Vector2((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1), camera);
      const hit = ray.intersectObjects(ball.children, false)[0];
      return hit ? tiles.find((t) => t.mesh === hit.object) : null;
    };
    let down = null, dragging = false, lastX = 0, lastY = 0, lastT = 0;
    window.addEventListener('pointerdown', (e) => {
      if (anim || e.target === close) return;
      if (!open && !sphere.contains(e.target)) return;
      down = { x: e.clientX, y: e.clientY };
      lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
      if (!open) { dragging = true; vx = 0; vy = 0; sphere.classList.add('is-dragging'); }
    });
    window.addEventListener('pointermove', (e) => {
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        const now = performance.now(), dt = Math.max(now - lastT, 1);
        ry += dx * K; rx += dy * K;
        vy = dx * K * (16 / dt); vx = dy * K * (16 / dt);
        lastX = e.clientX; lastY = e.clientY; lastT = now;
      } else if (!anim && e.pointerType === 'mouse') {
        const over = (open || sphere.contains(e.target)) && pick(e);
        document.documentElement.classList.toggle('sphere-hover', !!over);
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (dragging) { dragging = false; sphere.classList.remove('is-dragging'); }
      if (moved > 6 || anim) return;
      const t = pick(e);
      if (!open) { if (t) { vx = 0; vy = 0; openTile(t); } }
      else if (t && t !== sel) panTo(t);
      else fold();
    });
    window.addEventListener('pointercancel', () => { down = null; dragging = false; sphere.classList.remove('is-dragging'); });

    const rot = new THREE.Matrix4();
    renderer.setAnimationLoop((now) => {
      if (anim) anim(now);
      else if (!open && !dragging) {
        vx *= 0.95;
        vy = AUTO + (vy - AUTO) * 0.95;
        rx += vx; ry += vy;
        rx += (TILT - rx) * 0.01;
      }
      ball.rotation.set(rx, ry, 0, 'XYZ');
      ball.updateMatrix();
      shared.uInvRot.value.setFromMatrix4(rot.copy(ball.matrix).invert());
      if (!open) {
        const box = sphere.getBoundingClientRect();
        view.cx = box.left + box.width / 2; view.cy = box.top + box.height / 2;
      }
      // Shift the picture so the scene's center lands at view.cx/cy.
      camera.setViewOffset(W, H, W / 2 - view.cx, H / 2 - view.cy, W, H);
      camera.position.copy(cam);
      renderer.render(scene, camera);
    });
  }
})();

// Play page "messy desk" (play.html) — PROTOTYPE. Pieces lie scattered and tilted on the desk;
// drag one to move it (it comes to the top), click (or Enter) to pick it up: it straightens and
// grows in the middle of the window. Click again, the backdrop, CLOSE or Esc puts it back.
(function () {
  const desk = document.querySelector('[data-desk]');
  if (!desk) return;
  const pieces = Array.from(desk.querySelectorAll('.desk__piece'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = window.matchMedia('(max-width: 767px)');

  // Same scatter on every visit (seeded random)
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function ratioOf(p) {
    if (p.dataset.ratio) return parseFloat(p.dataset.ratio) || 1;
    const m = p.querySelector('img, video');
    if (m && m.naturalWidth) return m.naturalWidth / m.naturalHeight;
    if (m && m.videoWidth) return m.videoWidth / m.videoHeight;
    return 1;
  }

  // Jittered grid so the pile covers the desk evenly but doesn't look like a grid
  function scatter() {
    const rand = rng(7);
    const W = desk.clientWidth, H = desk.clientHeight;
    const k = parseFloat(getComputedStyle(desk).getPropertyValue('--k')) || 1;
    const n = pieces.length;
    const cols = Math.max(1, Math.round(Math.sqrt(n * W / H)));
    const rows = Math.ceil(n / cols);
    const cells = Array.from({ length: cols * rows }, (_, i) => i);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    pieces.forEach((p, i) => {
      const ratio = ratioOf(p);
      const base = 12.5 + rand() * 5; // longest side, % of desk width
      const w = ratio >= 1 ? base : base * ratio * 1.1;
      const c = cells[i] % cols, r = Math.floor(cells[i] / cols);
      let x = (c + 0.5 + (rand() - 0.5) * 0.7) / cols * 100;
      let y = (r + 0.5 + (rand() - 0.5) * 0.7) / rows * 100;
      const hw = w * k / 2, hh = (w * k / ratio) * (W / H) / 2;
      x = Math.min(100 - hw, Math.max(hw, x));
      y = Math.min(100 - hh, Math.max(hh, y));
      p.style.setProperty('--ratio', ratio);
      p.style.setProperty('--w', w.toFixed(2));
      p.style.setProperty('--x', x.toFixed(2));
      p.style.setProperty('--y', y.toFixed(2));
      p.style.setProperty('--r', ((rand() - 0.5) * 18).toFixed(1));
      p.style.zIndex = i + 1;
    });
  }
  let z = pieces.length;

  // Real images/videos: re-scatter once their shapes are known
  pieces.forEach(p => {
    const m = p.querySelector('img, video');
    if (!m || p.dataset.ratio) return;
    m.addEventListener(m.tagName === 'IMG' ? 'load' : 'loadedmetadata', scatter, { once: true });
  });

  scatter();
  // Scatter-in: pieces settle onto the desk one after another
  if (!reduce) pieces.forEach((p, i) => { p.style.transitionDelay = (i * 30) + 'ms'; });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    desk.classList.add('is-ready');
    setTimeout(() => pieces.forEach(p => { p.style.transitionDelay = ''; }), pieces.length * 30 + 600);
  }));
  phone.addEventListener('change', () => { closePiece(true); scatter(); });

  // Picked-up view
  const backdrop = document.createElement('div');
  backdrop.className = 'desk__backdrop';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button'; closeBtn.className = 'desk__close'; closeBtn.textContent = 'CLOSE';
  const panel = document.createElement('div');
  panel.className = 'desk__panel';
  panel.setAttribute('aria-live', 'polite');
  panel.innerHTML = '<h2 class="desk__title"></h2><p class="desk__desc"></p><ul class="desk__tags"></ul>';
  desk.append(backdrop, panel, closeBtn);
  let open = null;

  // Desktop: piece on the left of the content column, details on the right.
  // Phones: piece on top, details below it.
  function openPiece(p) {
    const d = desk.getBoundingClientRect();
    const cx = d.left + parseFloat(p.style.getPropertyValue('--x')) / 100 * d.width;
    const cy = d.top + parseFloat(p.style.getPropertyValue('--y')) / 100 * d.height;
    const vw = window.innerWidth, vh = window.innerHeight;
    const W = Math.min(1022, vw - 2 * (phone.matches ? Math.max(20, vw * 0.13141) : 16));
    const L = (vw - W) / 2;
    const ow = p.offsetWidth, oh = p.offsetHeight;
    let tx, ty, s;
    if (phone.matches) {
      s = Math.min(W / ow, 0.46 * vh / oh);
      tx = vw / 2; ty = 88 + oh * s / 2;
      Object.assign(panel.style, { left: L + 'px', width: W + 'px', top: (88 + oh * s + 28) + 'px' });
    } else {
      s = Math.min(0.56 * W / ow, 0.76 * vh / oh);
      tx = L + 0.28 * W; ty = vh / 2;
      panel.style.width = (0.36 * W) + 'px';
      panel.style.left = (L + 0.64 * W) + 'px';
      panel.style.top = '';
    }
    panel.querySelector('.desk__title').textContent = p.dataset.title || '';
    panel.querySelector('.desk__desc').textContent = p.dataset.desc || '';
    panel.querySelector('.desk__tags').innerHTML = '';
    (p.dataset.tags || '').split(',').map(t => t.trim()).filter(Boolean).forEach(t => {
      const li = document.createElement('li'); li.textContent = t; panel.querySelector('.desk__tags').append(li);
    });
    p.style.setProperty('--dx', (tx - cx).toFixed(1));
    p.style.setProperty('--dy', (ty - cy).toFixed(1));
    p.style.setProperty('--s', s.toFixed(3));
    p.style.zIndex = ++z;
    p.classList.add('is-open');
    document.documentElement.classList.add('desk-open');
    if (!phone.matches) {
      // Center the details on the window's middle once their height is known
      panel.style.top = (vh / 2 - panel.offsetHeight / 2) + 'px';
    }
    open = p;
  }
  function closePiece(now) {
    if (!open) return;
    const p = open; open = null;
    p.classList.remove('is-open');
    document.documentElement.classList.remove('desk-open');
    if (now) return;
    p.classList.add('is-closing');
    setTimeout(() => p.classList.remove('is-closing'), 520);
  }
  backdrop.addEventListener('click', () => closePiece());
  closeBtn.addEventListener('click', () => closePiece());
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePiece(); });
  window.addEventListener('resize', () => closePiece(true));

  // Drag / click
  pieces.forEach(p => {
    let start = null, held = false;
    p.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      if (open) { if (open === p) closePiece(); return; }
      e.preventDefault();
      start = { px: e.clientX, py: e.clientY, x: parseFloat(p.style.getPropertyValue('--x')), y: parseFloat(p.style.getPropertyValue('--y')) };
      held = false;
      p.setPointerCapture(e.pointerId);
    });
    p.addEventListener('pointermove', e => {
      if (!start) return;
      const dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (!held && Math.hypot(dx, dy) < 5) return;
      if (!held) { held = true; p.classList.add('is-held'); p.style.zIndex = ++z; }
      const x = Math.min(100, Math.max(0, start.x + dx / desk.clientWidth * 100));
      const y = Math.min(100, Math.max(0, start.y + dy / desk.clientHeight * 100));
      p.style.setProperty('--x', x.toFixed(2));
      p.style.setProperty('--y', y.toFixed(2));
    });
    const end = () => {
      if (!start) return;
      start = null;
      if (held) { p.classList.remove('is-held'); held = false; }
      else openPiece(p);
    };
    p.addEventListener('pointerup', end);
    p.addEventListener('pointercancel', () => { start = null; held = false; p.classList.remove('is-held'); });
    p.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (open === p) closePiece(); else if (!open) openPiece(p);
    });
  });
})();

// Play page "infinite canvas" (play.html) — PROTOTYPE. The pieces are laid out in loose columns,
// repeated to fill the board, and wrapped around as you drag or scroll, so the board never ends.
// Click a piece (without dragging) to see it up close; click anywhere, CLOSE or Esc to put it back.
(function () {
  const board = document.querySelector('[data-canvas]');
  if (!board) return;
  const phone = window.matchMedia('(max-width: 767px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sources = Array.from(board.querySelectorAll('.canvas__source > li')).map(li => {
    const m = li.querySelector('img, video');
    let ratio = parseFloat(li.dataset.ratio);
    if (!ratio && m && m.naturalWidth) ratio = m.naturalWidth / m.naturalHeight;
    const title = li.dataset.title || '', tags = li.dataset.tags || '';
    return { li, ratio: Math.min(2.2, Math.max(0.42, ratio || 1)), title, tags, groups: groupsOf(title, tags, (li.querySelector('img') || {}).alt || '') };
  });
  if (!sources.length) return;

  // Rough "kinds" of piece, so similar ones aren't placed next to each other (a piece can be several kinds;
  // two pieces clash if they share any). Also groups pieces of one project by the first word of the title.
  function groupsOf(title, tags, alt) {
    const t = (title + ' ' + tags).toLowerCase(), g = [];
    if (/self-portrait/i.test(alt)) g.push('portrait'); // e.g. the sketch titled just "Illustration"
    const kinds = {
      apparel: /apparel|patch|socks|hat|sweatshirt|world series/,
      paint: /painting|mural/,
      portrait: /portrait/,
      drawing: /illustration|drawing|sketch/,
      editorial: /magazine|editorial|book/,
      poster: /poster|collage/,
      brand: /branding|personal brand|brand mascot|packaging|typeface|icon design|logo/,
      app: /app concept/,
      sports: /sports|soccer|olympic|commitment|world cup|baseball/
    };
    for (const k in kinds) if (kinds[k].test(t)) g.push(k);
    g.push('title:' + title.toLowerCase().split(/[\s,]+/)[0]);
    return g;
  }
  const clash = (a, b) => a === b || a.groups.some(g => b.groups.includes(g));
  const mod = (a, n) => ((a % n) + n) % n;

  // If an image fails to load (a dropped request), try it again a couple of times instead of showing a broken icon
  board.addEventListener('error', e => {
    const img = e.target;
    if (img.tagName !== 'IMG') return;
    const n = +(img.dataset.retry || 0);
    if (n >= 3) return;
    img.dataset.retry = n + 1;
    const src = img.getAttribute('src').split('?')[0];
    setTimeout(() => { img.src = src + '?r=' + (n + 1); }, 400 * (n + 1));
  }, true);

  let cols = [], PW = 0, CW = 0, GAP = 0, maxH = 0;
  let offX = 0, offY = 0, vx = 0, vy = 0, first = true;
  // Zoom: pieces are laid out in "board" units and drawn at z× (pinch on a trackpad or touch screen, or
  // Ctrl/⌘ + scroll). The board is built big enough for the furthest zoom-out, so it never runs short.
  const ZMIN = 0.5, ZMAX = 2;
  let z = 1;

  function build() {
    board.querySelectorAll('.canvas__piece').forEach(el => el.remove());
    const W = board.clientWidth / ZMIN, H = board.clientHeight / ZMIN;
    CW = phone.matches ? 112 : 180; GAP = phone.matches ? 16 : 24;
    maxH = CW / 0.42;
    const C = Math.ceil(W / (CW + GAP)) + 2;
    PW = C * (CW + GAP);
    const n = sources.length;
    const used = new Array(n).fill(0);
    cols = [];
    for (let c = 0; c < C; c++) {
      const col = { items: [], h: 0, shift: (c % 2) * CW * 0.55 + ((c * 37) % 23) };
      let j = 0;
      while (col.h < H + maxH * 2 || j < 2) {
        // Pick the least-used piece that doesn't clash with the two above it, or with the pieces beside it in
        // the column to the left (and, for the last column, the first one, since the board wraps around).
        const neighbors = col.items.slice(-2).map(it => it.el._src);
        const side = [cols[c - 1], c === C - 1 ? cols[0] : null].filter(Boolean);
        let pick = -1;
        for (let k = 0; k < n; k++) {
          const i = (c * 7 + j * 3 + k) % n, cand = sources[i];
          const top = col.h + col.shift, bottom = top + CW / cand.ratio;
          const beside = [], nearby = [];
          side.forEach(sc => sc.items.forEach(it => {
            const y = it.y + sc.shift, yb = y + it.el.offsetHeight;
            if (yb > top - GAP && y < bottom + GAP) beside.push(it.el._src);
          }));
          // the same piece shouldn't repeat close by: two columns either way, well above and below
          [cols[c - 1], cols[c - 2], c >= C - 2 ? cols[0] : null, c === C - 1 ? cols[1] : null].filter(Boolean).forEach(sc => sc.items.forEach(it => {
            const y = it.y + sc.shift, yb = y + it.el.offsetHeight;
            if (yb > top - maxH * 1.5 && y < bottom + maxH * 1.5) nearby.push(it.el._src);
          }));
          if (neighbors.concat(beside).some(o => clash(cand, o)) || nearby.includes(cand)) continue;
          if (col.items.some(it => it.el._src === cand)) continue;
          if (pick < 0 || used[i] < used[pick]) pick = i;
        }
        if (pick < 0) pick = (c * 7 + j * 3) % n;
        used[pick]++;
        const src = sources[pick];
        const h = CW / src.ratio;
        const el = document.createElement('div');
        el.className = 'canvas__piece';
        el.style.width = CW + 'px'; el.style.height = h + 'px';
        el.innerHTML = '<div class="canvas__inner">' + src.li.innerHTML + '</div>';
        el._src = src;
        board.appendChild(el);
        col.items.push({ el, y: col.h });
        col.h += h + GAP;
        j++;
      }
      cols.push(col);
    }
    const opening = first;
    if (first) { offX = (board.clientWidth - PW) / 2 + (CW + GAP); offY = -maxH * 0.6; first = false; }
    render();
    // Opening: the pieces drop softly into place, top-left first, with a little randomness
    if (opening && !reduce) {
      const bw = board.clientWidth, bh = board.clientHeight;
      board.querySelectorAll('.canvas__piece').forEach(el => {
        const r = el.getBoundingClientRect(), b = board.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (r.left - b.left) / bw)), y = Math.max(0, Math.min(1, (r.top - b.top) / bh));
        const inner = el.firstElementChild;
        inner.style.animationDelay = (x * 0.25 + y * 0.45 + Math.random() * 0.15).toFixed(3) + 's';
        el.classList.add('is-dropping');
        inner.addEventListener('animationend', e => { if (e.target !== inner) return; el.classList.remove('is-dropping'); inner.style.animationDelay = ''; });
      });
    }
  }

  function render() {
    cols.forEach((col, c) => {
      const x = mod(c * (CW + GAP) + offX, PW) - (CW + GAP);
      col.items.forEach(it => {
        const y = mod(it.y + col.shift + offY, col.h) - maxH;
        it.el.style.transform = 'translate3d(' + (x * z).toFixed(1) + 'px,' + (y * z).toFixed(1) + 'px,0) scale(' + z.toFixed(4) + ')';
      });
    });
  }

  // Drag with momentum; wheel / trackpad pans too
  let drag = null, raf = 0;
  function glide() {
    if (drag || (Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05)) { raf = 0; return; }
    offX += vx; offY += vy; vx *= 0.94; vy *= 0.94;
    render();
    raf = requestAnimationFrame(glide);
  }
  board.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, target: e.target.closest('.canvas__piece') };
    vx = vy = 0;
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
    if (!drag.moved) { drag.moved = true; board.classList.add('is-dragging'); }
    const now = performance.now(), dt = Math.max(1, now - drag.t);
    vx = dx / z / dt * 16; vy = dy / z / dt * 16;
    offX += dx / z; offY += dy / z;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    render();
  });
  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    board.classList.remove('is-dragging');
    if (!d.moved) { if (d.target) openPiece(d.target); return; }
    if (performance.now() - d.t > 80) vx = vy = 0;
    if (!reduce && !raf) raf = requestAnimationFrame(glide);
  }
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);
  // Zoom around a point on the board (px, py: position within the board), keeping that spot under it
  function zoomAt(nz, px, py) {
    nz = Math.min(ZMAX, Math.max(ZMIN, nz));
    offX += px / nz - px / z; offY += py / nz - py / z;
    z = nz; render();
  }
  // Mouse wheels zoom in steps, so ease toward the target zoom to keep it smooth
  let zt = 1, za = null, zraf = 0;
  function easeZoom() {
    const nz = z + (zt - z) * 0.22;
    zoomAt(Math.abs(zt - nz) < 0.001 ? zt : nz, za.x, za.y);
    zraf = z === zt ? 0 : requestAnimationFrame(easeZoom);
  }
  board.addEventListener('wheel', e => {
    e.preventDefault();
    const r = board.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey) {
      // trackpad pinch arrives as Ctrl + wheel with small deltas; a mouse wheel with Ctrl/⌘ sends big ones
      const step = e.deltaMode ? e.deltaY * 20 : e.deltaY;
      if (Math.abs(step) < 50) { zt = Math.min(ZMAX, Math.max(ZMIN, z * Math.exp(-step * 0.01))); zoomAt(zt, e.clientX - r.left, e.clientY - r.top); cancelAnimationFrame(zraf); zraf = 0; }
      else { zt = Math.min(ZMAX, Math.max(ZMIN, zt * Math.exp(-step * 0.0025))); za = { x: e.clientX - r.left, y: e.clientY - r.top }; if (!zraf) zraf = requestAnimationFrame(easeZoom); }
      return;
    }
    offX -= e.deltaX / z; offY -= e.deltaY / z;
    render();
  }, { passive: false });
  // Safari trackpad pinch
  let gz = 1;
  board.addEventListener('gesturestart', e => { e.preventDefault(); gz = z; });
  board.addEventListener('gesturechange', e => {
    e.preventDefault();
    const r = board.getBoundingClientRect();
    zt = gz * e.scale; zoomAt(zt, e.clientX - r.left, e.clientY - r.top);
  });
  // Two-finger pinch on touch screens
  const touches = new Map();
  let pinch = null;
  board.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z };
      if (drag) { drag.moved = true; drag = null; board.classList.remove('is-dragging'); }
      vx = vy = 0;
    }
  });
  board.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinch || touches.size < 2) return;
    const [a, b] = [...touches.values()], r = board.getBoundingClientRect();
    zt = pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d;
    zoomAt(zt, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
  });
  const lift = e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; };
  board.addEventListener('pointerup', lift);
  board.addEventListener('pointercancel', lift);

  // Up close
  const view = document.createElement('div');
  view.className = 'canvas__view';
  // Pieces with more than one image (img.canvas__alt / img.canvas__cyc) open as a small gallery: arrows on the
  // sides (hidden at either end) and indicators on top; the board itself keeps switching on its own.
  const ARROW = '<svg width="29" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect x="0.75" y="0.75" width="34.5" height="34.5" rx="17.25" stroke="currentColor" stroke-width="1.5"/><path transform="translate(-0.5 0)" d="M19.25 11C19.25 10.5858 18.9142 10.25 18.5 10.25C18.0858 10.25 17.75 10.5858 17.75 11L18.5 11L19.25 11ZM17.9697 27.5303C18.2626 27.8232 18.7374 27.8232 19.0303 27.5303L23.8033 22.7574C24.0962 22.4645 24.0962 21.9896 23.8033 21.6967C23.5104 21.4038 23.0355 21.4038 22.7426 21.6967L18.5 25.9393L14.2574 21.6967C13.9645 21.4038 13.4896 21.4038 13.1967 21.6967C12.9038 21.9896 12.9038 22.4645 13.1967 22.7574L17.9697 27.5303ZM18.5 11L17.75 11L17.75 27L18.5 27L19.25 27L19.25 11L18.5 11Z" fill="currentColor"/></svg>';
  view.innerHTML = '<div class="canvas__stage"><ol class="canvas__dots" aria-hidden="true"></ol><div class="canvas__big"></div>' +
    '<button class="more__arrow more__arrow--prev canvas__arrow" type="button" aria-label="Previous image">' + ARROW + '</button>' +
    '<button class="more__arrow more__arrow--next canvas__arrow" type="button" aria-label="Next image">' + ARROW + '</button></div>' +
    '<div class="canvas__label"><h2 class="canvas__title"></h2><ul class="canvas__tags"></ul></div>';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button'; closeBtn.className = 'canvas__close'; closeBtn.textContent = 'CLOSE';
  document.body.append(view, closeBtn);
  const big = view.querySelector('.canvas__big');
  const stage = view.querySelector('.canvas__stage'), dots = view.querySelector('.canvas__dots');
  const prevBtn = view.querySelector('.canvas__arrow.more__arrow--prev'), nextBtn = view.querySelector('.canvas__arrow.more__arrow--next');
  let openEl = null, slides = [], at = 0;

  function fill(src) {
    const imgs = Array.from(src.li.querySelectorAll('img')).filter(i => !i.classList.contains('canvas__seq'));
    const gallery = imgs.length > 1;
    if (!gallery) { big.innerHTML = src.li.innerHTML; slides = []; }
    else {
      big.innerHTML = imgs.map(i => '<img class="canvas__slide" src="' + i.getAttribute('src') + '" alt="' + i.alt.replace(/"/g, '&quot;') + '">').join('');
      slides = Array.from(big.children);
    }
    dots.innerHTML = gallery ? imgs.map(() => '<li></li>').join('') : '';
    stage.classList.toggle('is-gallery', gallery);
    go(0);
  }
  function go(n) {
    if (!slides.length) return;
    at = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((im, i) => { im.style.transform = 'translateX(' + ((i - at) * 100) + '%)'; });
    Array.from(dots.children).forEach((d, i) => d.classList.toggle('is-on', i === at));
    prevBtn.classList.toggle('is-hidden', at === 0);
    nextBtn.classList.toggle('is-hidden', at === slides.length - 1);
  }
  prevBtn.addEventListener('click', e => { e.stopPropagation(); go(at - 1); });
  nextBtn.addEventListener('click', e => { e.stopPropagation(); go(at + 1); });

  function flipFrom(el) {
    const r = el.getBoundingClientRect(), f = big.getBoundingClientRect();
    return 'translate(' + (r.left - f.left) + 'px,' + (r.top - f.top) + 'px) scale(' + (r.width / f.width) + ',' + (r.height / f.height) + ')';
  }
  function openPiece(el) {
    const src = el._src;
    const vw = window.innerWidth, vh = window.innerHeight;
    const maxW = vw * (phone.matches ? 0.86 : 0.7), maxHt = vh * (phone.matches ? 0.6 : 0.68);
    const w = Math.min(maxW, maxHt * src.ratio);
    big.style.width = w + 'px'; big.style.height = (w / src.ratio) + 'px';
    fill(src);
    view.querySelector('.canvas__title').textContent = src.title;
    const tags = view.querySelector('.canvas__tags'); tags.innerHTML = '';
    src.tags.split(',').map(t => t.trim()).filter(Boolean).forEach(t => { const li = document.createElement('li'); li.textContent = t; tags.append(li); });
    big.classList.remove('is-moving');
    big.style.transform = flipFrom(el);
    el.style.visibility = 'hidden';
    openEl = el;
    big.getBoundingClientRect();
    big.classList.add('is-moving');
    big.style.transform = '';
    view.classList.add('is-open');
    document.documentElement.classList.add('canvas-open');
  }
  function closePiece() {
    if (!openEl) return;
    const el = openEl; openEl = null;
    big.style.transform = flipFrom(el);
    view.classList.remove('is-open');
    document.documentElement.classList.remove('canvas-open');
    setTimeout(() => { if (!openEl) { el.style.visibility = ''; big.classList.remove('is-moving'); big.style.transform = ''; big.innerHTML = ''; big.style.width = big.style.height = '0'; } }, 560);
  }
  view.addEventListener('click', closePiece);
  closeBtn.addEventListener('click', closePiece);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closePiece();
    else if (openEl && slides.length && e.key === 'ArrowLeft') go(at - 1);
    else if (openEl && slides.length && e.key === 'ArrowRight') go(at + 1);
  });

  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (openEl) { openEl.style.visibility = ''; openEl = null; view.classList.remove('is-open'); document.documentElement.classList.remove('canvas-open'); big.innerHTML = ''; } build(); }, 150); });
  build();
})();

// Play page: the caption pill's X hides it (remembered for the visit)
(function () {
  const cap = document.querySelector('[data-caption]');
  if (!cap) return;
  const main = cap.closest('.play');
  const hide = () => main.classList.add('is-captionless');
  try { if (sessionStorage.getItem('play:caption-hidden')) hide(); } catch (e) {}
  cap.querySelector('.play__caption-close').addEventListener('click', () => {
    try { sessionStorage.setItem('play:caption-hidden', '1'); } catch (e) {}
    cap.classList.add('is-hiding');
    setTimeout(hide, 300);
  });
})();
