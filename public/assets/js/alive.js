/* RWD — alive
   What makes the reveal feel lived in rather than opened: eyes adjusting as
   you step through the door into the day, and then, quietly, for as long
   as the building is on screen — clouds drifting in its sky, now and then
   a sun glint across the facade, and a camera that is held rather than
   bolted down.

   hero.js drives the first on its own clock — intro(), once a frame while
   the keyhole plays — and hands over with settle() when the building is
   revealed. None of it runs under prefers-reduced-motion: hero.js never
   calls in, and the ambient pieces check for themselves. */

(function () {
  'use strict';

  var rig    = document.getElementById('rig');
  var plate  = document.getElementById('plate');
  var clouds = document.getElementById('clouds');
  var glint  = document.getElementById('glint');
  var veil   = document.getElementById('veil');
  if (!rig || !plate) return;

  var still = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function smooth(x) {
    x = Math.min(1, Math.max(0, x));
    return x * x * (3 - 2 * x);
  }

  /* One seeded generator, so every visit gets the same clouds. */
  function seeded(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  }

  var lastA = 0, lastB = 0, cloudsOn = false;

  /* s: { t } — the opening's progress, 0–1, on hero.js's clock. */
  function intro(s) {
    /* Eyes adjusting. Stepping through, the day floods in and goes soft,
       and settle() lets it come back. */
    expose(smooth(s.t / 0.8), 5 * smooth((s.t - 0.3) / 0.5));

    if (!cloudsOn && s.t > 0 && clouds) {
      cloudsOn = true;
      clouds.classList.add('on');
    }
  }

  /* a: how over-exposed, 0–1. b: how soft, in px. The flood is a warm veil
     screened over the picture, not the picture's own brightness pushed: a
     blue sky pushed bright clips to cyan, which reads as a screen rather
     than as sunlight. The picture itself only loses a little contrast and
     goes soft. */
  function expose(a, b) {
    lastA = a; lastB = b;
    if (veil) veil.style.opacity = (0.5 * a).toFixed(3);
    rig.style.filter = (a > 0.002 || b > 0.02)
      ? 'brightness(' + (1 + 0.12 * a).toFixed(3) + ') saturate(' + (1 - 0.1 * a).toFixed(3) +
        ') contrast(' + (1 - 0.06 * a).toFixed(3) + ') blur(' + (0.8 * b).toFixed(2) + 'px)'
      : '';
  }

  function settle() {
    /* Quick at first and then slow, the way pupils close down. */
    var a0 = lastA, b0 = lastB, t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / 1800), q = 1 - Math.pow(1 - k, 3);
      expose(a0 * (1 - q), b0 * (1 - q));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    if (glint) setTimeout(function () { glint.classList.add('on'); }, 900);
    handheld();
  }

  /* ---- Handheld --------------------------------------------------------
     A slow float — sums of sines at unrelated periods, so it never visibly
     repeats — with a breath of scale that keeps the plate's edges out of
     frame while it moves. On the individual translate and scale
     properties, so it composes with hero.js's descent, which is on
     transform, without either knowing about the other. Eased in, so the
     building settles before the camera starts to breathe. */
  var FX = 6, FY = 4, FK = 0.014;

  /* Off: the float read as the picture wandering rather than as a camera.
     true brings it back. */
  var HANDHELD = false;

  function handheld() {
    if (still || !HANDHELD) return;
    var t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      if (!document.hidden && rig.offsetParent !== null) {
        var s = (now - t0) / 1000, r = smooth(s / 2.5);
        var x = r * FX * (0.6 * Math.sin(s * 0.69) + 0.4 * Math.sin(s * 1.19 + 1.3));
        var y = r * FY * (0.6 * Math.sin(s * 0.82 + 0.7) + 0.4 * Math.sin(s * 1.53 + 2.1));
        rig.style.translate = x.toFixed(2) + 'px ' + y.toFixed(2) + 'px';
        rig.style.scale = (1 + r * (FK + 0.004 * Math.sin(s * 0.48))).toFixed(4);
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---- Living sky ------------------------------------------------------
     The render's sky is part of the photograph, so the clouds are laid over
     it and masked to it. The mask is keyed off the plate itself — above the
     crown, or blue and bright, is sky — at a couple of hundred pixels and
     softened, which is all a cloud's edge needs. Glass is blue too but
     darker than open sky, so it stays with the building, and the glint,
     masked to the building, crosses the windows. */

  /* A tileable band of cloud: fractal value noise wrapped at the ends, and
     thinned toward the top and bottom of the band. */
  function tile() {
    var W = 512, H = 192, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    var rnd = seeded(11), octs = [4, 8, 16, 32, 64].map(function (n) {
      var m = Math.max(2, Math.round(n * H / W)), g = [];
      for (var i = 0; i < n * m; i++) g.push(rnd());
      return { n: n, m: m, g: g };
    });
    for (var y = 0; y < H; y++) {
      var band = Math.pow(Math.sin(Math.PI * y / H), 1.2);
      for (var x = 0; x < W; x++) {
        var v = 0, amp = 0.5;
        for (var o = 0; o < octs.length; o++) {
          var n = octs[o].n, m = octs[o].m, g = octs[o].g;
          var fx = x / W * n, fy = y / H * m, i = Math.floor(fx), j = Math.floor(fy);
          var u = fx - i, w = fy - j;
          u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
          var i1 = (i + 1) % n, j1 = (j + 1) % m;
          var a00 = g[j * n + i], a10 = g[j * n + i1], a01 = g[j1 * n + i], a11 = g[j1 * n + i1];
          v += amp * (a00 + (a10 - a00) * u + (a01 - a00) * w + (a00 - a10 - a01 + a11) * u * w);
          amp *= 0.5;
        }
        var p = (y * W + x) * 4;
        d[p] = d[p + 1] = d[p + 2] = 255;
        d[p + 3] = Math.round(smooth((v - 0.42) / 0.3) * band * 235);
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  function masks() {
    var W = 240, H = Math.round(W * plate.naturalHeight / plate.naturalWidth);
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.drawImage(plate, 0, 0, W, H);
    /* Throws on a tainted canvas — the page opened from file:// — in which
       case there is simply no living sky. */
    var d = ctx.getImageData(0, 0, W, H).data;
    var sky = ctx.createImageData(W, H), bld = ctx.createImageData(W, H);
    for (var i = 0; i < W * H; i++) {
      var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], row = Math.floor(i / W) / H;
      var lum = 0.3 * r + 0.59 * g + 0.11 * b;
      var s = (row < 0.2 || (b - r > 14 && b > 120 && lum > 135)) ? 255 : 0;
      sky.data[i * 4 + 3] = s;
      bld.data[i * 4 + 3] = 255 - s;
    }
    function soft(im) {
      var a = document.createElement('canvas'), o = document.createElement('canvas');
      a.width = o.width = W; a.height = o.height = H;
      a.getContext('2d').putImageData(im, 0, 0);
      var oc = o.getContext('2d');
      oc.filter = 'blur(1.5px)';
      oc.drawImage(a, 0, 0);
      return o.toDataURL();
    }
    return { sky: soft(sky), building: soft(bld) };
  }

  function mask(el, url) {
    el.style.webkitMaskImage = 'url(' + url + ')';
    el.style.maskImage = 'url(' + url + ')';
  }

  function livingSky() {
    if (!clouds) return;
    var m;
    try { m = masks(); } catch (e) { return; }
    clouds.style.backgroundImage = 'url(' + tile() + ')';
    mask(clouds, m.sky);
    if (glint) mask(glint, m.building);
  }

  if (!still) {
    if (plate.complete && plate.naturalWidth) livingSky();
    else plate.addEventListener('load', livingSky, { once: true });
  }

  window.rwdAlive = { intro: intro, settle: settle };
}());
