/* RWD — the descent
   Replaces the 181-frame scrubber. One 42.6MP plate of Corniche, held at
   close magnification, travelling from the sky down the building to the
   street as the page scrolls.

   The plate is a plain <img> moved with transform rather than a canvas
   redrawn per frame: the browser composites it on the GPU, so a 3600px image
   descends at refresh rate without JavaScript touching a pixel. */

(function () {
  'use strict';

  /* How much of the plate's width is on screen. Lower is closer: .52 sat so
     tight that the tower filled the frame with nothing around it to read
     against, and .66 still cropped the shoulders. .84 sets the tower in its
     street — the neighbours either side, the sky above it — and the jali
     screens and timber slats still read at 3600px. Much beyond this the sky
     band gets too shallow to carry the type. */
  var VISIBLE = 0.84;

  /* The tower's horizontal centre, measured off the plate band by band: it
     sits between .462 and .516 the whole height, so one value holds it framed
     for the entire descent. */
  var TOWER_X = 0.49;

  var RATIO = 7314 / 5826;          // the plate's own aspect

  /* The opening frame, measured off the framing asked for: in a 1720x1320
     window the crown lands 41% of the way down the screen and the top floors
     fill the rest. Sized off the width alone, a screen that is wide for its
     height pushed the crown to the bottom edge and opened on empty sky. */
  var CROWN    = 0.21;              // the crown's height on the plate, as a fraction of it
  var CROWN_AT = 0.41;              // where it sits on the opening screen
  var FLOORS   = 0.30;              // tower the opening must hold below it, as a fraction of the plate

  /* How far a wide screen may pull back to fit those floors in. Past this
     the plate's own edge comes into frame: with the tower centred at .49 the
     plate has to be at least vw/.98 wide. */
  var VISIBLE_MAX = 0.97;

  /* The least descent worth scrolling, in screens. A viewport too tall and
     narrow to hold the plate at the framing above gets the plate widened
     until it has this much to travel through, so the track always has a
     building moving in it rather than a still. */
  var MIN_RUN = 1;

  var frame   = document.getElementById('frame');
  var plate   = document.getElementById('plate');
  /* The plate and what lives on it (alive.js). This is what moves; the img
     inside it only loads and fills it. */
  var rig     = document.getElementById('rig') || plate;
  var track   = document.querySelector('.track');
  var keyhole = document.getElementById('keyhole');
  var hole    = document.getElementById('khhole');
  var curtain = document.querySelector('.curtain');

  var elBoot = document.getElementById('boot');
  var elFill = document.getElementById('bootfill');
  var elPct  = document.getElementById('bootpct');
  var elRot  = document.getElementById('rotate');
  var elRotT = document.getElementById('rotatetext');

  if (!frame || !plate) return;

  /* Reduced motion, or a return to the homepage in the same visit
     (components/home/Boot.astro decides): either way the page opens
     without the keyhole and without the autoplay descent. */
  var still = (window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.classList.contains('intro-skip');

  var ready = false, raf = 0, travel = 0, lift = 0;

  /* The curtain is written into the page already on screen, so its entrance
     is this file's to time rather than the page observer's. Marked here so
     that a visit where this script never runs still reads the words. */
  if (curtain) document.documentElement.classList.add('hero-live');

  /* ---- The bar waits for the door ---------------------------------------
     The key travels into the lock and the opening takes the screen; until it
     has, there is no page for a header to sit on and the bar over the plate
     is just furniture in front of the shot. It is held one height above the
     top edge for the length of the intro and dropped as the threshold is
     crossed — CSS owns the movement, this owns the moment.

     Marked on <html> from here rather than written into the markup, so the
     bar is only ever hidden when the intro is actually going to play: a
     reduced-motion visit, a page with no keyhole in it, or a script that
     never arrives all leave the bar exactly where it has always been. The
     preloader is over the whole screen at this point, so nothing of this is
     visible as a change of mind.
  ---------------------------------------------------------------------- */

  var barHeld = !!(keyhole && hole && !still);
  if (barHeld) document.documentElement.classList.add('key-intro');

  function dropBar() {
    if (!barHeld) return;
    barHeld = false;
    document.documentElement.classList.remove('key-intro');
  }

  /* Whatever happens to the sequence below — a plate that never decodes, a
     three.js that never arrives — the bar comes back. It is the site's
     navigation; it does not get to be lost with the intro. */
  setTimeout(dropBar, 12000);

  /* ---- Layout -----------------------------------------------------------
     Width is set from the viewport rather than left to the image, because the
     magnification is the point: the plate is deliberately wider than the
     screen and the overflow is what there is to descend through.
  ---------------------------------------------------------------------- */

  function fit() {
    var vw = frame.clientWidth, vh = frame.clientHeight;
    /* VISIBLE, unless that leaves too little of the tower on the opening
       screen — then pulled back until FLOORS fit, as far as VISIBLE_MAX. */
    var fitW = (1 - CROWN_AT) * vh / (FLOORS * RATIO);
    var w = Math.max(vw / VISIBLE_MAX, Math.min(vw / VISIBLE, fitW));

    /* The plate has to cover the screen and then have somewhere to go. On a
       tall, narrow viewport — a phone held upright — the width the framing
       asks for gives a plate shorter than the window: a band of ink under the
       street, and a descent with no travel in it, so the track scrolled past
       a frozen picture. Both were there before and both are now the opening
       screen, because the curtain is held over the descent rather than
       arriving after it.

       So the plate is widened until it covers the window and has a window's
       worth of height left to travel through. The tower stays centred on
       TOWER_X; what this costs is sky and neighbours at the sides, which is
       the right thing to lose on a phone and is why the hint still asks for
       landscape. A wide screen is already past this and never feels it. */
    w = Math.max(w, vh * (1 + MIN_RUN) / RATIO);
    var h = w * RATIO;

    rig.style.width = w + 'px';
    rig.style.left  = Math.round(vw / 2 - w * TOWER_X) + 'px';

    travel = Math.max(0, h - vh);
    /* The sky above the crown that the opening skips, so the crown starts at
       CROWN_AT rather than wherever the width put it. Never negative: a plate
       pushed down would open on ink. */
    lift = Math.max(0, Math.min(travel, h * CROWN - vh * CROWN_AT));
    place();
  }

  function progress() {
    if (!track) return 0;
    var max = track.offsetHeight - window.innerHeight;
    if (max <= 0) return 0;
    return Math.min(1, Math.max(0, -track.getBoundingClientRect().top / max));
  }

  function place() {
    if (!ready) return;
    var p = progress();
    var run = travel - lift;          // the descent proper, from the opening frame
    rig.style.transform =
      'translate3d(0,' + (-(lift + p * run)).toFixed(2) + 'px,0)';

    /* The hero's exit. The descent ends where the track does, and from there
       the whole hero — the plate and the words held over it — is carried up
       by whatever has been scrolled past it, so the record band slides over
       the picture rather than the picture showing through it.

       The two travel together deliberately: the curtain is part of the shot
       for as long as the shot is on screen, and it leaves with it. */
    var over = track ? window.scrollY - (track.offsetTop + track.offsetHeight -
                                         window.innerHeight) : 0;
    var off = over > 0 ? 'translate3d(0,' + (-over) + 'px,0)' : '';
    frame.style.transform = off;
    if (curtain) curtain.style.transform = off;
  }

  function onScroll() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; place(); });
  }

  /* ---- Through the keyhole ----------------------------------------------
     The cut-out is scaled about its own centre, so the opening grows past the
     edges of the screen and the ink sheet is gone by the end. Scaling the
     sheet instead would move the hole toward the viewer, which reads as a
     shape approaching rather than a threshold being crossed.
  ---------------------------------------------------------------------- */

  /* The opening proper, counted from the moment the key has turned. Shorter
     than it was: the key's part now does the work of letting the shape
     register as a keyhole before anything moves. */
  var KEY_MS = 4200;

  /* The shape starts at the size a keyhole in a door actually is — about a
     hundred pixels tall — rather than as a half-screen stencil, and ends
     large enough to clear the corners of any viewport.

     Interpolated geometrically, not linearly. Zoom is perceived as a ratio:
     equal multiples per second feel like a constant rate, so adding a fixed
     amount of scale each frame from a small start would look like an
     explosion at the beginning and a crawl at the end. */
  var KEY_FROM = 0.15;
  var KEY_TO   = 53;
  var KEY_LOG  = Math.log(KEY_TO / KEY_FROM);

  /* The key's own size on the sheet, in the same terms, kept apart from the
     hole's. The hole used to be drawn at this scale; it is smaller now, and
     the key stays as it was, so it fits its lock the way a real one does —
     not much narrower than the round it goes into. */
  var KEY_SCALE = 0.22;

  /* deg turns the hole about the centre of its round, which is where the
     key's shaft sits: in a real lock the keyway is cut in the part that
     turns with the key. */
  function setKey(s, deg) {
    if (!hole) return;
    hole.setAttribute(
      'transform',
      'translate(50,44.5) scale(' + s.toFixed(3) + ') translate(-50,-44.5)' +
      (deg ? ' rotate(' + deg.toFixed(2) + ' 50 40)' : ''));
  }

  /* The keyway's angle: a quarter clockwise with the key's turn, on the same
     curve, then back upright over the first half-second of the opening,
     while the key is drawn and the hole is still small — so the camera goes
     through an upright keyhole. Read at call time, so the timeline
     constants further down are set by then. */
  function keywayAt(ms) {
    var io = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; };
    return 90 * io(band(ms, KEY_TURN)) * (1 - io(band(ms, [OPEN_AT, OPEN_AT + 500])));
  }
  /* Immediately, not when the animation starts: openKeyhole is held back
     until the splash has begun dissolving, and an untransformed group
     renders at full size in the meantime — which is the viewer watching the
     shape appear large and then shrink before it opens. */
  /* How far below its drawn position the keyhole sits, in the sheet's
     100-unit box. The drawing centres it at 44.5, a little high; 5 more
     puts it at the middle of the screen. Set on a wrapper, so the hole's
     own transform — the scale and the turn — is left alone. */
  var KEY_DROP = 5;
  var drop = document.getElementById('khdrop');
  if (drop) drop.setAttribute('transform', 'translate(0,' + KEY_DROP + ')');
  setKey(KEY_FROM);

  /* The curtain, lit as the door gives way — so the words are resolving
     while the threshold is being crossed rather than waiting on the far side
     of it. From here they hold for the whole descent. */
  function litCurtain() { if (curtain) curtain.classList.add('in'); }

  /* ---- The key ----------------------------------------------------------
     "Every home begins" above the keyhole, "with a key" below it, and a key
     that glides in, seats and turns before the opening starts. Times are ms
     from the moment the sheet is on screen.
  ---------------------------------------------------------------------- */

  var intro = document.getElementById('khintro');
  var key   = document.getElementById('khkey');

  /* The line round the keyhole is written on a letter at a time along its
     curve, so each letter gets its own tspan and its own moment: the top
     line first, then the bottom, done before the key turns. */
  /* A word wrapped in the markup ("key", in .kh-hl) keeps its class on each
     of its letters, so it can be set apart. */
  [].forEach.call(document.querySelectorAll('.kh-arc textPath'), function (tp, line) {
    var parts = [], n = 0;
    [].forEach.call(tp.childNodes, function (node) {
      parts.push({ text: node.textContent, cls: node.nodeType === 1 ? node.getAttribute('class') || '' : '' });
    });
    tp.textContent = '';
    parts.forEach(function (part) {
      for (var i = 0; i < part.text.length; i++) {
        var c = part.text.charAt(i);
        var ch = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        ch.textContent = c;
        if (c !== ' ') {
          ch.setAttribute('class', ('kh-ch ' + part.cls).trim());
          /* One steady hand across both lines, done by about 2.35s, so
             "key" holds in gold while the key turns, before the opening
             carries the line away. */
          ch.style.transitionDelay = (line ? 1.3 + n * 0.085 : 0.15 + n * 0.085).toFixed(3) + 's';
          n++;
        }
        tp.appendChild(ch);
      }
    });
  });

  var KEY_IN    = [600, 2000];      // the glide, decelerating into the lock
  var KEY_TURN  = [2150, 2700];     // a quarter turn
  var OPEN_AT   = 2750;             // the opening starts as the turn completes
  var KEY_GLIDE = 2.2;              // how far it travels, in key-lengths

  /* How much nearer the building comes while the opening runs. The hole is
     the near thing and the tower the far one, so a hole racing open over a
     tower that only creeps forward is what reads as moving through a door,
     rather than a shape growing on a flat picture. Spent mostly while the
     hole is small: by the time the opening reaches the edge of the screen
     the plate is back to within a few pixels of covering it. */
  var PUSH = 0.10;

  /* The sheet is drawn in a 100-unit box sliced to cover the screen, so
     where the hole sits in pixels follows from the viewport alone. Handed to
     the stylesheet as custom properties; it does the layout. */
  var khGeom = null;                // the hole in pixels, for the key in the round

  function seatKey() {
    if (!intro || !keyhole) return;
    var vw = keyhole.clientWidth, vh = keyhole.clientHeight;
    var s  = Math.max(vw, vh) / 100;
    var ox = (vw - 100 * s) / 2, oy = (vh - 100 * s) / 2;
    function at(y) { return oy + (44.5 + KEY_DROP + (y - 44.5) * KEY_FROM) * s; }
    var cx = ox + 50 * s, r = 9 * KEY_FROM * s;
    /* h is the key's reference size — the height the hole had when the
       key was sized to it — not the hole's own height any more. */
    var ref = 35 * KEY_SCALE * s;
    khGeom = { vw: vw, vh: vh, cx: cx, cy: at(40), h: ref };
    var st = intro.style;
    /* The ring the line is set round: centred on the keyhole, and sized
       from the key rather than the hole — the band of letters (r=70 in the
       ring's 200-unit box) sits 1.3 key-sizes out, clear of the bow. */
    st.setProperty('--kh-cx',   cx + 'px');
    st.setProperty('--kh-mid',  (at(31) + at(66)) / 2 + 'px');
    st.setProperty('--kh-ring', ref * 1.3 * 200 / 70 + 'px');
    st.setProperty('--kh-cy',  at(40) + 'px');       // the centre of the round, where the key goes in
    /* Just inside the rim, so the key vanishes into the hole rather than
       into the sheet beside it — without drawing a pale key over pale sky. */
    st.setProperty('--kh-rim', (cx - 0.85 * r) + 'px');
    /* Long enough that the openwork in the bow reads, not just its outline. */
    st.setProperty('--kh-kw',  ref * 2.3 + 'px');
    st.transformOrigin = cx + 'px ' + at(44.5) + 'px';
    /* In the plate's own box. The push composes after the descent's
       translate, so only the horizontal term needs the plate's offset. */
    rig.style.transformOrigin =
      (cx - (parseFloat(rig.style.left) || 0)) + 'px ' + at(44.5) + 'px';
  }

  function band(ms, b) { return Math.max(0, Math.min(1, (ms - b[0]) / (b[1] - b[0]))); }

  var flat = document.getElementById('khflat');
  var turned = -1;

  function playKey(ms) {
    if (!key) return;
    var g = band(ms, KEY_IN);
    var r = band(ms, KEY_TURN);
    var glide = 1 - Math.pow(1 - g, 3);
    r = r < 0.5 ? 4 * r * r * r : 1 - Math.pow(2 - 2 * r, 3) / 2;
    var gone = Math.max(0, Math.min(1, (ms - OPEN_AT) / 280));
    key.style.opacity = String(Math.min(1, g / 0.35) * (1 - gone));
    /* It settles a touch further in as it turns, which is the click. */
    key.style.transform =
      'translateX(' + ((-(1 - glide) * KEY_GLIDE + r * 0.04) * 100).toFixed(2) + '%)';
    /* A quarter turn about its own shaft. The shaft and collar are turned
       stock and keep their section; only the flat castings, bow and bit,
       close up to an edge. Squashed about the shaft line, y=52 in the key's
       own units, and never quite to nothing: edge-on, a casting is still a
       sliver of metal. */
    var k = Math.max(0.06, Math.cos(r * Math.PI / 2));
    if (flat && k !== turned) {
      turned = k;
      flat.setAttribute('transform',
        'translate(0 52) scale(1 ' + k.toFixed(3) + ') translate(0 -52)');
    }
  }

  /* Before the splash starts to lift, so nothing moves behind the keyhole
     as it clears. */
  function primeKey() {
    if (!keyhole || !hole || still) return;
    seatKey();
    window.addEventListener('resize', seatKey);
    rig.style.scale = String(1 - PUSH);
  }

  function openKeyhole(done) {
    if (!keyhole || !hole || still) {
      if (keyhole) keyhole.hidden = true;
      if (intro) intro.hidden = true;
      litCurtain();
      return done();
    }

    if (intro) intro.classList.add('on');

    /* The key in the round if three.js arrived and WebGL is there; the flat
       key otherwise. key3d.js draws its own frames when asked, on this
       clock, so the two can never drift apart. */
    var round = !!(window.rwdKey && window.rwdKey.ok && intro &&
                   window.rwdKey.start(intro));
    if (round && key) key.style.display = 'none';

    var t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      var ms = now - t0;
      if (!round) playKey(ms);
      else if (ms < OPEN_AT + 320) window.rwdKey.frame(ms, khGeom);

      var t = Math.max(0, Math.min(1, (ms - OPEN_AT) / KEY_MS));
      /* A rush at the end, which is where the sense of passing through
         actually comes from. The growth is geometric, so the exponent sits
         low; it was 3.2 when the shape had to hold at a dot for two seconds
         to register as a keyhole, which is now the key's job. */
      var e = Math.pow(t, 2.4);
      /* While the opening is still committing, so the words resolve as the
         threshold is crossed rather than after it — but late enough that the
         1.2s fade is not spent behind ink. */
      if (t > 0.70) litCurtain();
      setKey(KEY_FROM * Math.exp(KEY_LOG * e), keywayAt(ms));
      rig.style.scale = String(1 - PUSH * Math.pow(1 - e, 3));
      /* Eyes adjusting to the day as the door opens (alive.js), on this
         clock. */
      if (window.rwdAlive) window.rwdAlive.intro({ t: t });
      /* The line rides the push past the viewer: it grows away from the
         hole as it fades, so it is passed rather than switched off. */
      if (intro && t > 0) {
        var u = Math.min(1, t / 0.4);
        intro.style.opacity = String(1 - u);
        intro.style.transform = 'scale(' + (1 + 0.3 * u * u).toFixed(4) + ')';
      }
      keyhole.style.opacity = t > 0.90 ? String((1 - t) / 0.10) : '1';
      if (t < 1) requestAnimationFrame(step);
      else {
        keyhole.hidden = true;
        if (intro) intro.hidden = true;
        if (round) window.rwdKey.stop();
        window.removeEventListener('resize', seatKey);
        rig.style.scale = '';
        rig.style.transformOrigin = '';
        /* After the push is cleared, so the held camera starts from rest. */
        if (window.rwdAlive) window.rwdAlive.settle();
        done();
      }
    }
    requestAnimationFrame(step);
  }

  /* ---- Opening descent --------------------------------------------------
     The whole run, sky to street, played once without being asked. Any wheel,
     touch, key or pointer press takes it back, at which point the scroll is
     exactly where the film left it and nothing has to be re-synced.
  ---------------------------------------------------------------------- */

  function autoplay() {
    if (still || !track) return;
    if (window.scrollY > 4) return;

    var target = track.offsetHeight - window.innerHeight;
    if (target < 80) return;

    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';       // or every call animates itself

    var from = window.scrollY, t0 = 0, id = 0, done = false;
    var EV = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

    function release() {
      if (done) return;
      done = true;
      cancelAnimationFrame(id);
      root.style.scrollBehavior = prev;
      EV.forEach(function (e) { window.removeEventListener(e, release); });
    }
    EV.forEach(function (e) {
      window.addEventListener(e, release, { passive: true });
    });

    /* Ramp on, hold, ramp off — a curve that eases the whole way is slowest
       exactly where the building is passing. */
    var IN = 0.22, OUT = 0.16, V = 1 / (1 - (IN + OUT) / 2);
    function ramp(t) {
      if (t < IN)      return V * t * t / (2 * IN);
      if (t > 1 - OUT) return 1 - V * (1 - t) * (1 - t) / (2 * OUT);
      return V * (t - IN / 2);
    }

    function step(now) {
      if (done) return;
      if (!t0) t0 = now;
      /* 30s for the full descent — crown to street at a pace where the jali
         screens and the timber read as detail rather than streaking past.
         The visitor is not waiting on it: the curtain is already on screen
         and already readable, and the first wheel or touch hands the scroll
         straight back. */
      var t = (now - t0) / 30000;
      if (t >= 1) { window.scrollTo(0, target); release(); return; }
      window.scrollTo(0, from + (target - from) * ramp(t));
      id = requestAnimationFrame(step);
    }
    id = requestAnimationFrame(step);
  }

  /* ---- Load -------------------------------------------------------------
     Fetched rather than assigned to src, so the preloader can report real
     bytes instead of a spinner pretending to be one.
  ---------------------------------------------------------------------- */

  function report(pct) {
    if (elFill) elFill.style.width = pct + '%';
    if (elPct)  elPct.textContent = pct;
    if (elBoot) elBoot.setAttribute('aria-valuenow', pct);
  }

  function loadPlate() {
    var url = plate.currentSrc || plate.src;

    function decode() {
      return plate.decode ? plate.decode().catch(function () {}) : Promise.resolve();
    }
    /* Already in cache and decoded: nothing to stream. */
    if (plate.complete && plate.naturalWidth) { report(100); return decode(); }

    if (!window.fetch) {
      return new Promise(function (res) {
        plate.onload = plate.onerror = function () { report(100); res(); };
      });
    }

    return fetch(url).then(function (r) {
      var total = +r.headers.get('content-length') || 0;
      if (!r.body || !total) { report(100); return r.blob(); }
      var reader = r.body.getReader(), got = 0, chunks = [];
      return (function pump() {
        return reader.read().then(function (res) {
          if (res.done) return new Blob(chunks);
          chunks.push(res.value);
          got += res.value.length;
          report(Math.min(99, Math.round(got / total * 100)));
          return pump();
        });
      }());
    }).then(function (blob) {
      report(100);
      /* The bytes are in the HTTP cache now, so pointing the element at the
         same URL is a cache hit rather than a second download. */
      return decode();
    }).catch(function () { return decode(); });
  }

  var fonts = (document.fonts && document.fonts.ready)
    ? document.fonts.ready.catch(function () {}) : Promise.resolve();

  function showType() { if (elBoot) elBoot.classList.add('fonts-in'); }
  fonts.then(showType);
  setTimeout(showType, 2000);

  /* The title card runs about 3.2s; a warm cache would otherwise cut it off
     part-way, which looks like a fault rather than like speed. */
  var titleDone = new Promise(function (res) {
    fonts.then(function () { setTimeout(res, still ? 0 : 3200); });
    setTimeout(res, 5400);
  });

  Promise.all([loadPlate(), fonts, titleDone]).then(function () {
    ready = true;
    fit();
    primeKey();

    document.documentElement.classList.remove('booting');
    if (elBoot) {
      elBoot.classList.add('done');
      setTimeout(function () { elBoot.hidden = true; }, 1000);
    }
    /* The keyhole opens as the splash dissolves, not after it. */
    setTimeout(function () {
      openKeyhole(function () {
        /* A beat after the threshold, so the bar arrives into the descent
           rather than racing the opening for the same moment. */
        setTimeout(dropBar, 180);
        rotateHint(); autoplay();
      });
    }, 620);
  });

  /* ---- Landscape hint ---------------------------------------------------
     On Android the button performs the rotation; iOS Safari allows neither
     fullscreen nor an orientation lock here, so there it says what to do
     rather than pretending to work.
  ---------------------------------------------------------------------- */

  var rotDone = false, usedButton = false;

  function rotateHint() {
    if (rotDone || !elRot) return;
    if (!window.matchMedia('(pointer:coarse)').matches) return;
    var portrait = window.innerHeight > window.innerWidth;
    elRot.classList.toggle('show', portrait);
    if (!portrait) retireHint();
  }
  function retireHint() {
    if (rotDone || !elRot) return;
    rotDone = true;
    elRot.classList.remove('show');
  }

  if (elRot) {
    elRot.addEventListener('click', function () {
      usedButton = true;
      var el = document.documentElement;
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      Promise.resolve()
        .then(function () { return req ? req.call(el) : Promise.reject(); })
        .then(function () {
          if (screen.orientation && screen.orientation.lock) {
            return screen.orientation.lock('landscape');
          }
          return Promise.reject();
        })
        .then(function () { elRot.classList.remove('show'); })
        .catch(function () {
          if (elRotT) elRotT.textContent = 'Turn your phone sideways';
          setTimeout(retireHint, 4000);
        });
    });
  }

  function onFsChange() {
    var inFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!inFs && usedButton) {
      rotDone = false;
      if (elRotT) elRotT.textContent = 'View in landscape';
    }
    setTimeout(function () { fit(); rotateHint(); }, 120);
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  window.addEventListener('orientationchange', function () {
    setTimeout(function () { fit(); rotateHint(); }, 260);
  });
  window.addEventListener('resize', function () { fit(); rotateHint(); });

  /* The router shows and hides whole pages without any scrolling happening,
     so nothing else would prompt a re-measure. */
  window.addEventListener('hashchange', function () {
    setTimeout(fit, 0);
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('scroll', function () {
    if (!usedButton && window.scrollY > window.innerHeight * 1.5) retireHint();
  }, { passive: true });
}());
