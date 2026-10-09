/* RWD — the Chennai footprint
   The homepage's map scene, carried over from index.html's renderLocations.

   A full-screen map held while the caption gives way and the view settles,
   then let go: the page carries on and the map is the visitor's to move. The
   scroll choreography is unchanged — the camera, the easing and the framing
   are the same arithmetic. What changed is where the pins come from: the
   server builds them from the projects collection and hands them over as
   JSON, instead of this file re-deriving them from a global array. */

(function () {
  'use strict';

  var scene = document.getElementById('tn-scene');
  var box = document.getElementById('tn-map');
  var caps = document.getElementById('tn-captions');
  var data = document.getElementById('tn-data');
  if (!scene || !box || !caps || !data || scene.dataset.ready) return;
  scene.dataset.ready = '1';

  var pins = JSON.parse(data.textContent);
  if (!pins.length) return;

  var TN_CITY = [13.05, 80.20], TN_CITY_R = 0.75;
  var nearCity = function (p) {
    return Math.hypot(p.at[0] - TN_CITY[0], p.at[1] - TN_CITY[1]) < TN_CITY_R;
  };

  /* Pins that share a spot — two projects on one site, a coming-soon one
     beside a finished one — stand side by side instead of one on top of the
     other: each is shifted a pin's width along, on screen, so they stay
     apart at every zoom. */
  pins.forEach(function (p) {
    var mates = pins.filter(function (q) {
      return Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]) < 0.012;
    });
    p.dx = mates.length > 1 ? Math.round((mates.indexOf(p) - (mates.length - 1) / 2) * 32) : 0;
  });

  var built = pins.filter(function (p) { return !p.soon; }).length;
  var soon = pins.length - built;

  caps.innerHTML = '<article class="tn-cap">' +
    '<p class="tn-cap-eyebrow"><span class="dots"><i></i><i></i></span>Chennai footprint</p>' +
    '<h2>Covering the length and breadth of Chennai.</h2>' +
    '<p class="tn-cap-text">From central Chennai to fast-growing western, northern and southern ' +
    'corridors, RWD has built across neighbourhoods with different needs and ' +
    'lifestyles.</p>' +
    '<p class="tn-cap-count">' + built + ' projects delivered or under way · ' + soon +
    ' coming soon</p></article>';

  var cap = caps.firstElementChild, shade = scene.querySelector('.tn-shade');

  /* Without Leaflet (the CDN failed, say) the caption stands as an ordinary
     section and the page carries on. */
  if (typeof L === 'undefined') { scene.classList.add('no-map'); return; }

  var map = null, from = null, to = null, driving = false, free = false, raf = 0, last = '';
  var smooth = function (x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  /* The pin is the logo: the RWD badge in a disc that tapers to a point, so
     it still aims at a place. Geometry is a circle and the two tangents from
     the tip, so the taper meets the disc cleanly at any size. */
  var TN_PIN =
    '<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true">' +
    '<path class="tn-ring" d="M5.78 27.32A17 17 0 1 1 34.22 27.32L20 49Z"/>' +
    '<path class="tn-body" d="M8.01 25.61A14.2 14.2 0 1 1 31.99 25.61L20 44.5Z"/>' +
    /* The logo artwork itself, centred on the disc (centre 20,18; r 14.2). */
    '<image href="/assets/media/brand/rwd-mark.png" x="8.5" y="13.4"' +
    ' width="23" height="9.24" preserveAspectRatio="xMidYMid meet"/></svg>';

  var icon = function (p) {
    return L.divIcon({
      className: 'tn-marker ' + (p.soon ? 'is-soon' : p.status === 'ongoing' ? 'is-ongoing' : 'is-built'),
      html: TN_PIN,
      iconSize: [40, 50],
      iconAnchor: [20 - p.dx, 49],
      popupAnchor: [p.dx, -44],
      tooltipAnchor: [p.dx, -48]
    });
  };

  var STATUS = { ongoing: 'Ongoing', completed: 'Completed' };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* Drawn, not photographed. A plotted development gets a lattice of plots
     either side of two avenues; anything else gets its own initial cut out in
     outline. Both are obviously diagrams, which is the point — a card with no
     render should look decided rather than unfinished, and it must never look
     like a photograph of somewhere it is not. */
  function mark(p) {
    var glyph = p.plots
      ? '<g class="og-plots">' +
        '<path d="M0 34H340M0 68H340M0 102H340M0 162H340M0 196H340"/>' +
        '<path d="M44 0V230M88 0V230M132 0V230M236 0V230M280 0V230M324 0V230"/>' +
        '</g><path class="og-ave" d="M0 132H340M186 0V230"/>'
      : '<text class="og-init" x="170" y="150" text-anchor="middle">' + esc(p.initial) + '</text>';
    return '<span class="og-mark" aria-hidden="true">' +
      '<svg viewBox="0 0 340 230" preserveAspectRatio="xMidYMid slice">' + glyph + '</svg></span>';
  }

  var card = function (p) {
    return '<div class="tn-card">' +
      '<div class="tn-card-media">' + (p.img ? '<img src="' + esc(p.img) + '" alt="">' : mark(p)) +
        '<span class="tn-card-tag ' + (p.soon ? 'is-soon' : p.status === 'ongoing' ? 'is-ongoing' : 'is-built') + '"><i></i>' +
        (p.soon ? 'Coming soon' : STATUS[p.status] || '') + '</span></div>' +
      '<div class="tn-card-body">' +
        '<p class="tn-card-loc">' + esc(p.place) + '</p>' +
        '<p class="tn-card-name">' + esc(p.name) + '</p>' +
        (p.spec ? '<p class="tn-card-spec">' + esc(p.spec) + '</p>' : '') +
        (p.href
          ? '<a class="tn-card-go" href="' + esc(p.href) + '"' +
            (p.external ? ' target="_blank" rel="noopener"' : '') + '>' +
            (p.external ? 'Visit project site' : 'View project') +
            '<i>' + (p.external ? '↗' : '→') + '</i></a>'
          : '') +
      '</div></div>';
  };

  var go = function (p) {
    if (!p.href) return;
    if (p.external) window.open(p.href, '_blank', 'noopener');
    else location.assign(p.href);
  };

  /* A card goes above its pin, unless that would run it under the header,
     when it goes below; by either edge of the screen it goes to the side
     with room. Leaflet measures from the pin's tooltip anchor, 48px above
     the tip, hence the offsets. */
  var HOVER = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var CARD_W = 260, CARD_H = 290;

  var aim = function (m) {
    var t = m.getTooltip();
    if (!t) return;
    var pt = map.latLngToContainerPoint(m.getLatLng()), w = map.getSize().x;
    var hd = document.querySelector('header');
    var head = hd ? hd.getBoundingClientRect().bottom : 0;
    var y = box.getBoundingClientRect().top + pt.y;
    var dir = pt.x < CARD_W / 2 + 20 ? 'right'
            : pt.x > w - CARD_W / 2 - 20 ? 'left'
            : y - 54 - CARD_H < head + 12 ? 'bottom' : 'top';
    t.options.direction = dir;
    t.options.offset = { top: [0, 0], bottom: [0, 52], right: [18, 14], left: [-18, 14] }[dir];
  };

  /* At state scale the pins stand small, so the Chennai crowd reads as a
     crowd rather than a heap; full size once zoomed in to where they part. */
  var far = function () { box.classList.toggle('is-far', map.getZoom() < 9); };

  /* The two ends of the move, for this screen: Chennai's pins fitted beside
     the caption, then fitted to the whole screen once the caption has gone. */
  function frame() {
    var ph = innerWidth < 760;
    var city = L.latLngBounds(pins.filter(nearCity).map(function (p) { return p.at; }));
    var a = map._getBoundsCenterZoom(city, ph
      ? { paddingTopLeft: [28, 90], paddingBottomRight: [28, Math.round(innerHeight * 0.46)], maxZoom: 13 }
      : { paddingTopLeft: [Math.min(innerWidth * 0.42, 620), 110], paddingBottomRight: [80, 70], maxZoom: 13 });
    var b = map._getBoundsCenterZoom(city, ph
      ? { paddingTopLeft: [28, 96], paddingBottomRight: [28, 130], maxZoom: 13 }
      : { paddingTopLeft: [80, 110], paddingBottomRight: [80, 70], maxZoom: 13 });
    from = { c: a.center, z: a.zoom };
    to = { c: b.center, z: b.zoom };
    /* Where the centre of the final view sits in the first one, as an offset
       from the middle of the screen. */
    from.off = map.project(to.c, from.z).subtract(map.project(from.c, from.z));
    map.off('zoom', far).on('zoom', far);
    far();
  }

  /* One move, locked on the city: the zoom changes evenly with the scroll
     while the city's point on the screen glides to the middle, so the view
     settles rather than slides. */
  function camera(t) {
    var z = from.z + (to.z - from.z) * t;
    var c = map.unproject(map.project(to.c, z).subtract(from.off.multiplyBy(1 - t)), z);
    return [c.lat, c.lng, z];
  }

  function place() {
    raf = 0;
    var r = scene.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight);
    var p = Math.min(1, Math.max(0, -r.top / span));
    /* The caption and its wash give way as the scene is scrolled, so the
       map ends clear, whole, and the visitor's. */
    var o = 1 - smooth((p - 0.25) / 0.45);
    cap.style.opacity = shade.style.opacity = o.toFixed(3);
    cap.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    cap.style.setProperty('--dy', (-p * 60).toFixed(1) + 'px');
    if (!map || !from || free) return;
    var v = camera(smooth(p / 0.88));          // lands a little early, and holds
    var key = v[0].toFixed(5) + ',' + v[1].toFixed(5) + ',' + v[2].toFixed(3);
    if (key === last) return;
    last = key; driving = true;
    map.setView([v[0], v[1]], v[2], { animate: false });
    driving = false;
  }

  var onScroll = function () { if (!raf) raf = requestAnimationFrame(place); };

  /* Built when the scene first comes near the screen, so no tiles are
     fetched for a visitor who never scrolls this far. With a mouse the map
     drags; on a phone one finger keeps scrolling the page and two pinch the
     map, so nobody is trapped on a map that fills the screen. The wheel
     always scrolls the page. */
  function build() {
    if (map) return;
    map = L.map(box, {
      zoomControl: false, scrollWheelZoom: false, zoomSnap: 0, zoomDelta: 0.5,
      dragging: !L.Browser.mobile, touchZoom: true, doubleClickZoom: true, keyboard: true
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.setView(TN_CITY, 8, { animate: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    /* With a mouse, a pin's card comes up as the pointer finds it and a
       click goes to the project; on a touch screen a tap opens the card,
       link and all. With a mouse the cards are built up front, so their
       pictures have loaded by the time anyone points at a pin. */
    pins.forEach(function (p) {
      var m = L.marker(p.at, { icon: icon(p), riseOnHover: true });
      if (HOVER) {
        var el = document.createElement('div');
        el.innerHTML = card(p);
        m.on('mouseover', function () { aim(m); })   // ahead of the tooltip's own handler, which it steers
         .bindTooltip(el.firstElementChild, { className: 'tn-tip', opacity: 1 })
         .on('click', function () { go(p); });
      } else {
        m.bindPopup(card(p), {
          className: 'tn-pop', minWidth: 260, maxWidth: 260,
          autoPanPaddingTopLeft: [16, 96], autoPanPaddingBottomRight: [16, 110]
        });
      }
      m.addTo(map);
      var el2 = m.getElement();
      if (el2) el2.setAttribute('aria-label', p.name);
    });

    /* The moment the visitor moves the map themselves, it is theirs: the
       scroll stops steering it. */
    map.on('movestart zoomstart', function () { if (!driving) free = true; });
    frame();
    last = '';
    place();
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', function () {
    if (map) { map.invalidateSize(); frame(); last = ''; }
    onScroll();
  });
  place();

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); build(); }
    }, { rootMargin: '600px 0px' });
    io.observe(scene);
  } else {
    build();
  }
}());
