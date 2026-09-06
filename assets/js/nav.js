/* RWD — header
   Two things the site's own script does not do: the Projects dropdown, and
   swapping the header from frost to solid as the headline arrives. The
   mobile drawer and the page router belong to the inline script in
   index.html and are left alone. */

(function () {
  'use strict';

  var nav = document.querySelector('header');
  if (!nav) return;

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

  /* ---- Frost to solid ---------------------------------------------------
     Keyed to the curtain rather than to a pixel count, so changing the
     scroll pace or the track height cannot leave the switch firing at the
     wrong moment. Away from the home page there is no curtain in the
     layout and the bar is simply solid throughout.
  ---------------------------------------------------------------------- */

  var track   = document.querySelector('.track');
  var prog    = document.querySelector('.progress');
  var curtain = document.querySelector('.curtain');

  /* Frosted while something dark and full-bleed is behind the bar, solid on
     paper. Two things qualify: the scroll film on the home page, and a
     project page's hero plate. The plate is queried every time rather than
     cached, because the router rebuilds that page's markup on every visit. */
  /* Every section of the site that is laid on ink rather than on paper. The
     bar has to know which one it is currently sitting on — the site alternates
     light and dark bands, and a paper bar over the stat band or the Chairman
     band is the same mistake as a white bar over a render. */
  var DARK = '.curtain, .stats, .band-dark, .cta-band, .pj-hero, footer';

  function overDark() {
    var h = nav.offsetHeight;
    var els = document.querySelectorAll(DARK);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      /* offsetParent is null for anything on a hidden page — but it is also
         null for position:fixed, so this can only be used to skip, never to
         decide. The rect below is what actually decides. */
      if (el.offsetParent === null && !el.getClientRects().length) continue;
      var r = el.getBoundingClientRect();
      if (r.top < h && r.bottom > 0) return true;  // spans the bar
    }
    return false;
  }

  /* The home page's dark run is the film, the curtain over it and the stat
     band — one continuous stretch from the top of the document to the bottom
     of .stats. Measuring that as a single number beats scanning rectangles:
     the film is position:fixed and the curtain is transparent, so neither
     reports anything useful about what the bar is actually sitting on. */
  function overHeroRun() {
    var home = document.getElementById('page-home');
    if (!home || !home.classList.contains('current')) return false;
    var stats = document.querySelector('.stats');
    if (!stats) return false;
    var end = stats.offsetTop + stats.offsetHeight;
    return window.scrollY + nav.offsetHeight < end;
  }

  function tint() {
    /* Three states, because there are three things the bar can sit on.

         frosted  the scroll film — translucent, so the picture is not boxed in
         plate    any other dark band — solid ink. Frosting a still image only
                  washes the bar out to grey and takes the labels with it
         solid    paper, everywhere else

       Queried live rather than cached: the router rebuilds the project page's
       markup on every visit, so held references go stale. */
    var onFilm = curtain && curtain.offsetParent !== null;
    var frosted = onFilm &&
      curtain.getBoundingClientRect().top > window.innerHeight * 0.5;

    var dark = !frosted && (overHeroRun() || overDark());

    nav.classList.toggle('plate', dark);
    nav.classList.toggle('solid', !frosted && !dark);
  }

  var tick = 0;
  window.addEventListener('scroll', function () {
    if (tick) return;
    tick = requestAnimationFrame(function () {
      tick = 0;
      tint();
      /* The scrub bar belongs to the hero; retire it past the track. */
      if (prog && track) {
        prog.classList.toggle('done', track.getBoundingClientRect().bottom <= 0);
      }
    });
  }, { passive: true });

  window.addEventListener('resize', tint);
  /* The router shows and hides whole pages, which moves the curtain in and
     out of the layout with no scrolling involved. */
  window.addEventListener('hashchange', function () { setTimeout(tint, 0); });

  tint();   // a reload partway down the page must not start out frosted

  /* This file runs before the site's router, and the router is what marks the
     home page current. Until it has, the curtain sits inside a display:none
     page and reports no offsetParent — which is the same signal as being on
     another page entirely, so the bar starts solid and stays that way until
     the first scroll. Re-check the moment the page is switched on. */
  var home = document.getElementById('page-home');
  if (home && 'MutationObserver' in window) {
    new MutationObserver(tint).observe(home, {
      attributes: true, attributeFilter: ['class']
    });
  }
  window.addEventListener('load', tint);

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
