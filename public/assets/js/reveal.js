/* RWD Corniche — reveal
   Fades elements up as they arrive, and counts the stat figures from zero.
   Kept apart from hero.js (the scrubber) and nav.js (the header) because it
   is neither. */

(function () {
  'use strict';

  var items   = document.querySelectorAll('[data-reveal]');
  var figures = document.querySelectorAll('[data-count]');
  /* .rv is the other half of the same idea, and it was never handled here:
     the old site ran its own observeReveals() from an inline script in
     index.html, so this file only ever saw [data-reveal]. Most of the site's
     content carries .rv, so off the homepage that left whole pages sitting at
     opacity 0. One observer now drives both. */
  var reveals = document.querySelectorAll('.rv');
  if (!items.length && !figures.length && !reveals.length) return;

  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Counting up ------------------------------------------------------
     The markup already holds the finished figure, so a page with no
     JavaScript — or one that never scrolls the band into view — reads
     correctly. Counting starts by throwing that value away.
  ---------------------------------------------------------------------- */

  var COUNT_MS = 1600;

  function format(n, decimals) {
    return n.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function countUp(el) {
    var target   = parseFloat(el.getAttribute('data-count'));
    var decimals = parseInt(el.getAttribute('data-decimals'), 10) || 0;
    if (isNaN(target)) return;

    var t0 = 0;

    function step(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / COUNT_MS);
      /* Ease out quint — fast off the mark, then a long settle. A linear
         count reads like a loading spinner rather than an arrival. */
      var e = 1 - Math.pow(1 - t, 5);
      el.textContent = format(target * e, decimals);
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = format(target, decimals);   // land exactly
    }

    el.textContent = format(0, decimals);
    requestAnimationFrame(step);
  }

  /* ---- Arrival ---------------------------------------------------------- */

  /* Without IntersectionObserver the faded elements would sit at opacity 0
     forever, so hand the page back to CSS and show everything as it is. */
  if (!('IntersectionObserver' in window)) {
    document.documentElement.classList.add('no-reveal');
    Array.prototype.forEach.call(reveals, function (el) { el.classList.add('in'); });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);           // arrives once; never plays backwards

      if (e.target.hasAttribute('data-reveal')) e.target.classList.add('is-in');
      if (e.target.classList.contains('rv')) e.target.classList.add('in');

      /* The figures live inside the band, so they are counted when the band
         arrives rather than observed separately — otherwise the four would
         start at four slightly different moments. */
      var nums = e.target.querySelectorAll('[data-count]');
      if (!still) Array.prototype.forEach.call(nums, countUp);
    });
  }, {
    /* Fire a little before the element reaches the middle of the screen, so
       it is settled by the time it is the thing you are reading. */
    rootMargin: '0px 0px -18% 0px',
    threshold: 0.01
  });

  Array.prototype.forEach.call(items, function (el) { io.observe(el); });
  Array.prototype.forEach.call(reveals, function (el) { io.observe(el); });

  /* ---- The safety sweep --------------------------------------------------
     An IntersectionObserver reports what it noticed, and it does not always
     notice. Jump to an anchor, drag the scrollbar, flick a trackpad hard, or
     restore a scroll position on reload, and the browser can move a thousand
     pixels of document past the viewport without ever compositing the frames
     in between — so elements are never seen to intersect and their callbacks
     never run.

     That is a missed animation, which would be nothing. But these elements
     are held at opacity 0 waiting for that callback, so a miss is a section
     that stays blank for the rest of the visit. Most of this homepage is
     .rv, which made it most of the homepage.

     So: on scroll, anything still waiting whose top has already passed the
     bottom of the window is shown. The observer keeps doing the animating
     for everything arriving normally; this only catches what it missed. */
  var sweeping = 0;
  function sweep() {
    sweeping = 0;
    var left = document.querySelectorAll('.rv:not(.in), [data-reveal]:not(.is-in)');
    if (!left.length) {
      removeEventListener('scroll', onScroll);
      return;
    }
    Array.prototype.forEach.call(left, function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) return;
      io.unobserve(el);
      if (el.hasAttribute('data-reveal')) el.classList.add('is-in');
      if (el.classList.contains('rv')) el.classList.add('in');
      var nums = el.querySelectorAll('[data-count]');
      if (!still) Array.prototype.forEach.call(nums, countUp);
    });
  }
  function onScroll() { if (!sweeping) sweeping = requestAnimationFrame(sweep); }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();
}());
