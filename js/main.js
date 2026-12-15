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

// Hero title: wrap each letter in a span for the load-in wave (see .char in style.css).
// Words stay unbreakable; screen readers get the plain text via aria-label.
// Separate inline-blocks lose the font's kerning, so each letter's x is measured in the
// unsplit text first and the split letters get margins to land back on those spots.
const title = document.querySelector('.hero__title');
if (title) {
  document.fonts.ready.then(() => {
    const text = title.textContent;
    const textNode = title.firstChild;
    const origin = title.getBoundingClientRect().left;
    const range = document.createRange();
    const targetX = [];
    for (let i = 0; i < text.length; i++) {
      range.setStart(textNode, i);
      range.setEnd(textNode, i + 1);
      targetX.push(range.getBoundingClientRect().left - origin);
    }

    let ci = 0;
    title.setAttribute('aria-label', text);
    title.innerHTML = text.split(' ').map((word) =>
      '<span class="word" aria-hidden="true">' +
      [...word].map((ch) => `<span class="char" style="--ci:${ci++}">${ch}</span>`).join('') +
      '</span>'
    ).join(' ');

    // Walk the letters left to right, nudging each one's right margin so the next lands on its target.
    const chars = title.querySelectorAll('.char');
    const letterIndex = [...text].flatMap((ch, i) => (ch === ' ' ? [] : [i]));
    chars.forEach((char, n) => {
      const next = chars[n + 1];
      if (!next) return;
      const drift = targetX[letterIndex[n + 1]] - (next.getBoundingClientRect().left - origin);
      char.style.marginRight = `${drift}px`;
    });
    title.classList.add('is-split');
  });
}

// Hero doodles: when idle, one random doodle at a time does a single bob. Hovering pauses
// that and bobs the hovered doodle until the cursor leaves (finishing its current bob).
// .is-ambient (1 cycle) and .is-bobbing (looping) share the same keyframes, so switching
// between them mid-bob continues smoothly instead of restarting.
const doodles = [...document.querySelectorAll('.doodle')];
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

// TAKE A LOOK fades out as the first project scrolls into view: fully visible until the Workshop
// card's image area starts entering from the bottom, gone once that area is fully on screen.
// The fade drives the children (the link itself runs the page-load entrance animation).
const cta = document.querySelector('.hero__cta');
const firstMedia = document.querySelector('.project-card__media');
if (cta && firstMedia) {
  const phone = window.matchMedia('(max-width: 767px)');
  const updateCtaFade = () => {
    // Fade runs over the scroll distance between "media starts entering" and "media fully in view",
    // measured from the top of the page, so on tall screens it always starts fully visible.
    const r = firstMedia.getBoundingClientRect();
    const topInDoc = r.top + scrollY;
    const start = Math.max(0, topInDoc - innerHeight);
    // Phones fade over half the image's height, so it clears a little quicker
    const end = topInDoc + r.height * (phone.matches ? 0.5 : 1) - innerHeight;
    const progress = end <= 0 ? 0 : Math.min(1, Math.max(0, (scrollY - start) / (end - start)));
    const fade = 1 - progress;
    cta.style.setProperty('--scroll-fade', fade.toFixed(3));
    cta.style.pointerEvents = fade < 0.05 ? 'none' : '';
  };
  addEventListener('scroll', updateCtaFade, { passive: true });
  addEventListener('resize', updateCtaFade);
  updateCtaFade();
}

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

  // "Click here to reveal password" (Figma 783:9796 → 783:9846): the pill blows apart into particles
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
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mgate.classList.contains('is-open')) { setOpen(false); toggle.focus(); } });
}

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
