/* Hallucinate Labs — shared page script */
(function(){
  var root = document.documentElement;
  var body = document.body;

  // Show the loader only on the first page of a visit, not on every page change
  var firstVisit = true;
  try {
    firstVisit = !sessionStorage.getItem('hl-visited');
    sessionStorage.setItem('hl-visited', '1');
  } catch (e) {}
  if (!firstVisit) root.classList.add('skip-loader');
  body.classList.remove('no-js');

  // Vision: highlighted words reveal a one-line promise
  (function(){
    var words = document.querySelectorAll('.vw'), k = document.querySelector('.v-p-k'), tx = document.querySelector('.v-p-t');
    if (!words.length || !k || !tx) return;
    var promise = {
      excellence: 'We ship it only when we would use it ourselves.',
      trust: 'Private by default. Open by design.',
      success: 'Measured by lives improved, not numbers.',
      impact: 'If it does not matter to someone, we do not build it.'
    }, hint = tx.textContent, active = null;
    function show(w){
      words.forEach(function(x){ x.classList.toggle('on', x === w); });
      active = w;
      k.textContent = w ? w.dataset.k : '';
      tx.textContent = w ? promise[w.dataset.k] : hint;
      k.parentNode.classList.toggle('has', !!w);
    }
    words.forEach(function(w){
      w.addEventListener('pointerenter', function(){ show(w); });
      w.addEventListener('focus', function(){ show(w); });
      w.addEventListener('click', function(){ show(w); });
      w.addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(w); } });
    });
    var st = document.querySelector('.v-statement');
    if (st) st.addEventListener('pointerleave', function(){ if (matchMedia('(hover:hover)').matches) show(null); });
  })();

  // Footer: size the big wordmark so it spans the full width exactly
  function fitMark(){
    var m = document.querySelector('.foot-mark');
    if (!m) return;
    m.style.fontSize = '100px';
    var r = document.createRange(); r.selectNodeContents(m);
    var w = r.getBoundingClientRect().width;
    if (w) m.style.fontSize = (100 * m.clientWidth / w * .985) + 'px';   // leave room for the last letter's edge
  }
  fitMark();
  if (document.fonts) document.fonts.ready.then(fitMark);
  window.addEventListener('resize', fitMark);

  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();

  // Copy-email buttons
  document.querySelectorAll('.copy').forEach(function(b){
    b.addEventListener('click', function(){
      var done = function(t){ b.textContent = t; setTimeout(function(){ b.textContent = 'Copy email'; }, 1800); };
      try {
        navigator.clipboard.writeText(b.dataset.email).then(function(){ done('Copied'); }, function(){ done(b.dataset.email); });
      } catch (e) { done(b.dataset.email); }
    });
  });

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Smooth, gliding scroll (Lenis). Skipped for visitors who prefer reduced motion.
  var lenis = null;
  if (!reduced && window.Lenis) {
    var withGsap = !!(window.gsap && window.ScrollTrigger);
    lenis = new Lenis({ lerp: .09, wheelMultiplier: .9, autoRaf: !withGsap });
    if (withGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function(time){ lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
  }

  // Same-page links glide to their section
  document.querySelectorAll('a[href^="#"]').forEach(function(a){
    a.addEventListener('click', function(e){
      var t = document.querySelector(a.getAttribute('href'));
      if (!t) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(t, { duration: 1.4 });
      else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });
  });

  // Underline the nav link for the section on screen
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav ul a[href^="#"], .nav ul a[data-section]'));
  var targets = navLinks.map(function(a){ return document.querySelector(a.dataset.section ? '#' + a.dataset.section : a.getAttribute('href')); });
  function markNav(){
    var line = window.innerHeight * .4, current = -1, best = -Infinity;
    targets.forEach(function(t, i){
      if (!t) return;
      var top = t.getBoundingClientRect().top;
      if (top <= line && top > best) { best = top; current = i; }   // the section whose start is closest above the line
    });
    navLinks.forEach(function(a, i){ if (i === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  window.addEventListener('scroll', markNav, { passive: true });
  markNav();

  if (!window.gsap || !window.ScrollTrigger || !window.SplitText || reduced) {
    body.classList.add('reduced');
    formViz(false);
    facesViz(false);
    return;
  }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  var E = 'expo.out';
  var $ = function(s){ return document.querySelector(s); };
  var all = function(s){ return gsap.utils.toArray(s); };

  var loader = $('.loader');
  var showLoader = firstVisit && loader;
  var title = $('.hero-title');

  gsap.set('.nav', { autoAlpha: 0 });
  if ($('.hero-rule')) gsap.set('.hero-rule', { scaleX: 0 });
  if ($('.hero .meta .cell')) gsap.set('.hero .meta .cell', { autoAlpha: 0 });

  // If anything fails, make sure the page is never left hidden
  function reveal(){
    gsap.set('.nav, .hero .meta .cell', { autoAlpha: 1 });
    if (loader) loader.style.display = 'none';
  }

  var fontsReady = Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise(function(r){ setTimeout(r, 1500); })
  ]);

  fontsReady.then(function(){
    try { run(); } catch (err) { console.error(err); reveal(); }
  });

  // Home hero: letters near the cursor swell in weight and darken, in a soft wave that follows the mouse
  function letterWave(el, chars){
    if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches || !chars.length) return;
    var BASE = 500, PEAK = 800, GREY = 163;
    var items = chars.map(function(c){
      var muted = !!c.closest('.muted');
      return { el: c, muted: muted, w: BASE, g: muted ? GREY : 0 };
    });
    var mouse = { x: -9999, y: -9999 }, active = false, running = false;
    function radius(){ return Math.max(140, el.getBoundingClientRect().height * .55); }
    function tick(){
      var R = radius(), settled = true;
      for (var i = 0; i < items.length; i++) {
        var it = items[i], r = it.el.getBoundingClientRect();
        var dx = mouse.x - (r.left + r.width / 2), dy = mouse.y - (r.top + r.height / 2);
        var f = active ? Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / R) : 0;
        f = f * f * (3 - 2 * f);                       // smoothstep: soft edges
        var tw = BASE + (PEAK - BASE) * f;
        it.w += (tw - it.w) * .12;                     // easing gives the flowing lag
        if (Math.abs(tw - it.w) > .5) settled = false;
        it.el.style.fontVariationSettings = "'wght' " + it.w.toFixed(1);
        it.el.style.fontWeight = Math.round(it.w);
        if (it.muted) {
          var tg = GREY * (1 - f);
          it.g += (tg - it.g) * .12;
          if (Math.abs(tg - it.g) > .5) settled = false;
          var v = Math.round(it.g);
          it.el.style.color = 'rgb(' + v + ',' + v + ',' + v + ')';
        }
      }
      if (settled && !active) { running = false; return; }
      requestAnimationFrame(tick);
    }
    function start(){ if (!running) { running = true; requestAnimationFrame(tick); } }
    var hero = el.closest('.hero') || el;
    hero.addEventListener('pointermove', function(e){ mouse.x = e.clientX; mouse.y = e.clientY; active = true; start(); });
    hero.addEventListener('pointerleave', function(){ active = false; start(); });
  }

  // Graphic 1: scattered dots gather into the Hallucinate mark as you scroll
  function formViz(animated){
    var box = document.querySelector('.form-viz');
    if (!box) return;
    var cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
    var fill = box.querySelector('.fv-meter b');
    var W = 0, H = 0, pts = [], state = { p: animated ? 0 : 1 }, mouse = { x: -1e4, y: -1e4 }, visible = false, t = 0;
    var img = new Image();
    img.src = 'assets/mark-light.png';

    function sample(){
      var dpr = Math.min(window.devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
      W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // fit the mark inside the canvas, then read its pixels
      var mh = H * .78, mw = mh * img.width / img.height;
      if (mw > W * .9) { mw = W * .9; mh = mw * img.height / img.width; }
      var off = document.createElement('canvas'); off.width = Math.round(mw); off.height = Math.round(mh);
      var o = off.getContext('2d'); o.drawImage(img, 0, 0, off.width, off.height);
      var data = o.getImageData(0, 0, off.width, off.height).data;
      var step = Math.max(3, Math.round(mh / 95)), targets = [];
      for (var y = 0; y < off.height; y += step) for (var x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 140) targets.push([x + (W - mw) / 2, y + (H - mh) / 2]);
      }
      pts = targets.map(function(tg){
        return { tx: tg[0], ty: tg[1], sx: Math.random() * W, sy: Math.random() * H,
                 d: Math.random() * .35, ph: Math.random() * 6.28, ox: 0, oy: 0, s: Math.random() < .12 ? 2.4 : 1.5 };
      });
    }
    function ease(x){ return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function draw(){
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      for (var i = 0; i < pts.length; i++) {
        var q = pts[i];
        var k = ease(Math.min(1, Math.max(0, (state.p * 1.35 - q.d))));
        var dx = q.sx + Math.sin(t * .6 + q.ph) * 14, dy = q.sy + Math.cos(t * .5 + q.ph) * 14;
        var x = dx + (q.tx - dx) * k, y = dy + (q.ty - dy) * k;
        // once formed, dots near the cursor step aside, then settle back
        var mx = x - mouse.x, my = y - mouse.y, dist = Math.sqrt(mx * mx + my * my), push = 0;
        if (dist < 80 && k > .9) push = (1 - dist / 80) * 26;
        q.ox += ((dist ? mx / dist : 0) * push - q.ox) * .12;
        q.oy += ((dist ? my / dist : 0) * push - q.oy) * .12;
        ctx.globalAlpha = .35 + .65 * k;
        ctx.fillRect(x + q.ox, y + q.oy, q.s, q.s);
      }
      ctx.globalAlpha = 1;
      if (fill) fill.style.transform = 'scaleX(' + state.p.toFixed(3) + ')';
    }
    function loop(){
      if (!visible) return;
      t += .016; draw();
      requestAnimationFrame(loop);
    }
    img.onload = function(){
      sample(); draw();
      window.addEventListener('resize', function(){ sample(); draw(); });
      if (!animated) return;
      gsap.to(state, { p: 1, ease: 'none', scrollTrigger: { trigger: box, start: 'top 90%', end: 'center 55%', scrub: 1 } });
      box.addEventListener('pointermove', function(e){ var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
      box.addEventListener('pointerleave', function(){ mouse.x = mouse.y = -1e4; });
      new IntersectionObserver(function(en){
        var was = visible; visible = en[0].isIntersecting;
        if (visible && !was) requestAnimationFrame(loop);
      }).observe(box);
    };
  }

  // "Here, we ___": the word rolls through imagine, build, share, stay human
  function rollWords(){
    gsap.utils.toArray('.roll').forEach(function(r){
      var words = gsap.utils.toArray(r.children);
      if (words.length < 2) return;
      gsap.set(words, { visibility: 'visible', yPercent: 110 });
      gsap.set(words[0], { yPercent: 0 });
      var tl = gsap.timeline({ repeat: -1 });
      words.forEach(function(w, i){
        var next = words[(i + 1) % words.length];
        tl.to(w, { yPercent: -110, duration: .8, ease: 'expo.inOut' }, '+=1.5')
          .fromTo(next, { yPercent: 110 }, { yPercent: 0, duration: .8, ease: 'expo.inOut' }, '<');
      });
    });
  }

  // Culture: sticker cards land on the board, wiggle on hover, and can be dragged around
  function stickers(){
    var cards = gsap.utils.toArray('.sticker');
    if (!cards.length) return;
    var tilt = [-3, 2.5, -1.5, 3, -2.5, 1.5];
    cards.forEach(function(c, i){ gsap.set(c, { rotation: tilt[i % 6] }); });
    gsap.from(cards, { y: 90, autoAlpha: 0, scale: .9, rotation: function(i){ return tilt[i % 6] * 4; }, duration: 1, ease: 'back.out(1.5)', stagger: .08,
      scrollTrigger: { trigger: '.st-grid', start: 'top 82%' } });
    cards.forEach(function(c, i){
      c.addEventListener('pointerenter', function(){ if (!c.classList.contains('dragging')) gsap.to(c, { rotation: 0, scale: 1.03, duration: .4, ease: 'back.out(3)' }); });
      c.addEventListener('pointerleave', function(){ if (!c.classList.contains('dragging')) gsap.to(c, { rotation: tilt[i % 6], scale: 1, duration: .7, ease: 'elastic.out(1, .5)' }); });
    });
    if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    root.classList.add('can-drag');
    var z = 10;
    cards.forEach(function(c, i){
      var sx, sy, ox, oy;
      c.addEventListener('pointerdown', function(e){
        c.setPointerCapture(e.pointerId); c.classList.add('dragging');
        sx = e.clientX; sy = e.clientY; ox = gsap.getProperty(c, 'x'); oy = gsap.getProperty(c, 'y');
        c.style.zIndex = ++z;
        gsap.to(c, { scale: 1.06, rotation: 0, duration: .25 });
      });
      c.addEventListener('pointermove', function(e){
        if (!c.classList.contains('dragging')) return;
        gsap.set(c, { x: ox + e.clientX - sx, y: oy + e.clientY - sy });
      });
      function drop(){
        if (!c.classList.contains('dragging')) return;
        c.classList.remove('dragging');
        tilt[i % 6] = gsap.utils.random(-4, 4);
        gsap.to(c, { scale: 1, rotation: tilt[i % 6], duration: .7, ease: 'elastic.out(1, .5)' });
      }
      c.addEventListener('pointerup', drop);
      c.addEventListener('pointercancel', drop);
    });
  }

  // Culture: scattered smiley faces gather into one group as you scroll, and their smiles grow
  function facesViz(animated){
    var svg = document.querySelector('.faces');
    if (!svg) return;
    var NS = 'http://www.w3.org/2000/svg', cx = 500, cy = 230, s = 58, final = [[cx, cy]];
    for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3; final.push([cx + Math.cos(a) * s, cy + Math.sin(a) * s]); }
    for (var k2 = 0; k2 < 6; k2++) {
      var a1 = k2 * Math.PI / 3, a2 = (k2 + 1) * Math.PI / 3;
      var c1 = [cx + Math.cos(a1) * 2 * s, cy + Math.sin(a1) * 2 * s], c2 = [cx + Math.cos(a2) * 2 * s, cy + Math.sin(a2) * 2 * s];
      final.push(c1, [(c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2]);
    }
    var start = [[60,70],[940,90],[180,400],[820,390],[330,40],[660,430],[40,250],[960,250],[470,420],[560,30],[260,220],[750,200],[120,160],[880,320],[400,330],[620,120],[210,320],[800,60],[700,330]];
    var SAD = 'M-10 8 Q0 8 10 8', HAPPY = 'M-11 5 Q0 18 11 5';
    var faces = final.map(function(f, i){
      var dark = i === 0 || (i > 6 && i % 2 === 0);
      var g = document.createElementNS(NS, 'g');
      g.innerHTML = '<circle r="25" fill="' + (dark ? '#fff' : '#000') + '" stroke="#fff" stroke-width="2"/>' +
        '<circle cx="-8" cy="-5" r="2.6" fill="' + (dark ? '#000' : '#fff') + '"/><circle cx="8" cy="-5" r="2.6" fill="' + (dark ? '#000' : '#fff') + '"/>' +
        '<path d="' + (animated ? SAD : HAPPY) + '" fill="none" stroke="' + (dark ? '#000' : '#fff') + '" stroke-width="2.4" stroke-linecap="round"/>';
      svg.appendChild(g);
      return g;
    });
    var sparks = [[cx - 175, cy - 120], [cx + 180, cy - 95], [cx + 150, cy + 140]].map(function(p){
      var g = document.createElementNS(NS, 'g');
      g.innerHTML = '<path d="M0 -12V12M-12 0H12" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>';
      svg.appendChild(g); gsap.set(g, { x: p[0], y: p[1] });
      return g;
    });
    if (!animated) { faces.forEach(function(g, i){ gsap.set(g, { x: final[i][0], y: final[i][1] }); }); return; }
    faces.forEach(function(g, i){ gsap.set(g, { x: start[i][0], y: start[i][1], rotation: gsap.utils.random(-30, 30) }); });
    gsap.set(sparks, { scale: 0, transformOrigin: '50% 50%' });
    var tl = gsap.timeline({ scrollTrigger: { trigger: svg, start: 'top 85%', end: 'center 45%', scrub: 1 } });
    faces.forEach(function(g, i){
      var d = Math.hypot(final[i][0] - cx, final[i][1] - cy) / (2 * s) * .15;
      tl.to(g, { x: final[i][0], y: final[i][1], rotation: 0, duration: .8, ease: 'power2.inOut' }, d)
        .to(g.querySelector('path'), { attr: { d: HAPPY }, duration: .3, ease: 'power1.out' }, d + .6);
    });
    tl.to(sparks, { scale: 1, rotation: 90, duration: .2, stagger: .05, ease: 'back.out(3)' }, .9);
  }

  // Culture hero: doodles float gently and drift a little with the mouse
  function doodles(){
    var ds = gsap.utils.toArray('.doodle');
    if (!ds.length) return;
    ds.forEach(function(d, i){
      gsap.from(d, { scale: 0, rotation: -40, duration: .9, ease: 'back.out(2)', delay: .6 + i * .12 });
      gsap.to(d, { y: '+=' + (10 + i * 3), rotation: i % 2 ? 9 : -9, duration: 2.2 + i * .35, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    });
    var hero = document.querySelector('.culture-hero');
    if (!hero || !window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    var movers = ds.map(function(d, i){ return { x: gsap.quickTo(d, 'x', { duration: .9, ease: 'power3' }), f: 10 + i * 7 }; });
    hero.addEventListener('pointermove', function(e){
      var r = hero.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - .5;
      movers.forEach(function(m){ m.x(nx * m.f); });
    });
  }

  // Our mission: a target frame locks onto Imagine, then Build, then Share; finished steps get a check mark
  function missionViz(){
    var cols = document.querySelector('.m-cols');
    if (!cols) return;
    var items = gsap.utils.toArray('.m-col'), ret = cols.querySelector('.m-reticle'), inner = cols.querySelector('.m-ret-in');
    var checks = items.map(function(c){ return c.querySelector('.m-check path'); });
    checks.forEach(function(p){ var L = p.getTotalLength(); p._L = L + 1; gsap.set(p, { strokeDasharray: L + ' ' + (L + 2), strokeDashoffset: p._L }); });
    items.forEach(function(c){ c.classList.add('off'); });
    var cur = -1, allDone = false;
    function boxOf(i){
      var h = items[i].querySelector('h3'), range = document.createRange();
      range.selectNodeContents(h);                         // measure the word itself, not the whole column
      var r = range.getBoundingClientRect(), b = cols.getBoundingClientRect(), pad = 16;
      return { x: r.left - b.left - pad, y: r.top - b.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
    }
    function setChecks(){
      checks.forEach(function(p, k){ gsap.to(p, { strokeDashoffset: (k < cur || allDone) ? 0 : p._L, duration: .45, ease: 'power2.out' }); });
    }
    function lockOn(i){
      if (i === cur) return;
      var first = cur < 0; cur = i;
      var bx = boxOf(i);
      items.forEach(function(c, k){ c.classList.toggle('off', k > i); });
      setChecks();
      gsap.to(ret, { autoAlpha: 1, x: bx.x, y: bx.y, width: bx.w, height: bx.h, duration: first ? 0 : .7, ease: 'expo.inOut', overwrite: true });
      gsap.fromTo(inner, { scale: 1.3, opacity: .35 }, { scale: 1, opacity: 1, duration: .5, delay: first ? 0 : .5, ease: 'back.out(3)', overwrite: true });
    }
    ScrollTrigger.create({ trigger: cols, start: 'top 80%', end: 'bottom 30%',
      onUpdate: function(self){
        var p = self.progress;
        lockOn(p < .34 ? 0 : p < .67 ? 1 : 2);
        var done = p > .92;
        if (done !== allDone) { allDone = done; setChecks(); }
      },
      onEnter: function(){ lockOn(0); },
      onLeaveBack: function(){ gsap.to(ret, { autoAlpha: 0, duration: .3 }); cur = -1; allDone = false; items.forEach(function(c){ c.classList.add('off'); }); setChecks(); }
    });
    window.addEventListener('resize', function(){ if (cur >= 0) { var b = boxOf(cur); gsap.set(ret, { x: b.x, y: b.y, width: b.w, height: b.h }); } });
  }

  function run(){
    // Intro
    var tl = gsap.timeline();
    var t0 = 0.1;
    if (showLoader) {
      var c = { v: 0 }, count = loader.querySelector('.count');
      tl.to(c, { v: 100, duration: 1.1, ease: 'power2.inOut', onUpdate: function(){ count.textContent = String(Math.round(c.v)).padStart(3, '0'); } }, 0)
        .from('.loader img', { scale: .6, autoAlpha: 0, rotate: -30, duration: 1.1, ease: 'power3.inOut' }, 0)
        .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' }, 1.15)
        .set('.loader', { display: 'none' });
      t0 = 1.5;
    }
    if (title) {
      var isHero = title.classList.contains('hero-title');
      var h = SplitText.create(title, { type: isHero ? 'lines,words,chars' : 'lines,words', mask: 'lines', linesClass: 'ln' });
      tl.from(h.words, { yPercent: 115, duration: 1.4, stagger: .05, ease: E }, t0);
      if (isHero) letterWave(title, h.chars);
    }
    tl.to('.nav', { autoAlpha: 1, duration: .8 }, t0 + .5);
    if ($('.hero-rule')) tl.to('.hero-rule', { scaleX: 1, duration: 1.4, ease: 'expo.inOut' }, t0 + .1);
    if ($('.hero .meta .cell')) {
      tl.to('.hero .meta .cell', { autoAlpha: 1, duration: .8 }, t0 + .5)
        .to('.hero .arrow', { y: 4, repeat: -1, yoyo: true, duration: .8, ease: 'sine.inOut' }, t0 + .9);
    }

    // Scroll progress
    gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

    // Home statement: words brighten as you scroll
    all('.scrub').forEach(function(el){
      var st = SplitText.create(el, { type: 'words' });
      gsap.fromTo(st.words, { opacity: .15 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 50%', scrub: true } });
    });

    // Headings and lines further down a page
    all('.split-head').forEach(function(el){
      var s = SplitText.create(el, { type: 'lines,words', mask: 'lines', linesClass: 'ln' });
      gsap.from(s.words, { yPercent: 115, duration: 1.3, stagger: .05, ease: E, scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    all('.reveal-lines').forEach(function(el){
      var s = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
      gsap.from(s.lines, { yPercent: 105, duration: 1.2, stagger: .08, ease: E, scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    all('.rule:not(.hero-rule)').forEach(function(r){
      gsap.from(r, { scaleX: 0, duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: r, start: 'top 92%' } });
    });

    // Chapter card: letters rise in, arrow follows the cursor
    var venture = $('.venture');
    if (venture) {
      var nm = SplitText.create('.venture .name', { type: 'chars', mask: 'chars', charsClass: 'ch' });
      gsap.from(nm.chars, { yPercent: 110, duration: 1.2, stagger: .04, ease: E, scrollTrigger: { trigger: venture, start: 'top 85%' } });
      var go = venture.querySelector('.go');
      if (go && window.matchMedia('(hover:hover)').matches) {
        var gx = gsap.quickTo(go, 'x', { duration: .6, ease: 'power3' });
        var gy = gsap.quickTo(go, 'y', { duration: .6, ease: 'power3' });
        venture.addEventListener('mousemove', function(e){
          var r = venture.getBoundingClientRect();
          gx(((e.clientX - r.left) / r.width - .5) * 24);
          gy(((e.clientY - r.top) / r.height - .5) * 24);
        });
        venture.addEventListener('mouseleave', function(){ gx(0); gy(0); });
      }
    }

    // Chapter photos: reveal one after another, then drift at different speeds while scrolling
    function photoReveal(groupSel, drift, step){
      var group = $(groupSel);
      if (!group) return;
      all(groupSel + ' figure').forEach(function(f, i){
        var box = f.querySelector('.ph'), img = f.querySelector('img'), cap = f.querySelector('figcaption');
        if (!box || !img) return;
        gsap.set(box, { clipPath: 'inset(100% 0% 0% 0%)' });
        gsap.set(img, { scale: 1.3 });
        if (cap) gsap.set(cap, { autoAlpha: 0, y: 10 });
        gsap.timeline({ delay: i * step, scrollTrigger: { trigger: group, start: 'top 82%' } })
          .to(box, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' })
          .to(img, { scale: 1, duration: 1.9, ease: E }, '<0.1')
          .to(cap || {}, { autoAlpha: 1, y: 0, duration: .8, ease: E }, '-=1.1');
        var d = drift[i % drift.length];
        if (d) gsap.to(f, { yPercent: d, ease: 'none', scrollTrigger: { trigger: group, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    }
    photoReveal('.sp-grid', [-8, 10, -16], .18);   // Chapter collage
    photoReveal('.inv-media', [0], 0);               // Investors image

    formViz(true);
    missionViz();
    rollWords();
    stickers();
    facesViz(true);
    doodles();

    // Footer: the big wordmark rises in, letter by letter
    var mark = $('.foot-mark');
    if (mark) {
      var mk = SplitText.create(mark, { type: 'chars' });
      fitMark();   // measure again now that the letters are split
      gsap.from(mk.chars, { yPercent: 110, duration: 1.2, stagger: .035, ease: E, scrollTrigger: { trigger: mark, start: 'top 95%' } });
    }

    ScrollTrigger.refresh();
  }
})();
