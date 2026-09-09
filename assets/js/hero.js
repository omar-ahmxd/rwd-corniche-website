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

  /* The sky line rides a little faster than the plate so it leaves the frame
     before the crown reaches it — parallax at parity would have the words
     still on screen when the timber arrives, and reading type over cladding
     is exactly what the empty sky was for. */
  var SKY_RATE = 1.28;
  var SKY_HOLD = 0.015;             // fully lit for the first breath
  var SKY_OUT  = 0.105;             // and gone by here

  /* Fact cards: a quarter of each band spent arriving, a quarter leaving,
     half of it simply legible. DRIFT is how far the card travels over its
     whole band — small, because it is annotation, not the subject. */
  var FACT_FADE  = 0.26;
  var FACT_DRIFT = 46;

  var frame   = document.getElementById('frame');
  var plate   = document.getElementById('plate');
  var track   = document.querySelector('.track');
  var keyhole = document.getElementById('keyhole');
  var hole    = document.getElementById('khhole');
  var curtain = document.querySelector('.curtain');
  var sky     = document.getElementById('sky');

  /* Read once: each card carries the scroll band it lives in. */
  var facts = [].map.call(document.querySelectorAll('.fact'), function (el) {
    return {
      el: el,
      inner: el.querySelector('.fact-in'),
      a: parseFloat(el.getAttribute('data-a')),
      b: parseFloat(el.getAttribute('data-b')),
      lit: -1
    };
  });

  var elBoot = document.getElementById('boot');
  var elFill = document.getElementById('bootfill');
  var elPct  = document.getElementById('bootpct');
  var elProg = document.getElementById('progfill');
  var elRot  = document.getElementById('rotate');
  var elRotT = document.getElementById('rotatetext');

  if (!frame || !plate) return;

  var still = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ready = false, raf = 0, travel = 0;

  /* ---- Layout -----------------------------------------------------------
     Width is set from the viewport rather than left to the image, because the
     magnification is the point: the plate is deliberately wider than the
     screen and the overflow is what there is to descend through.
  ---------------------------------------------------------------------- */

  function fit() {
    var vw = frame.clientWidth, vh = frame.clientHeight;
    var w = vw / VISIBLE;
    var h = w * RATIO;

    plate.style.width = w + 'px';
    plate.style.left  = Math.round(vw / 2 - w * TOWER_X) + 'px';

    travel = Math.max(0, h - vh);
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
    plate.style.transform = 'translate3d(0,' + (-p * travel).toFixed(2) + 'px,0)';
    if (elProg) elProg.style.width = (p * 100) + '%';

    if (sky) {
      sky.style.transform =
        'translate3d(0,' + (-p * travel * SKY_RATE).toFixed(2) + 'px,0)';
      sky.style.opacity = p <= SKY_HOLD ? '1'
        : String(Math.max(0, 1 - (p - SKY_HOLD) / (SKY_OUT - SKY_HOLD)));
    }

    for (var i = 0; i < facts.length; i++) {
      var f = facts[i];
      var u = (p - f.a) / (f.b - f.a);
      var o = 0;
      if (u > 0 && u < 1) {
        o = u < FACT_FADE ? u / FACT_FADE
          : u > 1 - FACT_FADE ? (1 - u) / FACT_FADE : 1;
      }
      /* Rounded before comparing, so a card holding at full strength is not
         restyled on every frame of the scroll. */
      var q = Math.round(o * 100);
      if (q !== f.lit) {
        f.lit = q;
        f.el.style.opacity = q / 100;
        f.el.style.visibility = q ? 'visible' : 'hidden';
      }
      if (q) {
        f.inner.style.transform =
          'translate3d(0,' + ((0.5 - u) * FACT_DRIFT).toFixed(1) + 'px,0)';
      }
    }

    /* Past the plate the frame is only an ink rectangle behind the page. */
    if (curtain && curtain.offsetParent !== null) {
      var over = window.scrollY -
        (curtain.offsetTop + curtain.offsetHeight - window.innerHeight);
      frame.style.transform = over > 0
        ? 'translate3d(0,' + (-over) + 'px,0)' : '';
    } else {
      frame.style.transform = '';
    }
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

  var KEY_MS = 5200;

  /* The shape starts at the size a keyhole in a door actually is — about a
     hundred pixels tall — rather than as a half-screen stencil, and ends
     large enough to clear the corners of any viewport.

     Interpolated geometrically, not linearly. Zoom is perceived as a ratio:
     equal multiples per second feel like a constant rate, so adding a fixed
     amount of scale each frame from a small start would look like an
     explosion at the beginning and a crawl at the end. */
  var KEY_FROM = 0.22;
  var KEY_TO   = 53;
  var KEY_LOG  = Math.log(KEY_TO / KEY_FROM);

  function setKey(s) {
    if (!hole) return;
    hole.setAttribute(
      'transform',
      'translate(50,44.5) scale(' + s.toFixed(3) + ') translate(-50,-44.5)');
  }
  /* Immediately, not when the animation starts: openKeyhole is held back
     until the splash has begun dissolving, and an untransformed group
     renders at full size in the meantime — which is the viewer watching the
     shape appear large and then shrink before it opens. */
  setKey(KEY_FROM);

  function litSky() { if (sky) sky.classList.add('in'); }

  function openKeyhole(done) {
    if (!keyhole || !hole || still) {
      if (keyhole) keyhole.hidden = true;
      litSky();
      return done();
    }

    var t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / KEY_MS);
      /* A hold, then a rush. The shape sits nearly still for the first two
         seconds so it registers as a keyhole, drifts open through the
         middle, and only accelerates hard at the end — which is where the
         sense of passing through actually comes from.

         The exponent is lower than it was because the growth is now
         geometric: t^5 on top of an exponential curve held the shape at a
         dot for four seconds and then crossed the whole screen in one. 3.2
         puts the moment the opening clears the corners at t=0.9, which is
         exactly where the sheet starts fading — no dead beat at the end
         with the ink already gone and the clock still running. */
      var e = Math.pow(t, 3.2);
      /* While the opening is still committing, so the words resolve as the
         threshold is crossed rather than after it — but late enough that the
         1.2s fade is not spent behind ink. */
      if (t > 0.70) litSky();
      setKey(KEY_FROM * Math.exp(KEY_LOG * e));
      keyhole.style.opacity = t > 0.90 ? String((1 - t) / 0.10) : '1';
      if (t < 1) requestAnimationFrame(step);
      else { keyhole.hidden = true; done(); }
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
      /* 30s for the full descent. The five fact cards each hold a sixth of
         the track, so this gives every one of them about five seconds on
         screen — brisk, but long enough to read a figure and its line. Any
         faster and the rail becomes decoration. */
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

    document.documentElement.classList.remove('booting');
    if (elBoot) {
      elBoot.classList.add('done');
      setTimeout(function () { elBoot.hidden = true; }, 1000);
    }
    /* The keyhole opens as the splash dissolves, not after it. */
    setTimeout(function () {
      openKeyhole(function () { rotateHint(); autoplay(); });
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
