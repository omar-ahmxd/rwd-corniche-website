/* RWD Corniche — scroll hero
   Frames drawn to a canvas and indexed by scroll position. Deliberately not a
   <video> element: scrubbing video.currentTime on scroll is unreliable across
   browsers and seeks are not frame-accurate. */

(function () {
  'use strict';

  var MEDIA = 'assets/media/';

  /* Where the tower sits in the frame, not the centre of the picture. On a
     narrow screen the visible window is a fraction of the frame width, so this
     anchor decides whether the building is in shot at all. */
  var TOWER_X = 0.49;

  /* How far a portrait phone pulls back.
       1.00  fills the screen, but a 9:16 screen then shows only ~28% of a
             16:9 frame's width — very tight on the tower
       1.55  shows ~40% of the width, letterboxed top and bottom (current)
       2.00  wider still, bigger bars
     A 9:16 screen is 3.9x narrower in aspect than the plate, so more width
     always costs bars. There is no setting that gives both. */
  var PHONE_ZOOM_OUT = 1.55;

  var cv     = document.getElementById('hero');
  var cx     = cv.getContext('2d', { alpha: false });
  var track  = document.querySelector('.track');
  var stage  = document.querySelector('.stage');
  var elBoot = document.getElementById('boot');
  var elFill = document.getElementById('bootfill');
  var elPct  = document.getElementById('bootpct');
  var elProg = document.getElementById('progfill');
  var elRot  = document.getElementById('rotate');
  var elRotT = document.getElementById('rotatetext');

  var manifest = [];
  var imgs = [];
  var ready = false;
  var raf = 0;
  var lastDrawn = -1;

  /* ---- Canvas sizing --------------------------------------------------- */

  function fit() {
    place();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width  = Math.max(1, Math.round(stage.clientWidth  * dpr));
    cv.height = Math.max(1, Math.round(stage.clientHeight * dpr));
    lastDrawn = -1;
    draw();
  }

  /* Frames arrive out of order, so fall back to the closest one already
     decoded rather than showing nothing. */
  function nearestLoaded(i) {
    if (imgs[i]) return imgs[i];
    for (var d = 1; d < imgs.length; d++) {
      if (imgs[i - d]) return imgs[i - d];
      if (imgs[i + d]) return imgs[i + d];
    }
    return null;
  }

  /* ---- Draw ------------------------------------------------------------ */

  function draw() {
    if (!ready) return;

    var max = track.offsetHeight - window.innerHeight;
    var p = max > 0
      ? Math.min(1, Math.max(0, -track.getBoundingClientRect().top / max))
      : 0;
    var i = Math.min(manifest.length - 1, Math.round(p * (manifest.length - 1)));

    elProg.style.width = (p * 100) + '%';
    if (i === lastDrawn) return;

    var im = nearestLoaded(i);
    if (!im) return;
    lastDrawn = i;

    var cw = cv.width, ch = cv.height;

    /* Take a window out of the plate matching the viewport's own shape,
       rather than fitting the whole plate into it. One 16:9 frame set then
       serves desktop, tablet and 9:16 phone with no second export.

       Only width is ever cropped. Losing height would cost the roof crown
       or the stilted base. */
    var ia = im.width / im.height;
    var a  = cw / ch;

    if (a > ia) {
      /* Wider than the plate — the usual desktop case, where browser chrome
         eats height. Full width, trim a few percent of height, fills edge
         to edge. */
      var dsw = im.width, dsh = dsw / a;
      cx.drawImage(im, 0, (im.height - dsh) * 0.5, dsw, dsh, 0, 0, cw, ch);
      return;
    }

    /* Narrower than the plate — phone or a tall window. */
    var sh = im.height;
    var sw = Math.min(im.width, sh * a * PHONE_ZOOM_OUT);
    var sx = Math.max(0, Math.min(im.width - sw, im.width * TOWER_X - sw / 2));

    var scale = Math.min(cw / sw, ch / sh);
    var dw = Math.round(sw * scale), dh = Math.round(sh * scale);
    var dx = Math.round((cw - dw) / 2), dy = Math.round((ch - dh) / 2);

    if (dh < ch - 1) {
      /* Ambient bed so the bars carry the shot instead of reading as dead
         black. Overscanned so the blur never samples past its own edge. */
      var bs = Math.max(cw / sw, ch / sh) * 1.2;
      var bw = sw * bs, bh = sh * bs;
      cx.filter = 'blur(44px) brightness(0.40) saturate(1.15)';
      cx.drawImage(im, sx, 0, sw, sh, (cw - bw) / 2, (ch - bh) / 2, bw, bh);
      cx.filter = 'none';
    }
    cx.drawImage(im, sx, 0, sw, sh, dx, dy, dw, dh);
  }

  /* ---- Release ----------------------------------------------------------
     The stage is fixed so the curtain can arrive over a hero that stays put.
     Once the curtain has fully arrived there is nothing left to hold it for,
     so past that point the hero travels up with the page like anything else.

     The handover is at the bottom of the track, which is exactly where the
     curtain has climbed to fill the screen. Moving by the same number of
     pixels the page has scrolled is what keeps the tower and the words
     locked together rather than drifting.
  ---------------------------------------------------------------------- */

  var after = document.querySelector('.curtain');

  function place() {
    /* Off the home page the curtain has no layout, so offsetTop reads 0 and
       the release point lands a whole viewport above the document — which
       makes `over` large and positive at any scroll position, and parks the
       hero somewhere off screen. Coming back to #home then showed an empty
       page: the canvas was still translated away, and nothing recalculated
       it because arriving at scrollY 0 fires no scroll event.

       So: no home page, no transform. */
    if (!after || after.offsetParent === null) {
      stage.style.transform = '';
      return;
    }
    /* Hold until the curtain's bottom edge reaches the bottom of the screen —
       everything it carries has then been read against the tower. Measuring
       the element rather than assuming one viewport means adding to it, as
       the stat band did, cannot quietly move the handover. */
    var release = after.offsetTop + after.offsetHeight - window.innerHeight;
    var over = window.scrollY - release;
    stage.style.transform = over > 0 ? 'translate3d(0,' + (-over) + 'px,0)' : '';
  }

  function onScroll() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; place(); draw(); });
  }

  /* ---- Load ------------------------------------------------------------
     Nothing is shown until every plate is decoded and the webfonts have
     landed. Streaming in the background and revealing early is cheaper, but
     the scrub then jumps between whichever frames happen to have arrived,
     and a tower that flickers as you scroll reads as a broken page rather
     than a loading one. One honest wait, then it is smooth.

     The cost is the payload: see DEPLOY.md. Halving the frame count is the
     fix for the wait, not releasing early.
  ---------------------------------------------------------------------- */

  function loadFrame(idx) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload  = function () { imgs[idx] = im; res(im); };
      im.onerror = function () { res(null); };   // a gap, not a hang
      im.src = MEDIA + 'frames/' + manifest[idx].file;
    });
  }

  function progress(done, total) {
    var pct = Math.round(done / total * 100);
    elFill.style.width = pct + '%';
    elPct.textContent = pct;
    elBoot.setAttribute('aria-valuenow', pct);
  }

  var released = false;

  /* ---- Opening move -----------------------------------------------------
     Frame 0 is a hole in the ground. Held still it looks like a photograph,
     and nothing on screen suggests that scrolling is what builds the tower —
     so the page plays its own opening once, then hands over.

     Interruptible on the first sign of intent. An auto-scroll you cannot
     stop is worse than no auto-scroll at all.
  ---------------------------------------------------------------------- */

  /* Two moves, not one. The tower rising is the film and wants time; the
     headline arriving afterwards is a title card and wants to sweep in. A
     single curve across both made the whole thing one speed, so the build
     felt hurried and the text felt slow. */
  var FILM_MS = 10000;   // foundation to topped out
  var HOLD_MS = 550;     // a beat on the finished tower before the words move
  var TEXT_MS = 2400;    // the curtain rising over it
  var still = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function autoplay() {
    if (still) return;                       // prefers-reduced-motion
    if (!after || after.offsetParent === null) return;   // not the home page
    if (window.scrollY > 4) return;          // restored position, or already moved

    var target = after.offsetTop;            // curtain filling the screen
    if (target < window.innerHeight) return;

    /* Where the scrub finishes and the curtain starts to climb — the same
       edge the hero release is measured from, so the two agree. */
    var mid = track.offsetTop + track.offsetHeight - window.innerHeight;

    var root = document.documentElement;
    /* The site sets scroll-behavior:smooth, which would make every one of
       these per-frame calls its own animation and fight this one. */
    var prevBehaviour = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';

    var from = window.scrollY, dist = target - from;
    var t0 = 0, raf = 0, done = false;
    var EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

    function release() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      root.style.scrollBehavior = prevBehaviour;
      EVENTS.forEach(function (e) { window.removeEventListener(e, release); });
    }
    EVENTS.forEach(function (e) {
      window.addEventListener(e, release, { passive: true });
    });

    /* A trapezoid, not a bell: speed ramps up over the first 15%, holds flat
       through the middle, ramps down over the last 15%.

       Every ease-in-out curve is slowest exactly where the tower is doing the
       most — it spends its time at the ends and rushes the middle. This holds
       one speed for 70% of the move, which is what makes a building look like
       it is being built rather than swung past. */
    /* Asymmetric on purpose. A symmetric trapezoid decelerated through the
       last second and a half — which is exactly the night-lit stretch, where
       consecutive frames differ least anyway. Slowing down over the subtlest
       part of the sequence reads as the page lagging, not as an ease.

       So: a long ramp in, and barely any ramp out. The build holds speed
       almost to the top and the 0.55s beat that follows does the settling. */
    var IN = 0.15, OUT = 0.04;
    var V = 1 / (1 - (IN + OUT) / 2);
    function ramp(t) {
      if (t < IN)     return V * t * t / (2 * IN);
      if (t > 1 - OUT) return 1 - V * (1 - t) * (1 - t) / (2 * OUT);
      return V * (t - IN / 2);
    }

    function step(now) {
      if (done) return;
      if (!t0) t0 = now;
      var el = now - t0, y;

      if (el < FILM_MS) {
        y = from + (mid - from) * ramp(el / FILM_MS);
      } else if (el < FILM_MS + HOLD_MS) {
        y = mid;                             // the beat
      } else {
        var t = Math.min(1, (el - FILM_MS - HOLD_MS) / TEXT_MS);
        /* Ease out only. It leaves the hold already moving, which is what
           makes the words feel like they sweep up rather than crawl. */
        y = mid + (target - mid) * (1 - Math.pow(1 - t, 3));
        if (t >= 1) { window.scrollTo(0, target); release(); return; }
      }

      /* Sub-pixel kept — rounding to whole pixels quantises the motion into
         visible steps at this speed. */
      window.scrollTo(0, y);
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }

  function reveal() {
    if (released) return;
    released = true;

    ready = true;
    fit();                                   // first paint before anything shows
    document.documentElement.classList.remove('booting');
    elBoot.classList.add('done');

    /* Start with the dissolve, not after it. Waiting for the splash to finish
       left a second of a still photograph on screen before anything moved,
       which read as the page having stalled. The ramp means barely 60px pass
       under the fading splash, so nothing of the build is lost. */
    autoplay();

    setTimeout(function () { elBoot.hidden = true; rotateHint(); }, 1000);
  }

  /* A plate that neither loads nor errors would otherwise hold the page for
     good. Show what there is instead — nearestLoaded already copes with gaps. */
  setTimeout(reveal, 45000);

  /* Type is part of the first impression; releasing before it lands means the
     headline reflows from the fallback a moment later. Never block on it. */
  var fonts = (document.fonts && document.fonts.ready)
    ? document.fonts.ready.catch(function () {})
    : Promise.resolve();

  /* Show the wordmark the moment the real faces are available, without
     waiting for the frames. If fonts.ready never settles — or the browser
     has no Font Loading API — show it anyway rather than leave the splash
     blank; a swapped face is still better than no logo at all. */
  function showType() { elBoot.classList.add('fonts-in'); }
  fonts.then(showType);
  setTimeout(showType, 2000);

  /* The sequence runs about 3.2s from the first frame of the wordmark to the
     count settling. On a warm cache the plates can be ready well before that,
     and cutting a title card off halfway looks like a bug rather than speed. */
  var TITLE_MS = 3200;
  var titleDone = new Promise(function (res) {
    fonts.then(function () { setTimeout(res, TITLE_MS); });
    setTimeout(res, TITLE_MS + 2000);
  });

  fetch(MEDIA + 'frames.json')
    .then(function (r) {
      if (!r.ok) throw new Error('frames.json returned ' + r.status);
      return r.json();
    })
    .then(function (data) {
      manifest = data.frames;

      (data.marks || []).forEach(function (m) {
        var t = document.createElement('i');
        t.style.left = (m / (manifest.length - 1) * 100) + '%';
        document.querySelector('.progress').appendChild(t);
      });

      var done = 0;
      return Promise.all(manifest.map(function (_, idx) {
        return loadFrame(idx).then(function () {
          progress(++done, manifest.length);
        });
      }));
    })
    .then(function () { return Promise.all([fonts, titleDone]); })
    .then(function () { lastDrawn = -1; reveal(); draw(); })
    .catch(function (err) {
      var p = document.createElement('p');
      p.className = 'boot-error';
      p.textContent = 'Could not load the frame manifest — ' + err.message +
        '. This page must be served over http, not opened from the filesystem.';
      elBoot.querySelector('.boot-inner').appendChild(p);
      document.documentElement.classList.remove('booting');
    });

  /* ---- Landscape button ------------------------------------------------
     On Android this performs the rotation: fullscreen, then lock the
     orientation. iOS Safari permits neither on a normal element, so there it
     tells the viewer what to do rather than pretending to work.
  ---------------------------------------------------------------------- */

  var rotDone = false;
  var usedButton = false;

  function rotateHint() {
    if (rotDone || !window.matchMedia('(pointer:coarse)').matches) return;
    var portrait = window.innerHeight > window.innerWidth;
    elRot.classList.toggle('show', portrait);
    if (!portrait) retireHint();
  }
  function retireHint() {
    if (rotDone) return;
    rotDone = true;
    elRot.classList.remove('show');
  }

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
        elRotT.textContent = 'Turn your phone sideways';
        setTimeout(retireHint, 4000);
      });
  });

  /* The orientation lock only lives as long as fullscreen does. Leaving
     fullscreen by any route releases it and the phone snaps back, so watch
     for that and restore the button rather than stranding the viewer in the
     narrow crop with no way back. */
  function onFsChange() {
    var inFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!inFs && usedButton) {
      rotDone = false;
      elRotT.textContent = 'View in landscape';
    }
    setTimeout(function () { fit(); rotateHint(); }, 120);
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  window.addEventListener('orientationchange', function () {
    setTimeout(function () { fit(); rotateHint(); }, 260);
  });
  window.addEventListener('scroll', function () {
    /* Only retire the unsolicited hint. If they chose landscape and got
       dropped out of it, the button stays available however far they are. */
    if (!usedButton && window.scrollY > window.innerHeight * 1.5) retireHint();
  }, { passive: true });

  /* The router shows and hides whole pages without any scrolling happening,
     so nothing else would prompt a recalculation. */
  window.addEventListener('hashchange', function () {
    setTimeout(function () { lastDrawn = -1; fit(); }, 0);
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { fit(); rotateHint(); });
}());
