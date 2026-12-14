/* Final call to action: the dot grid lights up around the pointer, the button leans toward it,
   and on entry the headline rises word by word, then the button pops and the trust icons draw. */
(function () {
  var sec = document.getElementById('contact');
  if (!sec || !window.gsap) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* pointer light on the dot grid, and the glow, both moved by transform: at most one update a frame,
     and nothing repaints. The lit circle is a fixed mask; the dots inside move back the other way. */
  var glow = sec.querySelector('.final-glow'), px = 0, py = 0, queued = false;
  var dotsEl = sec.querySelector('.final-dots'), lit = null, litDots = null;
  if (dotsEl) {
    lit = document.createElement('div'); lit.className = 'final-lit';
    litDots = document.createElement('i'); lit.appendChild(litDots);
    dotsEl.parentNode.insertBefore(lit, dotsEl.nextSibling);
    sec.classList.add('final-js-lit');
    var size = function () { litDots.style.width = sec.offsetWidth + 'px'; litDots.style.height = sec.offsetHeight + 'px'; };
    size(); window.addEventListener('resize', size);
  }
  function paint() {
    queued = false;
    var r = sec.getBoundingClientRect(), x = px - r.left, y = py - r.top;
    if (lit) {
      lit.style.transform = 'translate3d(' + (x - 240) + 'px,' + (y - 240) + 'px,0)';
      litDots.style.transform = 'translate3d(' + (240 - x) + 'px,' + (240 - y) + 'px,0)';
    }
    if (glow) glow.style.transform = 'translate3d(' + (x - r.width * 0.5) + 'px,' + (y - r.height * 0.4) + 'px,0)';
  }
  sec.addEventListener('pointermove', function (e) {
    px = e.clientX; py = e.clientY;
    if (!queued) { queued = true; requestAnimationFrame(paint); }
  });

  /* magnetic button: leans toward the pointer while it's near */
  var btn = sec.querySelector('.btn-magnet');
  var zone = sec.querySelector('.final-cta');
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var bx = gsap.quickTo(btn, 'x', { duration: 0.5, ease: 'power3.out' });
    var by = gsap.quickTo(btn, 'y', { duration: 0.5, ease: 'power3.out' });
    zone.addEventListener('pointermove', function (e) {
      var r = btn.getBoundingClientRect();
      bx((e.clientX - (r.left + r.width / 2)) * 0.25);
      by((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    zone.addEventListener('pointerleave', function () { bx(0); by(0); });
  }

  if (!window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  sec.classList.add('final-js');

  /* headline words, each in a mask */
  var title = sec.querySelector('.final-title');
  Array.prototype.slice.call(title.children).forEach(function (part) {
    part.innerHTML = part.textContent.split(' ').map(function (w) { return '<span class="w"><span>' + w + '</span></span>'; }).join(' ');
  });

  var trust = sec.querySelector('.final-trust');
  var tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
  tl.fromTo(title.querySelectorAll('.w > span'), { yPercent: 110 }, { yPercent: 0, duration: 1, stagger: 0.07, ease: 'power4.out' }, 0)
    .fromTo('.final-sub', { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8 }, 0.45)
    .fromTo(btn, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.8, ease: 'back.out(2)' }, 0.65)
    .fromTo(trust.children, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.1, clearProps: 'transform,opacity,visibility' }, 0.8)
    .add(function () { trust.classList.add('drawn'); }, 1);
  ScrollTrigger.create({ trigger: sec, start: 'top 70%', once: true, onEnter: function () { tl.play(); } });
})();
