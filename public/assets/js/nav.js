/* RWD — header
   The bar's dropdowns and the phone drawer.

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
    /* The Projects panel always reopens on its groups. */
    if (!open && drill && group.contains(drill)) view('root');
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

  /* ---- Projects: groups, then a column to their right -------------------
     The panel opens on its three groups. A group opens its projects in a
     column beside them. It always reopens on the groups alone — closing by
     click, Escape or the pointer leaving all put it back.
  ---------------------------------------------------------------------- */

  var drill = nav.querySelector('.sub-drill');

  function view(name, focusEl) {
    if (!drill) return;
    drill.setAttribute('data-view', name);
    [].forEach.call(drill.querySelectorAll('.drill-go'), function (b) {
      b.setAttribute('aria-expanded', b.getAttribute('data-go') === name ? 'true' : 'false');
    });
    if (focusEl) focusEl.focus();
  }

  if (drill) {
    drill.addEventListener('click', function (e) {
      var go = e.target.closest('.drill-go');
      var back = e.target.closest('.drill-back');
      if (!go && !back) return;
      /* Keep the click from reaching the toggle's outside-click close. */
      e.stopPropagation();
      if (go) {
        /* The same group again closes its column; another swaps it. Keyboard
           users land on the first project in the column they opened. */
        var name = go.getAttribute('data-go');
        if (drill.getAttribute('data-view') === name) { view('root'); return; }
        view(name, e.detail === 0
          ? drill.querySelector('[data-pane="' + name + '"] a') : null);
      } else {
        var from = drill.getAttribute('data-view');
        view('root', drill.querySelector('.drill-go[data-go="' + from + '"]'));
      }
    });

    var group = drill.closest('.has-sub');
    /* Hover opens the panel on a fine pointer, so leaving it is a close. A
       short delay lets the reset happen after the fade, not during it. */
    group.addEventListener('mouseleave', function () {
      setTimeout(function () {
        if (!group.classList.contains('open') && !group.matches(':hover')) view('root');
      }, 220);
    });
  }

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

  /* ---- The drawer -------------------------------------------------------
     A sheet under the bar with three panes: the menu, Projects and Partner.
     A pane slides in over the menu and Back slides it away; closing always
     resets to the menu, the way the Projects panel reopens on its groups.
     The page under an open sheet does not scroll.
  ---------------------------------------------------------------------- */

  var drawer = nav.querySelector('.mobile-menu');
  var burger = nav.querySelector('.burger');

  function pane(name, focusEl) {
    drawer.setAttribute('data-view', name);
    [].forEach.call(drawer.querySelectorAll('.mm-pane'), function (p) {
      var on = p.getAttribute('data-pane') === name;
      p.inert = !on;
      if (on) p.scrollTop = 0;
    });
    if (focusEl) focusEl.focus({ preventScroll: true });
  }

  function setDrawer(open) {
    drawer.classList.toggle('open', open);
    nav.classList.toggle('menu-open', open);
    document.documentElement.classList.toggle('mm-lock', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
    if (!open) pane('root');
  }

  if (drawer && burger) {
    pane('root');

    burger.addEventListener('click', function () {
      setDrawer(!drawer.classList.contains('open'));
    });

    drawer.addEventListener('click', function (e) {
      var go = e.target.closest('.mm-go');
      var back = e.target.closest('.mm-back');
      if (go) {
        var name = go.getAttribute('data-go');
        pane(name, drawer.querySelector('[data-pane="' + name + '"] .mm-back'));
      } else if (back) {
        var from = drawer.getAttribute('data-view');
        pane('root', drawer.querySelector('.mm-go[data-go="' + from + '"]'));
      } else if (e.target.closest('a')) {
        setDrawer(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !drawer.classList.contains('open')) return;
      if (drawer.getAttribute('data-view') !== 'root') {
        var from = drawer.getAttribute('data-view');
        pane('root', drawer.querySelector('.mm-go[data-go="' + from + '"]'));
      } else {
        setDrawer(false);
        burger.focus();
      }
    });

    /* Turned to landscape or a wider window, the burger is gone; a sheet
       left open would have no way to close. */
    window.matchMedia('(min-width:821px)').addEventListener('change', function (m) {
      if (m.matches) setDrawer(false);
    });
  }

  /* ---- Scroll tracks ----------------------------------------------------
     A row that scrolls sideways — the project sheet's section strip, the
     contact form's tabs — gets a visible bar under it. Phones draw no
     scrollbar of their own, so without one nothing says the row goes on.
     The thumb is the share of the row on screen, and follows the swipe; the
     track hides itself whenever the row fits.
  ---------------------------------------------------------------------- */

  [].forEach.call(document.querySelectorAll('[data-scrolltrack]'), function (row) {
    var track = document.createElement('div');
    track.className = 'strack';
    track.setAttribute('aria-hidden', 'true');
    var thumb = document.createElement('i');
    track.appendChild(thumb);
    row.insertAdjacentElement('afterend', track);

    var queued = false;
    function draw() {
      queued = false;
      var w = row.clientWidth, sw = row.scrollWidth;
      var fits = sw <= w + 1;
      track.classList.toggle('off', fits);
      if (fits) return;
      var share = w / sw;
      thumb.style.width = (share * 100) + '%';
      thumb.style.transform = 'translateX(' + (row.scrollLeft / (sw - w) * (1 / share - 1) * 100) + '%)';
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

    row.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    window.addEventListener('load', queue);
    draw();
  });
}());
