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

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* The one status class every pin and badge carries. */
  function stage(p) {
    return p.soon ? 'is-soon' : p.status === 'ongoing' ? 'is-ongoing' : 'is-done';
  }

  function label(p) {
    return p.soon ? 'Coming soon' : p.status === 'ongoing' ? 'Now selling' : 'Delivered';
  }

  /* With a mouse, a pin shows its project as the pointer finds it — the same
     courtesy the homepage footprint extends. On a touch screen there is no
     hover to read, so a tap opens the full panel instead and this is never
     built. */
  var HOVER = matchMedia('(hover:hover) and (pointer:fine)').matches;

  function tip(p) {
    return '<div class="at-tip-in">' +
      (p.img
        ? '<div class="at-tip-shot"><img src="' + esc(p.img) + '" alt=""></div>'
        : '') +
      '<div class="at-tip-body">' +
        '<p class="at-tip-tag ' + stage(p) + '"><i></i>' +
          label(p) + '</p>' +
        '<p class="at-tip-name">' + esc(p.name) + '</p>' +
        '<p class="at-tip-loc">' + esc(p.place) + '</p>' +
        (p.spec ? '<p class="at-tip-spec">' + esc(p.spec) + '</p>' : '') +
      '</div></div>';
  }

  /* ---- The badge --------------------------------------------------------
     The same geometry as the homepage footprint's pin: a disc carrying the
     wordmark under the two dots, tapering to a point so it still aims at a
     place. Built from the circle and its two tangents from the tip, so the
     taper meets the disc cleanly at any size. */
  var BADGE =
    '<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true">' +
    '<path class="at-ringc" d="M5.78 27.32A17 17 0 1 1 34.22 27.32L20 49Z"/>' +
    '<path class="at-body" d="M8.01 25.61A14.2 14.2 0 1 1 31.99 25.61L20 44.5Z"/>' +
    /* The logo artwork itself, centred on the disc (centre 20,18; r 14.2). */
    '<image href="/assets/media/brand/rwd-mark.png" x="8.5" y="13.4"' +
    ' width="23" height="9.24" preserveAspectRatio="xMidYMid meet"/></svg>';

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
        className: 'at-pin ' + stage(p),
        html: BADGE,
        iconSize: [40, 50],
        iconAnchor: [20 - p.dx, 49]
      })
    }).addTo(map);

    m.on('click', function () { select(p.id); });

    if (HOVER) {
      m.bindTooltip(tip(p), {
        className: 'at-tip',
        opacity: 1,
        direction: 'top',
        offset: [p.dx, -46]
      });
      /* Near the top of the screen the card would run under the fixed bar,
         so it flips below the pin instead. Decided as the pointer arrives,
         ahead of Leaflet's own handler, which then honours it. */
      m.on('mouseover', function () {
        var t = m.getTooltip();
        if (!t) return;
        var pt = map.latLngToContainerPoint(m.getLatLng());
        var low = pt.y < 250;
        t.options.direction = low ? 'bottom' : 'top';
        t.options.offset = low ? [p.dx, 6] : [p.dx, -46];
      });
    }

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

  function select(id) {
    var p = PINS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;

    Object.keys(markers).forEach(function (k) {
      var el = markers[k].getElement();
      if (el) el.classList.toggle('is-on', k === id);
    });

    var tag = p.soon ? 'Coming soon' : p.status === 'ongoing' ? 'Now selling' : 'Delivered';
    var meta = [];
    if (p.rera) meta.push('<span class="at-rera">RERA ' + esc(p.rera) + '</span>');

    body.innerHTML =
      /* No render, no empty well: an announced project has no picture, and a
         blank 16:10 box above its name reads as an image that failed. The
         status badge moves inline instead. */
      (p.img
        ? '<div class="at-card-shot"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '">' +
          '<span class="at-card-tag ' + stage(p) + '"><i></i>' + tag + '</span></div>'
        : '') +
      '<div class="at-card-in">' +
        (p.img ? '' : '<p class="at-card-flag ' + stage(p) + '"><i></i>' + tag + '</p>') +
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
            'come to you first when it opens.</p>' +
            (p.ask ? '<a class="at-card-go" href="' + esc(p.ask) + '">Register interest<i>→</i></a>' : '')) +
      '</div>';

    card.classList.add('is-open');
    current = id;
    map.panTo(p.at, { animate: true, duration: 0.6 });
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

  /* ---- Hint ------------------------------------------------------------- */
  var hint = document.getElementById('at-hint');
  map.on('movestart', function () { hint.classList.add('is-gone'); });
  setTimeout(function () { hint.classList.add('is-gone'); }, 9000);

  addEventListener('resize', function () { map.invalidateSize(); });
}());
