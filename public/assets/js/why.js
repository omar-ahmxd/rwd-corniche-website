/* RWD — Why RWD
   A card carousel after React Bits' Carousel, without its 3D turn and
   without autoplay: one card in the frame, the track slides between them.
   Drag or swipe it, click a dot, or use the arrow keys on the frame.

   Written so the section is correct without it: the stylesheet ships the
   track as a sideways scroller that snaps to a card, and this script only
   switches it over (by adding .is-js) once it is running. */

(function () {
  'use strict';

  var root = document.getElementById('why');
  if (!root) return;

  var frame = root.querySelector('.why-frame');
  var track = root.querySelector('.why-track');
  var cards = [].slice.call(root.querySelectorAll('.why-card'));
  var dots = [].slice.call(root.querySelectorAll('.why-dot'));
  if (!frame || !track || cards.length < 2) return;

  root.classList.add('is-js');

  /* Every solid stroke in the drawings gets a path length of 1, so the
     stylesheet can draw it in with one dash offset whatever its real
     length. Dashed strokes keep their own pattern and fade in instead. */
  root.querySelectorAll('.wy-art :is(path,circle,rect)').forEach(function (el) {
    if (el.closest('.wy-dash') || el.classList.contains('wy-dash')) return;
    el.setAttribute('pathLength', '1');
    el.classList.add('wy-draw');
  });
  frame.setAttribute('tabindex', '0');

  var at = 0;
  /* The first card waits to play in until the section is on screen. */
  var seen = !('IntersectionObserver' in window);

  /* One card's width plus the gap between cards — read, not assumed, so the
     stylesheet stays in charge of both. */
  function step() {
    var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return cards[0].getBoundingClientRect().width + gap;
  }

  function place(offset) {
    track.style.transform = 'translate3d(' + (-at * step() + (offset || 0)) + 'px,0,0)';
  }

  function go(i) {
    at = Math.max(0, Math.min(cards.length - 1, i));
    track.classList.remove('is-dragging');
    place(0);
    cards.forEach(function (c, j) {
      c.setAttribute('aria-hidden', j === at ? 'false' : 'true');
      /* is-on plays the card in: picture, drawing, words. */
      c.classList.toggle('is-on', seen && j === at);
    });
    dots.forEach(function (d, j) {
      d.classList.toggle('is-on', j === at);
      d.setAttribute('aria-current', j === at ? 'true' : 'false');
    });
  }

  dots.forEach(function (d, i) {
    d.addEventListener('click', function () { go(i); });
  });

  frame.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(cards.length - 1); }
  });

  /* Drag: the track follows the pointer, with resistance past either end,
     and a flick or a drag past a fifth of a card moves one card on. */
  var startX = 0, startY = 0, dx = 0, t0 = 0, dragging = false, decided = false;

  frame.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    dragging = true; decided = false;
    startX = e.clientX; startY = e.clientY; dx = 0; t0 = Date.now();
  });

  frame.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var mx = e.clientX - startX, my = e.clientY - startY;
    if (!decided) {
      if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
      /* A mostly vertical move is the page scrolling; let it go. */
      if (Math.abs(my) > Math.abs(mx)) { dragging = false; return; }
      decided = true;
      track.classList.add('is-dragging');
      frame.setPointerCapture(e.pointerId);
    }
    var edge = (at === 0 && mx > 0) || (at === cards.length - 1 && mx < 0);
    dx = edge ? mx / 3 : mx;
    place(dx);
  });

  function end() {
    if (!dragging) return;
    dragging = false;
    if (!decided) return;
    var fast = Math.abs(dx) / Math.max(1, Date.now() - t0) > 0.5;
    var far = Math.abs(dx) > step() / 5;
    go(fast || far ? at + (dx < 0 ? 1 : -1) : at);
  }
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);

  /* A drag that ends over a link inside a card should not also follow it. */
  frame.addEventListener('click', function (e) {
    if (Math.abs(dx) > 6) { e.preventDefault(); e.stopPropagation(); dx = 0; }
  }, true);

  window.addEventListener('resize', function () { place(0); });

  go(0);

  if (!seen) {
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      seen = true;
      io.disconnect();
      go(at);
    }, { threshold: 0.35 });
    io.observe(frame);
  }
}());
