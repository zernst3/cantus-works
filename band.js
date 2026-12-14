/* The hero's blurred band, drawn small and scaled up.
   The band is the SVG in .hero-band: two strokes that breathe (width 98 to 138 over 12 s, ease-in-out,
   alternating) and a highlight that flows along it (dash offset 0 to -2480 over 17 s, linear), all under
   a 38 px blur (26 px on phones). Re-blurring that at full size every frame made large screens lag.
   It's so heavily blurred that it holds no fine detail, so this draws the same strokes, same timing,
   into a canvas at about a quarter of the size and lets the browser scale it up: it looks the same and
   costs a small fraction. The wrapper's sway stays a CSS animation. Browsers whose canvas can't blur
   keep the SVG with its CSS animations. */
(function () {
  var svg = document.querySelector('.hero-band');
  if (!svg) return;
  var move = svg.parentElement;
  var hero = document.querySelector('.hero');

  /* can this browser blur on a canvas? draw a blurred dot and look for spread */
  function canvasBlurWorks() {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 20;
      var x = c.getContext('2d');
      if (!x || !('filter' in x)) return false;
      x.filter = 'blur(3px)'; x.fillStyle = '#000'; x.fillRect(9, 9, 2, 2);
      return x.getImageData(2, 10, 1, 1).data[3] > 0;
    } catch (e) { return false; }
  }
  if (!canvasBlurWorks()) return;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var D = 'M 88 -50 C 116 140 150 210 315 258 C 480 306 640 378 795 452 C 1000 550 1220 500 1560 610';
  var path = new Path2D(D);
  var MARGIN = 0.16; /* the band runs past the box (up to about 13%), and the SVG drew that overflow too */

  var canvas = document.createElement('canvas');
  canvas.className = 'hero-band-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  var ctx = canvas.getContext('2d');
  var off = document.createElement('canvas');
  var octx = off.getContext('2d');
  move.appendChild(canvas);
  svg.style.display = 'none';

  var W = 0, H = 0, k = 3, blur = 38;
  function measure() {
    W = move.clientWidth; H = move.clientHeight;
    var cs = getComputedStyle(svg);
    var m = /blur\(([\d.]+)px\)/.exec(cs.filter);
    blur = m ? parseFloat(m[1]) : 38;
    canvas.style.opacity = cs.opacity;
    k = Math.max(2, blur / 10); /* css pixels per canvas pixel: about 3.8 on desktop, 2.6 on phones */
    var cw = Math.max(1, Math.ceil(W * (1 + 2 * MARGIN) / k));
    var ch = Math.max(1, Math.ceil(H * (1 + 2 * MARGIN) / k));
    canvas.width = off.width = cw;
    canvas.height = off.height = ch;
  }

  /* CSS ease-in-out is cubic-bezier(.42, 0, .58, 1) */
  function easeInOut(p) {
    var t = p;
    for (var i = 0; i < 6; i++) {
      var x = 3 * 0.42 * t * (1 - t) * (1 - t) + 3 * 0.58 * t * t * (1 - t) + t * t * t - p;
      var dx = 3 * 0.42 * (1 - t) * (1 - t) + 6 * (0.58 - 0.42) * t * (1 - t) + 3 * (1 - 0.58) * t * t;
      if (Math.abs(dx) < 1e-6) break;
      t -= x / dx;
    }
    t = Math.min(1, Math.max(0, t));
    return 3 * t * t * (1 - t) + t * t * t; /* y with y1 = 0, y2 = 1 */
  }

  var grad;
  function draw(sec) {
    var width, offset;
    if (reduced) { width = null; offset = 0; }
    else {
      var n = Math.floor(sec / 12), p = (sec % 12) / 12;
      if (n % 2) p = 1 - p;
      width = 98 + 40 * easeInOut(p);
      offset = -2480 * ((sec % 17) / 17);
    }
    var sx = W / 1440 / k, sy = H / 900 / k;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, off.width, off.height);
    octx.setTransform(sx, 0, 0, sy, W * MARGIN / k, H * MARGIN / k);
    if (!grad) {
      grad = octx.createLinearGradient(60, 0, 1420, 600);
      grad.addColorStop(0, 'rgba(12, 34, 242, 0)');
      grad.addColorStop(0.18, 'rgba(20, 49, 238, 0.26)');
      grad.addColorStop(0.42, 'rgba(31, 166, 224, 0.32)');
      grad.addColorStop(0.62, 'rgba(20, 49, 238, 0.24)');
      grad.addColorStop(0.84, 'rgba(47, 180, 230, 0.18)');
      grad.addColorStop(1, 'rgba(12, 34, 242, 0)');
    }
    octx.lineCap = 'round';
    octx.setLineDash([]);
    octx.globalAlpha = 1;
    octx.strokeStyle = grad;
    octx.lineWidth = width === null ? 118 : width;
    octx.stroke(path);
    octx.setLineDash([340, 900]);
    octx.lineDashOffset = offset;
    octx.globalAlpha = 0.24;
    octx.strokeStyle = '#3FB6E8';
    octx.lineWidth = width === null ? 82 : width;
    octx.stroke(path);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = 'blur(' + (blur / k) + 'px)';
    ctx.drawImage(off, 0, 0);
    ctx.filter = 'none';
  }

  /* The clock is the wrapper's own sway animation, so the breathing and flowing stay in step with the
     sway exactly as the CSS animations did (they all start together and pause together off screen).
     Without the Web Animations API it falls back to its own clock. */
  var sway = null;
  function swayTime() {
    if (!sway || sway.playState === 'idle') {
      sway = move.getAnimations ? move.getAnimations().filter(function (a) { return a.animationName === 'bandSway'; })[0] || null : null;
    }
    return sway && sway.currentTime !== null ? sway.currentTime / 1000 : null;
  }
  var elapsed = 0, last = null, raf = 0, visible = true;
  function frame(now) {
    var t = swayTime();
    if (t === null) { if (last !== null) elapsed += (now - last) / 1000; t = elapsed; }
    else elapsed = t;
    last = now;
    draw(t);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && !reduced) { last = null; raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  measure(); draw(0);
  if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); draw(elapsed); }).observe(move);
  else window.addEventListener('resize', function () { measure(); draw(elapsed); });
  if (hero) hero.addEventListener('cw:visibility', function (e) { visible = e.detail.visible; visible ? start() : stop(); });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : (visible && start()); });
  start();
})();
