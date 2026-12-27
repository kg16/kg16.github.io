(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- fade photos in over their blurred preview once loaded ---------- */
  function watchLoad(frame) {
    const img = $('img', frame);
    if (!img) return;
    const done = () => frame.classList.add('is-loaded');
    if (img.complete && img.naturalWidth) done();
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  }
  $$('.frame, .hero-img').forEach(watchLoad);

  /* video poster only once the runway clip section is live (avoids a 404 while hidden) */
  $$('video[data-poster]').forEach(v => { if (!v.closest('[hidden]')) v.poster = v.dataset.poster; });

  /* ---------- header darkens as soon as the page moves ---------- */
  const bar = $('#top-bar'), cover = $('#cover');
  const solid = () => bar.classList.toggle('solid', scrollY > 80);
  addEventListener('scroll', solid, { passive: true }); solid();

  /* ---------- cover: slow crossfade between a few photos ---------- */
  const tpl = $('#cover-slides');
  if (tpl && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
    const FADE = 1100, hold = tpl.dataset.hold * 1000, credit = $('.hero-credit', cover);
    const slides = [$('.hero-img', cover), ...tpl.content.cloneNode(true).children];
    let at = 0, timer = 0, paused = false, visible = true, busy = false;
    const pause = document.createElement('button');
    pause.className = 'cover-pause'; pause.type = 'button'; pause.setAttribute('aria-label', 'Pause cover photos');
    cover.append(pause);

    const ready = async slide => {            // download and decode before it is ever shown
      if (!slide.isConnected) {
        slide.classList.add('slide'); slide.setAttribute('aria-hidden', 'true');
        slides[at].after(slide);
      }
      const img = $('img', slide); img.loading = 'eager'; img.draggable = false;
      if (!img.complete) await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
      await img.decode();
    };
    const plan = () => { clearTimeout(timer); if (!paused && visible && !document.hidden && !busy) timer = setTimeout(next, hold); };
    async function next() {
      busy = true;
      const from = slides[at], i = (at + 1) % slides.length, to = slides[i];
      try { await ready(to); } catch { slides.splice(i, 1); if (at >= i) at--; busy = false; if (slides.length > 1) plan(); return; }
      from.after(to);                         // newest photo sits on top and fades in over the old one
      to.classList.add('slide'); to.classList.remove('on'); void to.offsetWidth; to.classList.add('on');
      credit.style.opacity = 0;
      setTimeout(() => { credit.textContent = to.dataset.credit; credit.style.opacity = 1; }, FADE / 2);
      setTimeout(() => {
        from.classList.add('slide'); from.classList.remove('on');
        from.setAttribute('aria-hidden', 'true'); to.removeAttribute('aria-hidden');
        at = i; busy = false; plan();
        ready(slides[(at + 1) % slides.length]).catch(() => {}); // have the next one waiting
      }, FADE + 50);
    }
    pause.onclick = () => {
      paused = !paused; pause.classList.toggle('paused', paused);
      pause.setAttribute('aria-label', paused ? 'Play cover photos' : 'Pause cover photos'); plan();
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; plan(); }).observe(cover);
    document.addEventListener('visibilitychange', plan);
    const start = () => { plan(); ready(slides[1]).catch(() => {}); };
    document.readyState === 'complete' ? start() : addEventListener('load', start, { once: true });
  }

  /* ---------- mobile menu ---------- */
  const menu = $('#menu'), menuBtn = $('#menu-btn');
  const setMenu = open => {
    menu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.textContent = open ? 'Close' : 'Menu';
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* ---------- reveal on scroll ---------- */
  const rv = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); }
  }), { rootMargin: '0px 0px 30% 0px' });
  $$('.rv').forEach(el => rv.observe(el));

  /* ---------- two photos taking turns in one frame ---------- */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('.duo').forEach((el, n) => {
    const items = $$('.duo-item', el), dots = $$('.duo-dots button', el);
    const aside = $('.aside--duo', el.parentElement), HOLD = 3600;
    let at = 0, timer = 0, visible = false, stopped = still;
    const set = k => {
      at = k;
      el.classList.toggle('alt', k === 1);
      if (aside) aside.classList.toggle('alt', k === 1);
      items.forEach((f, i) => { f.tabIndex = i === k ? 0 : -1; f.setAttribute('aria-hidden', i !== k); });
      dots.forEach((b, i) => i === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    };
    const plan = (wait = HOLD) => {
      clearTimeout(timer);
      if (visible && !stopped && !document.hidden) timer = setTimeout(async () => {
        const img = $('img', items[1 - at]);
        try { img.loading = 'eager'; await img.decode(); } catch { return plan(); }   // never fade to a photo that is not ready
        if (!stopped && $('#lb').hidden) set(1 - at);
        plan();
      }, wait);
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; plan(2200 + (n % 2) * 1400); }, { threshold: .3 }).observe(el);
    document.addEventListener('visibilitychange', () => plan());
    dots.forEach((b, i) => b.addEventListener('click', () => { stopped = true; plan(); set(i); }));   // choosing one stops the fading
    queueMicrotask(() => set(0));
  });

  /* ---------- prefetch the full-screen version while someone looks ---------- */
  const figs = $$('[data-lb]');
  const saveData = navigator.connection && navigator.connection.saveData;
  const fetched = new WeakSet();
  function prefetch(fig) {
    if (!fig || fetched.has(fig) || saveData) return;
    fetched.add(fig);
    const src = $('source', fig) || $('img', fig);
    const im = new Image();
    im.sizes = '100vw';           // same "sizes" the viewer uses, so the browser picks the same file
    im.srcset = src.srcset;
  }
  if (matchMedia('(hover: hover) and (min-width: 800px)').matches) {
    const timers = new Map();
    const dwell = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) timers.set(e.target, setTimeout(() => prefetch(e.target), 700));
      else clearTimeout(timers.get(e.target));
    }), { threshold: 0.6 });
    figs.forEach(f => { dwell.observe(f); f.addEventListener('pointerenter', () => prefetch(f)); });
  }

  /* ---------- lightbox ---------- */
  const lb = $('#lb'), stage = $('#lb-stage'), cap = $('#lb-cap'), count = $('#lb-count');
  let cur = -1, lastFocus = null;

  function show(i) {
    cur = (i + figs.length) % figs.length;
    const fig = figs[cur];
    const frame = document.createElement('div');
    frame.className = 'frame';
    frame.style.cssText = $('.frame', fig).style.cssText;
    const pic = $('picture', fig).cloneNode(true);
    $$('source, img', pic).forEach(el => el.setAttribute('sizes', '100vw'));
    const img = $('img', pic);
    img.removeAttribute('loading');
    img.draggable = false;
    img.setAttribute('fetchpriority', 'high');
    frame.appendChild(pic);
    stage.replaceChildren(frame);
    watchLoad(frame);
    cap.textContent = [fig.dataset.caption, fig.dataset.credit].filter(Boolean).join(' · ');
    count.textContent = `${String(cur + 1).padStart(2, '0')} / ${String(figs.length).padStart(2, '0')}`;
    prefetch(figs[(cur + 1) % figs.length]);
    prefetch(figs[(cur - 1 + figs.length) % figs.length]);
  }
  function open(i) {
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    show(i);
    requestAnimationFrame(() => lb.classList.add('open'));
    $('#lb-close').focus();
  }
  function close() {
    lb.classList.remove('open');
    document.documentElement.style.overflow = '';
    setTimeout(() => { lb.hidden = true; stage.replaceChildren(); }, 350);
    if (lastFocus) lastFocus.focus();
  }

  figs.forEach((f, i) => {
    f.tabIndex = 0;
    f.setAttribute('role', 'button');
    f.setAttribute('aria-label', `View ${($('img', f) || {}).alt || 'photo'} full screen`);
    f.addEventListener('click', () => open(i));
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
  });
  $('#lb-close').addEventListener('click', close);
  $('#lb-prev').addEventListener('click', () => show(cur - 1));
  $('#lb-next').addEventListener('click', () => show(cur + 1));
  stage.addEventListener('click', e => { if (e.target === stage) close(); });
  addEventListener('keydown', e => {
    if (lb.hidden) { if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false); return; }
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(cur + 1);
    else if (e.key === 'ArrowLeft') show(cur - 1);
    else if (e.key === 'Tab') { // keep focus inside the viewer
      const els = $$('button', lb), first = els[0], last = els.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // swipe
  let x0 = null;
  stage.addEventListener('pointerdown', e => { x0 = e.clientX; });
  stage.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
  });
})();
