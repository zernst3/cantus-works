/* How it works: the four step cards as a 3D coverflow.
   One number, state.c (0..3), says which card is in front; layout() places every card from it:
   the front card large and flat, the others pushed back, scaled down and turned in perspective.
   Desktop: the section pins and scrolling moves state.c, snapping to each card.
   Small or short screens: it advances on its own while on screen, slowly enough to read each card;
   a tap, swipe or dot holds the chosen card until the section scrolls off screen.
   Cards fly in from the left once, then keep a slow float; the front card tilts toward the pointer. */
(function () {
  var how = document.getElementById('how');
  if (!how || !window.gsap || !window.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);

  var pinEl = how.querySelector('.how-pin');
  var stage = how.querySelector('.how-steps');
  var steps = gsap.utils.toArray('.how-step', how);
  var cards = steps.map(function (s) { return s.querySelector('.how-card'); });
  var dots = gsap.utils.toArray('.how-dots i', how);
  var countNow = how.querySelector('.how-count-now');
  var last = steps.length - 1;
  var state = { c: 0 };
  var current = -1;

  how.classList.add('how-3d');

  /* Each scroll frame only moves composited layers: the card width is measured on resize, not per
     frame; the shade behind each card is its own element whose opacity is set directly; z-index and
     shade are written only when they change. Nothing inside a card repaints while the cards turn. */
  var cardW = steps[0].offsetWidth;
  var shades = cards.map(function (c) { var el = document.createElement('span'); el.className = 'how-shade'; c.appendChild(el); return el; });
  var lastZ = [], lastShade = [];
  function layout() {
    var w = cardW;
    steps.forEach(function (s, i) {
      var d = i - state.c, a = Math.abs(d), side = d < 0 ? -1 : 1;
      gsap.set(s, {
        x: a <= 1 ? d * w * 0.6 : side * (w * 0.6 + (a - 1) * w * 0.28),
        z: -Math.min(a, 3) * 170,
        rotationY: -gsap.utils.clamp(-1, 1, d) * 42,
        scale: 1 - Math.min(a, 2) * 0.09
      });
      var z = 100 - Math.round(a * 10);
      if (z !== lastZ[i]) { s.style.zIndex = z; lastZ[i] = z; }
      var sh = (Math.min(a, 2) * 0.17).toFixed(3);
      if (sh !== lastShade[i]) { shades[i].style.opacity = sh; lastShade[i] = sh; }
    });
    var i = Math.round(state.c);
    if (i !== current) {
      if (current >= 0) gsap.to(cards[current], { rotationX: 0, rotationY: 0, duration: 0.6, overwrite: 'auto' });
      current = i;
      steps.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('is-active', k === i); });
      countNow.textContent = '0' + (i + 1);
    }
  }
  layout();
  window.addEventListener('resize', function () { cardW = steps[0].offsetWidth; layout(); });

  /* the cards' endless float rests while the section is off screen (site.js fires cw:visibility) */
  var floats = [], howVisible = true;
  how.addEventListener('cw:visibility', function (e) {
    howVisible = e.detail.visible;
    floats.forEach(function (t) { howVisible ? t.resume() : t.pause(); });
  });

  /* entrance: cards fly in from off the left edge, the far one first, tilted and blurred by speed */
  gsap.fromTo(cards, {
    x: function (i) { return -(window.innerWidth * 0.6 + i * 90); },
    y: function (i) { return 50 - i * 16; },
    rotation: -10, autoAlpha: 0, filter: 'blur(10px)'
  }, {
    x: 0, y: 0, rotation: 0, autoAlpha: 1, filter: 'blur(0px)',
    duration: 1.2, ease: 'power4.out', stagger: { each: 0.13, from: 'end' },
    clearProps: 'filter,visibility,opacity',
    scrollTrigger: { trigger: stage, start: 'top 85%', once: true },
    onComplete: function () {
      /* then a slow float, each card on its own phase */
      cards.forEach(function (card, i) {
        var t = gsap.to(card, { y: -9, duration: 2.4 + i * 0.35, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        floats.push(t);
        if (!howVisible) t.pause();
      });
    }
  });

  /* front card leans toward the pointer */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('pointermove', function (e) {
      var card = cards[current], r = card.getBoundingClientRect();
      var nx = (e.clientX - (r.left + r.width / 2)) / r.width;
      var ny = (e.clientY - (r.top + r.height / 2)) / r.height;
      gsap.to(card, { rotationY: gsap.utils.clamp(-1, 1, nx) * 9, rotationX: gsap.utils.clamp(-1, 1, ny) * -7, transformPerspective: 1200, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
    });
    stage.addEventListener('pointerleave', function () {
      gsap.to(cards[current], { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'power3.out', overwrite: 'auto' });
    });
  }

  var mm = gsap.matchMedia();

  /* desktop: pin and let the scroll turn the cards, snapping to each one */
  mm.add('(min-width: 900px) and (min-height: 700px)', function () {
    /* A click scrolls smoothly to the chosen card. The snap must land on that card: left to itself it
       reads the smooth scroll's leftover speed as a push and carries on to the next card. So a click
       sets target, the snap returns it, and any wheel, touch or key input hands control back. */
    var target = null;
    function release() { target = null; }
    var st = ScrollTrigger.create({
      trigger: pinEl, start: 'center center',
      end: function () { return '+=' + Math.round(window.innerHeight * 2.2); },
      pin: true, anticipatePin: 1, scrub: 0.8,
      animation: gsap.fromTo(state, { c: 0 }, { c: last, ease: 'none', onUpdate: layout }),
      snap: { snapTo: function (v) { return target !== null ? target / last : Math.round(v * last) / last; }, duration: { min: 0.25, max: 0.7 }, ease: 'power2.inOut', delay: 0.05 }
    });
    /* The scroll is driven here rather than by the browser's smooth scroll, so a snap already under
       way can be stopped first and nothing else moves the page while the cards turn. */
    var scrollProxy = { y: 0 };
    function goTo(i) {
      target = i;
      var snapping = st.getTween && st.getTween(true);
      if (snapping) snapping.kill();
      scrollProxy.y = window.scrollY;
      gsap.to(scrollProxy, {
        y: st.start + (st.end - st.start) * (i / last), duration: 0.9, ease: 'power2.inOut', overwrite: true,
        onUpdate: function () { window.scrollTo({ top: scrollProxy.y, behavior: 'instant' }); }
      });
    }
    function onClick(e) {
      var s = e.target.closest('.how-step, .how-dots i');
      if (!s) return;
      var i = s.matches('.how-step') ? steps.indexOf(s) : dots.indexOf(s);
      if (i !== current) goTo(i);
    }
    pinEl.addEventListener('click', onClick);
    var inputs = ['wheel', 'touchstart', 'keydown'];
    inputs.forEach(function (ev) { window.addEventListener(ev, release, { passive: true }); });
    return function () {
      pinEl.removeEventListener('click', onClick);
      inputs.forEach(function (ev) { window.removeEventListener(ev, release); });
    };
  });

  /* small or short screens: step on its own while visible, holding each card long enough to read it
     (about 2.5 s plus 0.28 s a word, at least 8 s); pause while the pointer is over the cards.
     A tap, swipe or dot click takes over: the chosen card stays until the section is scrolled
     off screen, and the auto-advance resumes the next time it comes into view. */
  mm.add('(max-width: 899px), (max-height: 699px)', function () {
    var timer = null, visible = false, held = false, hovering = false;
    var dwell = steps.map(function (s) {
      var words = (s.textContent || '').trim().split(/\s+/).length;
      return Math.max(8000, 2500 + words * 280);
    });
    function stop() { if (timer) { clearTimeout(timer); timer = null; } }
    function schedule() {
      stop();
      if (visible && !held && !hovering) timer = setTimeout(next, dwell[Math.max(0, current)]);
    }
    function goTo(i, byUser) {
      if (byUser) { held = true; stop(); }
      gsap.to(state, { c: i, duration: 0.9, ease: 'power3.inOut', onUpdate: layout, overwrite: true,
        onComplete: schedule });
    }
    function next() { goTo(current >= last ? 0 : current + 1, false); }
    var vis = ScrollTrigger.create({
      trigger: stage, start: 'top 85%', end: 'bottom 15%',
      onToggle: function (self) {
        visible = self.isActive;
        if (!visible) held = false;
        schedule();
      }
    });
    function enter(e) { if (e.pointerType === 'mouse') { hovering = true; stop(); } }
    function leave(e) { if (e.pointerType === 'mouse') { hovering = false; schedule(); } }
    var x0 = null;
    function down(e) { x0 = e.clientX; }
    function up(e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) goTo(gsap.utils.clamp(0, last, current + (dx < 0 ? 1 : -1)), true);
      else {
        var s = e.target.closest('.how-step');
        if (s) goTo(steps.indexOf(s), true);
      }
    }
    function onDot(e) { var d = e.target.closest('.how-dots i'); if (d) goTo(dots.indexOf(d), true); }
    stage.addEventListener('pointerenter', enter);
    stage.addEventListener('pointerleave', leave);
    stage.addEventListener('pointerdown', down);
    stage.addEventListener('pointerup', up);
    pinEl.addEventListener('click', onDot);
    return function () {
      stop(); vis.kill();
      stage.removeEventListener('pointerenter', enter);
      stage.removeEventListener('pointerleave', leave);
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointerup', up);
      pinEl.removeEventListener('click', onDot);
    };
  });
})();
