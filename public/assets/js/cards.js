/* RWD — the share disc on the project card
   The one part of the card that is not markup. Everything else it offers is
   a real href and works with this file missing; this is the only control
   that needs a script, which is why it is the only thing in it.

   The system share sheet where the browser has one, which on a phone is what
   anybody actually wants; the clipboard on a desktop, which is what the sheet
   would have offered anyway. */

(function () {
  'use strict';

  function absolute(href) {
    var a = document.createElement('a');
    a.href = href;
    return a.href;
  }

  function copied(btn) {
    btn.classList.add('is-copied');
    setTimeout(function () { btn.classList.remove('is-copied'); }, 1800);
  }

  /* Delegated, so the listing's filter can hide and show cards all day
     without anything needing to be rebound. */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.pl-share');
    if (!btn) return;
    e.preventDefault();

    var url = absolute(btn.getAttribute('data-share'));
    var title = btn.getAttribute('data-share-title') || document.title;

    if (navigator.share) {
      navigator.share({ title: title, url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { copied(btn); },
                                             function () {});
      return;
    }
    /* Neither API: put the link somewhere it can be read off and copied. */
    window.prompt('Copy this link', url);
  });
}());

/* RWD — the project carousel
   A depth stack, after React Bits' DepthCarousel, ported to plain script so
   the homepage does not take on React and GSAP for one section. The focused
   card stands in front; the ones after it recede along a rail behind and to
   the right — each a step further back, turned a little, darker and softer.

   `pos` is a float: 0 is the first card in front, 1.5 is halfway between the
   second and third. Every input — arrows, dots, keys, drag, a sideways
   trackpad swipe, a click on a card behind — moves `pos`, and layout() places
   every card from it. The loop wraps, so there is no first or last. */

(function () {
  'use strict';

  var root = document.querySelector('[data-carousel]');
  if (!root) return;

  /* The controls live in the words column beside the stack, so they are
     looked up across the whole section rather than inside the carousel. */
  var sec   = root.parentNode;
  var stage = root.querySelector('.pl-car-stage');
  var items = [].slice.call(root.querySelectorAll('.pl-car-item'));
  var dots  = [].slice.call(sec.querySelectorAll('.pl-car-dot'));
  var prev  = sec.querySelector('[data-car="prev"]');
  var next  = sec.querySelector('[data-car="next"]');
  var counter = sec.querySelector('[data-car-now]');
  var n = items.length;
  if (!stage || n < 2) return;

  var CFG = {
    depth: 220,        // px back per card
    spread: 90,        // px sideways per card, at full width
    tilt: 22,          // deg of turn on the first step back
    dir: 1,            // 1 fans right, -1 left
    visible: 4,        // cards deep before they fade out
    falloff: 0.2,      // how fast brightness, tint and blur ramp with depth
    blur: 4,           // px on the furthest visible card
    duration: 700,     // ms per move
    autoplay: 5000,    // ms between advances; 0 for none
    pull: 0            // how far the fan is pulled back toward the left, in fractions of its width; lower sits further right
  };

  var reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var pos = 0, focus = 0, scale = 1, spread = CFG.spread;
  var anim = 0;

  function clamp(v, a, b) { return Math.min(Math.max(v, a), b); }
  function wrap(i) { return ((i % n) + n) % n; }
  /* power3.out, which is what the original eases with. */
  function ease(t) { return 1 - Math.pow(1 - t, 3); }

  root.classList.add('is-depth');
  sec.classList.add('has-depth');

  function layout() {
    /* Pull the whole fan back by part of its own width so the composition,
       not just the front card, sits in the middle of the section. */
    var shift = CFG.dir * spread * CFG.visible * CFG.pull;

    for (var i = 0; i < n; i++) {
      var el = items[i];
      var d = wrap(i - pos);
      if (d > n / 2) d -= n;

      var back = Math.max(0, d);
      var shown = Math.abs(d) <= CFG.visible + 0.5;

      var tz = -CFG.depth * d;
      var tx = CFG.dir * spread * d - shift;
      var ry = CFG.dir * CFG.tilt * clamp(d, 0, 1);

      /* A card leaving the front fades as it goes past the viewer. */
      var op = shown ? (d < 0 ? Math.max(0, 1 + d) : 1) : 0;
      var bright = Math.max(0.15, 1 - back * CFG.falloff);
      var bl = Math.min(CFG.blur, back / CFG.visible * CFG.blur);

      el.style.transform = 'translate(-50%,-50%) scale(' + scale + ') translateX(' +
        tx.toFixed(2) + 'px) translateZ(' + tz.toFixed(2) + 'px) rotateY(' +
        ry.toFixed(3) + 'deg)';
      el.style.opacity = op.toFixed(3);
      /* No filter at all on the front card: a filter, even a null one, makes
         the browser rasterise the layer and the type goes soft. */
      el.style.filter = back > 0.01
        ? 'brightness(' + bright.toFixed(3) + ') blur(' + bl.toFixed(2) + 'px)'
        : 'none';
      el.style.zIndex = String(Math.round(2000 - d * 20));
      el.style.visibility = op > 0.01 ? 'visible' : 'hidden';
      el.style.pointerEvents = op > 0.05 ? 'auto' : 'none';

      var tint = el.querySelector('.pl-car-tint');
      if (tint) tint.style.opacity = clamp(back * CFG.falloff * 1.25, 0, 0.86).toFixed(3);
    }
  }

  /* Only the front card is the project: the ones behind are inert, so their
     links and buttons are out of the tab order and out of reach of a click,
     which lands on the item and brings it forward instead. */
  function mark(idx) {
    items.forEach(function (el, i) {
      var front = i === idx;
      el.classList.toggle('is-front', front);
      el.setAttribute('aria-hidden', front ? 'false' : 'true');
      var card = el.querySelector('.pl-card');
      if (card) card.inert = !front;
    });
    dots.forEach(function (b, i) {
      b.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    if (counter) counter.textContent = (idx < 9 ? '0' : '') + (idx + 1);
  }

  function tweenTo(target, animate) {
    cancelAnimationFrame(anim);
    var from = pos;
    var dur = animate && !reduced ? CFG.duration : 0;
    if (!dur) { pos = wrap(target); layout(); return; }
    var t0 = performance.now();
    (function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      pos = from + (target - from) * ease(t);
      layout();
      if (t < 1) anim = requestAnimationFrame(frame);
      else { pos = wrap(pos); layout(); }
    }(t0));
  }

  /* Takes the short way round: from the last card, "next" is one step
     forward to the first, not thirteen back. */
  function setFocus(raw, animate) {
    var idx = wrap(raw);
    var delta = wrap(idx - pos);
    if (delta > n / 2) delta -= n;
    tweenTo(pos + delta, animate !== false);
    if (idx !== focus) { focus = idx; mark(idx); }
  }
  function go(step) { setFocus(focus + step); }

  /* ---- Size --------------------------------------------------------------
     The card's width is CSS's; what changes here is how far the fan opens
     and, on a narrow screen, how much the whole stack is scaled down to keep
     it on the screen. */
  function measure() {
    var w = root.clientWidth;
    var cw = items[0].offsetWidth;
    spread = Math.min(CFG.spread, w * 0.07);
    scale = clamp(w / (cw + spread * CFG.visible * 0.7 + 40), 0.6, 1);
    layout();
  }
  if (window.ResizeObserver) new ResizeObserver(measure).observe(root);
  else window.addEventListener('resize', measure);

  /* ---- Controls ---------------------------------------------------------- */
  if (prev) prev.addEventListener('click', function () { go(-1); });
  if (next) next.addEventListener('click', function () { go(1); });
  dots.forEach(function (b, i) {
    b.addEventListener('click', function () { setFocus(i); });
  });
  items.forEach(function (el, i) {
    el.addEventListener('click', function () {
      if (i !== focus) setFocus(i);
    });
  });

  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft')  { e.preventDefault(); go(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  });

  /* Sideways trackpad swipes only. The original takes vertical wheel too,
     which on a page that scrolls would trap the visitor inside the section. */
  var wheelT = 0;
  root.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    cancelAnimationFrame(anim);
    var dx = e.deltaMode === 1 ? e.deltaX * 24 : e.deltaX;
    pos += clamp(dx / (items[0].offsetWidth * 0.9), -0.6, 0.6);
    layout();
    clearTimeout(wheelT);
    wheelT = setTimeout(function () { setFocus(Math.round(pos)); }, 130);
  }, { passive: false });

  /* ---- Drag --------------------------------------------------------------
     Flicked, not just dragged: the release velocity carries it on, so a fast
     flick passes more than one card. A press that never moves is a click and
     goes through to the card untouched. */
  var drag = null, swallow = false;

  root.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    drag = { x: e.clientX, start: pos, lastX: e.clientX,
             lastT: performance.now(), v: 0, moved: false, id: e.pointerId };
  });
  root.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var stepPx = Math.max(items[0].offsetWidth * 0.55 * scale, 40);
    var dx = e.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) <= 4) return;
      drag.moved = true;
      cancelAnimationFrame(anim);
      drag.start = pos;
      root.classList.add('is-dragging');
      try { root.setPointerCapture(drag.id); } catch (err) {}
    }
    var now = performance.now();
    drag.v = (e.clientX - drag.lastX) / Math.max(now - drag.lastT, 1);
    drag.lastX = e.clientX; drag.lastT = now;
    pos = drag.start - dx / stepPx;
    layout();
  });
  function end() {
    if (!drag) return;
    var d = drag; drag = null;
    root.classList.remove('is-dragging');
    if (!d.moved) return;
    /* The click that follows a drag would open whatever link the pointer
       was released over. */
    swallow = true;
    setTimeout(function () { swallow = false; }, 0);
    var stepPx = Math.max(items[0].offsetWidth * 0.55 * scale, 40);
    setFocus(Math.round(pos - d.v * 180 / stepPx));
  }
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('click', function (e) {
    if (swallow) { e.preventDefault(); e.stopPropagation(); swallow = false; }
  }, true);
  /* Links and images are natively draggable, and a native drag would take
     the pointer away from us mid-swipe. */
  root.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* ---- Autoplay ----------------------------------------------------------
     Only while the section is on screen and nobody is pointing at it,
     focused in it or dragging it; never for reduced motion. */
  if (CFG.autoplay && !reduced) {
    var hover = false, inside = false, seen = false;
    root.addEventListener('mouseenter', function () { hover = true; });
    root.addEventListener('mouseleave', function () { hover = false; });
    root.addEventListener('focusin',  function () { inside = true; });
    root.addEventListener('focusout', function () { inside = false; });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        seen = es[0].isIntersecting;
      }, { threshold: 0.4 }).observe(root);
    } else seen = true;
    setInterval(function () {
      if (seen && !hover && !inside && !drag && !document.hidden) go(1);
    }, CFG.autoplay);
  }

  mark(0);
  measure();
}());
