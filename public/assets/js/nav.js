/* RWD — header
   One thing the site's own script does not do: the Projects dropdown. The
   mobile drawer and the page router belong to the inline script in
   index.html and are left alone.

   The bar no longer changes material under itself. It used to run three
   states — frosted over the scroll film, bark over the dark bands, paper
   everywhere else — and the switch is gone: it is the bark plate from the
   top of the descent to the footer, on every page. */

(function () {
  'use strict';

  var nav = document.querySelector('header');
  if (!nav) return;

  /* ---- Brown throughout -------------------------------------------------
     `plate` goes on once and never comes off, and `solid` — the paper state —
     is never set. That leaves every `.plate` and `:not(.solid)` rule in the
     stylesheets doing exactly what it already did over the dark bands, so
     nothing has to be restyled for the bar to hold one colour.
  ---------------------------------------------------------------------- */

  nav.classList.add('plate');
  nav.classList.remove('solid');

  /* ---- Dropdowns --------------------------------------------------------
     Every .has-sub in the bar, not just the Projects panel this used to look
     up by id. There are two now — Projects and Partner — and a third would
     have needed a third copy of this block.

     On a fine pointer CSS already opens them on hover; the class is for
     keyboard, touch, and for holding one open after a deliberate click.
  ---------------------------------------------------------------------- */

  var subs = [].slice.call(nav.querySelectorAll('.has-sub'));

  function setSub(group, open) {
    group.classList.toggle('open', open);
    var btn = group.querySelector('.subtoggle');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function closeAll(except) {
    subs.forEach(function (g) { if (g !== except) setSub(g, false); });
  }

  subs.forEach(function (group) {
    var btn = group.querySelector('.subtoggle');
    if (!btn) return;

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !group.classList.contains('open');
      closeAll(group);
      setSub(group, open);
    });

    /* Any destination closes it — the page changes underneath, and a panel
       left hanging over the new one reads as a bug. */
    group.addEventListener('click', function (e) {
      if (e.target.closest('a')) setSub(group, false);
    });
  });

  document.addEventListener('click', function (e) {
    if (!nav.contains(e.target)) closeAll(null);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    subs.forEach(function (g) {
      if (!g.classList.contains('open')) return;
      setSub(g, false);
      var btn = g.querySelector('.subtoggle');
      if (btn) btn.focus();
    });
  });

  /* An open drawer needs something solid behind the bar whatever the scroll
     position is. The drawer is the inline script's business; this only
     watches it. */
  var drawer = document.querySelector('.mobile-menu');
  if (drawer && 'MutationObserver' in window) {
    new MutationObserver(function () {
      nav.classList.toggle('menu-open', drawer.classList.contains('open'));
    }).observe(drawer, { attributes: true, attributeFilter: ['class'] });
  }
}());
