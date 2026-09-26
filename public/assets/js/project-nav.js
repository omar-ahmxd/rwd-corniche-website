/* RWD — the project sheet's rail.
   Scroll to a section, and light the one being read. Lifted out of the old
   inline `wireSheet`, with the reason for buttons-not-anchors gone: there is
   no hash router left to confuse, so these can be real anchors and still
   work with JavaScript off. The buttons stay because the markup does. */

(function () {
  'use strict';

  var rail = document.querySelector('.pj-nav');
  if (!rail) return;

  var btns = rail.querySelectorAll('button[data-go]');
  var head = document.querySelector('header');

  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var sec = document.getElementById('s-' + b.dataset.go);
      if (!sec) return;
      var y = sec.getBoundingClientRect().top + window.scrollY
            - (head ? head.offsetHeight : 0) - 28;
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });

  if (!('IntersectionObserver' in window)) return;

  /* A band across the upper third: whichever section is crossing it owns the
     highlight, so it changes as a section reaches reading position rather
     than as it first peeks in from the bottom. */
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var id = e.target.id.replace('s-', '');
      btns.forEach(function (b) { b.classList.toggle('on', b.dataset.go === id); });
    });
  }, { rootMargin: '-18% 0px -68% 0px' });

  document.querySelectorAll('.pj-sec[id]').forEach(function (s) { spy.observe(s); });
}());
