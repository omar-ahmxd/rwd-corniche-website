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
  /* Light the item clicked straight away, rather than waiting for the scroll
     to reach it: RWD asked for the choice to show the moment it is made. */
  /* While the page scrolls to the clicked item, the sections it passes do not
     take the highlight off it. */
  var hold = 0;
  function light(id) {
    hold = Date.now() + 1500;
    btns.forEach(function (o) { o.classList.toggle('on', o.dataset.go === id); });
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var sec = document.getElementById('s-' + b.dataset.go);
      if (!sec) return;
      light(b.dataset.go);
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
    window.addEventListener(ev, function () { hold = 0; if (follow) { follow.disconnect(); follow = null; } }, { passive: true });
  });

  /* Floor plans behind a registration (ongoing projects). Any form on this
     page that is delivered unlocks them — the visit form counts too — and
     the unlock is remembered for this project in this browser. */
  var gate = document.querySelector('[data-plan-gate]');
  if (gate) {
    var KEY = 'rwd-plans:' + gate.getAttribute('data-plan-gate');
    var dlg = gate.querySelector('dialog');
    /* "Click to view" — or a click anywhere on the blurred plans — opens the
       registration in a pop-up. */
    var openForm = function () {
      if (!dlg || !gate.classList.contains('is-locked')) return;
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      var first = dlg.querySelector('input[name="name"]');
      if (first) first.focus();
    };
    var closeForm = function () {
      if (!dlg) return;
      if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
    };
    gate.querySelectorAll('[data-plan-open]').forEach(function (b) { b.addEventListener('click', openForm); });
    gate.addEventListener('click', function (e) {
      if (e.target.closest('.pj-plans')) openForm();
    });
    if (dlg) {
      dlg.querySelector('[data-plan-close]').addEventListener('click', closeForm);
      /* A click on the dimmed backdrop (the dialog itself, outside its box). */
      dlg.addEventListener('click', function (e) { if (e.target === dlg) closeForm(); });
    }
    var unlock = function () {
      closeForm();
      gate.classList.remove('is-locked');
      gate.querySelectorAll('a[data-href]').forEach(function (a) {
        a.href = a.getAttribute('data-href');
        a.target = '_blank';
        a.removeAttribute('tabindex');
      });
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* private mode: unlocked for this visit only */ }
    };
    var seen = false;
    try { seen = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked */ }
    if (seen) unlock();
    document.addEventListener('rwd:lead-sent', unlock);
  }

  /* The scroll indicator under the section bar: the thumb's width is the
     share of tabs in view, its place how far along they are scrolled. */
  var tabsNav = document.querySelector('.pj-tabs');
  var strip = tabsNav && tabsNav.querySelector('ul');
  var track = tabsNav && tabsNav.querySelector('.pj-tabs-bar');
  if (strip && track) {
    var thumb = track.querySelector('i');
    var paint = function () {
      var over = strip.scrollWidth - strip.clientWidth;
      tabsNav.classList.toggle('is-scrolly', over > 2);
      tabsNav.classList.toggle('can-prev', over > 2 && strip.scrollLeft > 4);
      tabsNav.classList.toggle('can-next', over > 2 && strip.scrollLeft < over - 4);
      if (over <= 2) return;
      var w = Math.max(24, track.clientWidth * strip.clientWidth / strip.scrollWidth);
      thumb.style.width = w + 'px';
      thumb.style.transform = 'translateX(' + ((track.clientWidth - w) * strip.scrollLeft / over) + 'px)';
    };
    strip.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
    paint();
    /* The arrows step the tabs along by most of a view. */
    tabsNav.querySelectorAll('[data-tabs-step]').forEach(function (b) {
      b.addEventListener('click', function () {
        strip.scrollBy({ left: Number(b.getAttribute('data-tabs-step')) * strip.clientWidth * 0.7, behavior: 'smooth' });
      });
    });
    /* Drag (or click) the indicator to scroll the tabs. */
    var drag = function (e) {
      var r = track.getBoundingClientRect();
      var f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      strip.scrollLeft = f * (strip.scrollWidth - strip.clientWidth);
    };
    track.addEventListener('pointerdown', function (e) {
      track.setPointerCapture(e.pointerId); drag(e);
      track.addEventListener('pointermove', drag);
    });
    track.addEventListener('pointerup', function () { track.removeEventListener('pointermove', drag); });
  }

  /* The free site visit pop-up: the edge tab, the phone bar's Visit and the
     closing button open it. The phone one is a link (its fallback without
     JavaScript), so it must not also navigate. */
  var vdlg = document.getElementById('visit-dlg');
  if (vdlg) {
    var vclose = function () { if (vdlg.close) vdlg.close(); else vdlg.removeAttribute('open'); };
    /* Delegated: the phone bar is drawn after this script runs, so a
       per-button listener would never reach it. */
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-visit-open]');
      if (!b) return;
      e.preventDefault();
      if (vdlg.showModal) vdlg.showModal(); else vdlg.setAttribute('open', '');
      var first = vdlg.querySelector('input[name="name"]');
      if (first) first.focus();
    });
    vdlg.querySelector('[data-visit-close]').addEventListener('click', vclose);
    vdlg.addEventListener('click', function (e) { if (e.target === vdlg) vclose(); });
  }

  if (!('IntersectionObserver' in window)) return;

  /* A band across the upper third: whichever section is crossing it owns the
     highlight, so it changes as a section reaches reading position rather
     than as it first peeks in from the bottom. */
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting || Date.now() < hold) return;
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
