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

  /* ---- Projects ---------------------------------------------------------
     On a fine pointer CSS already opens this on hover; the class is for
     keyboard, touch, and for holding it open after a deliberate click.
  ---------------------------------------------------------------------- */

  var proj   = document.getElementById('projects');
  var subBtn = proj && proj.querySelector('.subtoggle');

  function setSub(open) {
    if (!proj) return;
    proj.classList.toggle('open', open);
    subBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  if (subBtn) {
    subBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setSub(!proj.classList.contains('open'));
    });

    /* Any destination closes it — the router swaps the page underneath, and
       a panel left hanging over the new one reads as a bug. */
    proj.addEventListener('click', function (e) {
      if (e.target.closest('a')) setSub(false);
    });

    document.addEventListener('click', function (e) {
      if (!nav.contains(e.target)) setSub(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (proj.classList.contains('open')) { setSub(false); subBtn.focus(); }
    });
  }

  /* ---- The scrub bar ----------------------------------------------------
     It belongs to the hero; retire it past the track.
  ---------------------------------------------------------------------- */

  var track = document.querySelector('.track');
  var prog  = document.querySelector('.progress');

  if (prog && track) {
    var tick = 0;
    window.addEventListener('scroll', function () {
      if (tick) return;
      tick = requestAnimationFrame(function () {
        tick = 0;
        prog.classList.toggle('done', track.getBoundingClientRect().bottom <= 0);
      });
    }, { passive: true });
  }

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
