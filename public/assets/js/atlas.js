/* RWD — the atlas
   The projects page as one screen you move around. Leaflet over CARTO's
   unlabelled dark basemap, tinted gold by CSS; every pin is the RWD badge;
   the reticle at the centre names the nearest place RWD builds in, the way
   the Portland map named the district you were over.

   Data comes from the page as JSON — the server already knows every project,
   so the browser is not asked to work it out again. */

(function () {
  'use strict';

  var root = document.getElementById('page-atlas');
  var box = document.getElementById('at-map');
  var data = document.getElementById('at-data');
  if (!root || !box || !data || typeof L === 'undefined') return;

  var PINS = JSON.parse(data.textContent);
  if (!PINS.length) return;

  var CITY = [13.05, 80.20];

  /* ---- The badge --------------------------------------------------------
     The same geometry as the homepage footprint's pin: a disc carrying the
     wordmark under the two dots, tapering to a point so it still aims at a
     place. Built from the circle and its two tangents from the tip, so the
     taper meets the disc cleanly at any size. */
  var BADGE =
    '<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true">' +
    '<path class="at-ringc" d="M5.78 27.32A17 17 0 1 1 34.22 27.32L20 49Z"/>' +
    '<path class="at-body" d="M8.01 25.61A14.2 14.2 0 1 1 31.99 25.61L20 44.5Z"/>' +
    '<circle class="at-dot-g" cx="17.2" cy="13" r="2"/>' +
    '<circle class="at-dot-b" cx="22.8" cy="13" r="2"/>' +
    '<text class="at-word" x="20" y="25" text-anchor="middle"' +
    ' textLength="20" lengthAdjust="spacingAndGlyphs">RWD</text></svg>';

  /* ---- Map -------------------------------------------------------------- */
  var map = L.map(box, {
    zoomControl: false,
    attributionControl: true,
    zoomSnap: 0.25,
    minZoom: 7,
    maxZoom: 17
  });
  /* A view before anything else. Leaflet renders no tiles and builds no
     marker elements until the map has a centre and a zoom, so adding layers
     first left the screen black and every getElement() undefined. fit()
     frames the portfolio properly a moment later. */
  map.setView(CITY, 10);
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  /* The same tiles the homepage footprint uses — OpenStreetMap's own, which
     need no key and are already proven on this site. CARTO's basemaps are
     gated now and serve an "API KEY REQUIRED" watermark instead.

     OSM ships light, so atlas.css inverts it and spins the hue back round —
     the standard dark-map treatment — then warms it to the brand's gold. */
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  /* Pins that share a spot stand side by side rather than one on top of the
     other: each is shifted a badge's width along, on screen, so they stay
     apart at every zoom. */
  PINS.forEach(function (p) {
    var mates = PINS.filter(function (q) {
      return Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]) < 0.012;
    });
    p.dx = mates.length > 1 ? Math.round((mates.indexOf(p) - (mates.length - 1) / 2) * 32) : 0;
  });

  var markers = {};
  PINS.forEach(function (p) {
    var m = L.marker(p.at, {
      riseOnHover: true,
      keyboard: true,
      icon: L.divIcon({
        className: 'at-pin' + (p.soon ? ' is-soon' : ''),
        html: BADGE,
        iconSize: [40, 50],
        iconAnchor: [20 - p.dx, 49]
      })
    }).addTo(map);

    m.on('click', function () { select(p.id); });
    var el = m.getElement();
    if (el) el.setAttribute('aria-label', p.name + ', ' + p.place);
    markers[p.id] = m;

    /* Our own label beside the badge — the only words on the map are places
       RWD builds in. */
    L.marker(p.at, {
      interactive: false,
      icon: L.divIcon({
        className: 'at-label',
        html: p.place,
        iconSize: [0, 0],
        iconAnchor: [-14 + p.dx, 34]
      })
    }).addTo(map);
  });

  /* ---- Framing ----------------------------------------------------------
     Chennai, not Tamil Nadu. Fitting every pin pulls the view out to take in
     Kodaikanal and Vatalagundu, which leaves the twenty projects that matter
     as one knot on the coast. The city is the opening view and the rest is a
     zoom away — the same judgement the homepage footprint makes. */
  var CITY_R = 0.75;                       // degrees; within this is Chennai's
  function nearCity(p) {
    return Math.hypot(p.at[0] - CITY[0], p.at[1] - CITY[1]) < CITY_R;
  }
  function fit() {
    var local = PINS.filter(nearCity);
    var pts = (local.length ? local : PINS).map(function (p) { return p.at; });
    map.fitBounds(L.latLngBounds(pts), { padding: [110, 110], maxZoom: 13 });
  }
  fit();

  var far = function () { box.classList.toggle('is-far', map.getZoom() < 9.5); };
  map.on('zoom', far);
  far();

  /* ---- The readout ------------------------------------------------------
     Whatever the reticle is over, name the nearest place RWD builds in.
     Distance is measured on the map's own projection, so it is real
     kilometres rather than degrees. */
  var kName = document.getElementById('at-where-v');
  var kDist = document.getElementById('at-where-d');

  function readout() {
    var c = map.getCenter(), best = null, bestD = Infinity;
    PINS.forEach(function (p) {
      var d = c.distanceTo(L.latLng(p.at[0], p.at[1]));
      if (d < bestD) { bestD = d; best = p; }
    });
    if (!best) return;
    kName.textContent = best.place;
    var km = bestD / 1000;
    kDist.textContent = km < 0.6
      ? best.name
      : km.toFixed(km < 10 ? 1 : 0) + ' km · ' + best.name;
  }
  map.on('move', readout);
  readout();

  /* ---- Filter ----------------------------------------------------------- */
  var chips = Array.prototype.slice.call(root.querySelectorAll('.at-chip'));
  var filter = 'all';

  function applyFilter() {
    PINS.forEach(function (p) {
      var on = filter === 'all'
        || (filter === 'soon' && p.soon)
        || (!p.soon && p.status === filter);
      var el = markers[p.id].getElement();
      if (el) el.classList.toggle('is-dim', !on);
    });
  }

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      filter = c.dataset.filter;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      applyFilter();
      close();
    });
  });

  /* ---- The card --------------------------------------------------------- */
  var card = document.getElementById('at-card');
  var body = document.getElementById('at-card-body');
  var current = null;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function select(id) {
    var p = PINS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;

    Object.keys(markers).forEach(function (k) {
      var el = markers[k].getElement();
      if (el) el.classList.toggle('is-on', k === id);
    });

    var tag = p.soon ? 'Coming soon' : p.status === 'ongoing' ? 'Now selling' : 'Delivered';
    var meta = [];
    if (p.price) meta.push('<span class="at-price">' + esc(p.price) + '</span>');
    if (p.rera) meta.push('<span class="at-rera">RERA ' + esc(p.rera) + '</span>');

    body.innerHTML =
      /* No render, no empty well: an announced project has no picture, and a
         blank 16:10 box above its name reads as an image that failed. The
         status badge moves inline instead. */
      (p.img
        ? '<div class="at-card-shot"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '">' +
          '<span class="at-card-tag' + (p.status === 'ongoing' ? ' is-on' : '') + '"><i></i>' + tag + '</span></div>'
        : '') +
      '<div class="at-card-in">' +
        (p.img ? '' : '<p class="at-card-flag"><i></i>' + tag + '</p>') +
        '<p class="at-card-loc">' + esc(p.place) + '</p>' +
        '<h2>' + esc(p.name) + '</h2>' +
        (p.tagline ? '<p class="at-card-say">' + esc(p.tagline) + '</p>' : '') +
        (p.spec ? '<p class="at-card-spec">' + esc(p.spec) + '</p>' : '') +
        (meta.length ? '<p class="at-card-meta">' + meta.join('') + '</p>' : '') +
        (p.href
          ? '<a class="at-card-go" href="' + esc(p.href) + '"' +
            (p.external ? ' target="_blank" rel="noopener"' : '') + '>' +
            (p.external ? 'Visit project site' : 'View project') +
            '<i>' + (p.external ? '↗' : '→') + '</i></a>'
          : '<p class="at-card-soon">Announced. Register your interest and we will ' +
            'come to you first when it opens.</p>') +
      '</div>';

    card.classList.add('is-open');
    current = id;
    root.dispatchEvent(new Event('rwd:panning'));
    map.panTo(p.at, { animate: true, duration: 0.6 });
    map.once('moveend', function () { root.dispatchEvent(new Event('rwd:panned')); });
    hint.classList.add('is-gone');
  }

  function close() {
    card.classList.remove('is-open');
    current = null;
    Object.keys(markers).forEach(function (k) {
      var el = markers[k].getElement();
      if (el) el.classList.remove('is-on');
    });
  }

  document.getElementById('at-card-x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && current) close();
  });

  /* ---- Drift -------------------------------------------------------------
     The view travels toward the pointer, so the reticle behaves like a cursor
     moving over the city rather than a mark on a picture you have to haul
     about. The middle of the screen is dead — nothing moves while you are
     reading the centre — and past that the speed ramps quadratically, so it
     eases in instead of lurching the moment you cross the line.

     Pointer only: on a touch screen there is no hover to read, and a reduced
     motion preference means exactly this sort of thing. Dragging and the
     pan that follows a pin selection both suspend it, so it never fights the
     visitor for the wheel. */
  var FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (FINE && !STILL) {
    var DEAD = 0.42;        // of the half-size: the still middle
    var MAX = 12;           // px per frame at the very edge
    var px = 0, py = 0, over = false, frame = 0, held = false;

    var ramp = function (v) {
      var a = Math.abs(v);
      if (a <= DEAD) return 0;
      var t = (a - DEAD) / (1 - DEAD);
      return (v < 0 ? -1 : 1) * t * t * MAX;
    };

    var step = function () {
      frame = 0;
      if (!over || held) return;
      var dx = ramp(px), dy = ramp(py);
      if (dx || dy) map.panBy([dx, dy], { animate: false });
      frame = requestAnimationFrame(step);
    };

    /* mousemove rather than pointermove: a mouse fires both, and the media
       query above has already excluded anything that is not one. */
    box.addEventListener('mousemove', function (e) {
      var r = box.getBoundingClientRect();
      px = ((e.clientX - r.left) / r.width) * 2 - 1;
      py = ((e.clientY - r.top) / r.height) * 2 - 1;
      over = true;
      if (!frame) frame = requestAnimationFrame(step);
    });
    box.addEventListener('mouseleave', function () { over = false; });

    map.on('dragstart', function () { held = true; });
    map.on('dragend', function () { held = false; if (over && !frame) frame = requestAnimationFrame(step); });

    /* The card's own pan is an animation; drifting through it would fight it. */
    root.addEventListener('rwd:panning', function () { held = true; });
    root.addEventListener('rwd:panned', function () {
      held = false;
      if (over && !frame) frame = requestAnimationFrame(step);
    });
  }

  /* ---- Hint ------------------------------------------------------------- */
  var hint = document.getElementById('at-hint');
  map.on('movestart', function () { hint.classList.add('is-gone'); });
  setTimeout(function () { hint.classList.add('is-gone'); }, 9000);

  addEventListener('resize', function () { map.invalidateSize(); });
}());
