/* RWD — the project sheet's section bar.
   Scroll to a section, and light the one being read. The bar runs across the
   page under the hero and sticks under the header, so it is told the
   header's height and takes its own out of every jump. Lifted out of the old
   inline `wireSheet`, with the reason for buttons-not-anchors gone: there is
   no hash router left to confuse, so these can be real anchors and still
   work with JavaScript off. The buttons stay because the markup does. */

(function () {
  'use strict';

  var rail = document.querySelector('.pj-tabs');
  if (!rail) return;

  var btns = rail.querySelectorAll('button[data-go]');
  var head = document.querySelector('body>header');

  /* The header's height changes at its breakpoints, so it is read rather
     than restated in the stylesheet. */
  function pin() {
    rail.style.setProperty('--pj-top', (head ? head.offsetHeight : 0) + 'px');
  }
  pin();
  window.addEventListener('resize', pin);

  function targetY(sec) {
    return sec.getBoundingClientRect().top + window.scrollY
         - (head ? head.offsetHeight : 0) - rail.offsetHeight - 24;
  }

  /* Something above the target can still change height while the page is
     scrolling to it — the brochure's flip book sizing itself, a lazy image
     arriving — and the jump then lands short or long. For a moment after the
     click, follow the target if it moves. */
  var follow;
  var main = document.querySelector('.pj-main');
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var sec = document.getElementById('s-' + b.dataset.go);
      if (!sec) return;
      var y = targetY(sec);
      window.scrollTo({ top: y, behavior: 'smooth' });
      if (follow) follow.disconnect();
      if (!main || !('ResizeObserver' in window)) return;
      follow = new ResizeObserver(function () {
        var now = targetY(sec);
        if (Math.abs(now - y) > 2) { y = now; window.scrollTo({ top: y, behavior: 'smooth' }); }
      });
      follow.observe(main);
      var f = follow;
      setTimeout(function () { f.disconnect(); }, 2500);
    });
  });
  /* A scroll of the user's own ends the following at once. */
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (follow) { follow.disconnect(); follow = null; } }, { passive: true });
  });

  if (!('IntersectionObserver' in window)) return;

  /* A band across the upper third: whichever section is crossing it owns the
     highlight, so it changes as a section reaches reading position rather
     than as it first peeks in from the bottom. */
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var id = e.target.id.replace('s-', '');
      btns.forEach(function (b) {
        var on = b.dataset.go === id;
        b.classList.toggle('on', on);
        /* On a narrow screen the bar scrolls sideways; keep the lit item in
           view without moving the page. */
        if (on) {
          var ul = b.closest('ul');
          var x = b.offsetLeft - (ul.clientWidth - b.offsetWidth) / 2;
          ul.scrollTo({ left: Math.max(0, x), behavior: 'smooth' });
        }
      });
    });
  }, { rootMargin: '-24% 0px -64% 0px' });

  document.querySelectorAll('.pj-sec[id]').forEach(function (s) { spy.observe(s); });
}());
