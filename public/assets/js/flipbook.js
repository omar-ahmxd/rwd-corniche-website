/* RWD — brochures as a flip book.

   Two ways in, one engine:

   - Inline. A project page carries its brochures in a [data-flipbook] block
     (src/components/project/Brochures.astro). The book opens there on its own,
     just before the block scrolls into view, with a tab per file when there
     is more than one. "Full screen" hands the same file, at the same page, to
     the full-window viewer.
   - Full window. Any other link to a PDF under /assets/downloads/ — the
     Brochure button on a project card — opens the full-window viewer instead
     of leaving the page. On a project page that already shows that file
     inline, the link scrolls to it instead.

   A modified click (new tab, save), and any link marked [download] or
   [data-noflip], still goes straight to the file: downloading is never more
   than one click away.

   PDF.js draws the pages, StPageFlip turns them. Both are vendored under
   /assets/js/vendor/ and fetched only when the first book opens.

   RWD's brochures are not uniform. Several mix a single cover with double-
   width spreads inside (Lemongraz, Spotlight, Ibis County, FabCity); those
   spreads are cut into their two pages so the book has one page size. A PDF
   whose pages are all one size is taken as it is: portrait pages open as a
   two-page spread, landscape ones (most are already spreads) turn singly. */

(function () {
  'use strict';

  var VENDOR = '/assets/js/vendor/';
  var PDFJS = VENDOR + 'pdfjs-4.10.38/';
  var FLIP = VENDOR + 'page-flip-2.0.7/page-flip.browser.js';
  var IS_PDF = /^\/assets\/downloads\/.+\.pdf$/i;

  var libs;
  function loadLibs() {
    if (libs) return libs;
    var flip = new Promise(function (ok, no) {
      if (window.St) return ok();
      var s = document.createElement('script');
      s.src = FLIP; s.onload = ok; s.onerror = no;
      document.head.appendChild(s);
    });
    var pdf = import(PDFJS + 'pdf.min.mjs').then(function (m) {
      m.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
      return m;
    });
    libs = Promise.all([pdf, flip]).then(function (r) { return r[0]; });
    libs.catch(function () { libs = null; });
    return libs;
  }

  /* One parsed PDF per file, shared by the inline book and the full-window
     one, so going full screen does not fetch it twice. */
  var docs = {};
  function getDoc(href, onProgress) {
    if (!docs[href]) {
      var entry = { progress: null };
      entry.promise = loadLibs().then(function (pdfjs) {
        var task = pdfjs.getDocument({ url: href, standardFontDataUrl: PDFJS + 'standard_fonts/' });
        task.onProgress = function (p) { if (entry.progress) entry.progress(p); };
        return task.promise;
      }).then(function (doc) {
        var sizes = [], chain = Promise.resolve();
        for (var i = 1; i <= doc.numPages; i++) {
          (function (n) {
            chain = chain.then(function () { return doc.getPage(n); }).then(function (pg) {
              var v = pg.getViewport({ scale: 1 });
              sizes.push({ w: v.width, h: v.height });
            });
          })(i);
        }
        return chain.then(function () { var plan = planLeaves(sizes); plan.doc = doc; return plan; });
      });
      entry.promise.catch(function () { delete docs[href]; });
      docs[href] = entry;
    }
    docs[href].progress = onProgress;
    return docs[href].promise;
  }

  /* Which PDF page, and which half of it, each leaf of the book shows. */
  function near(a, b, tol) { return Math.abs(a - b) <= b * tol; }
  function planLeaves(sizes) {
    var minW = Math.min.apply(null, sizes.map(function (s) { return s.w; }));
    var mixed = sizes.some(function (s) { return near(s.w, 2 * minW, 0.04); });
    var leaves = [];
    sizes.forEach(function (s, i) {
      if (mixed && near(s.w, 2 * minW, 0.04)) leaves.push({ page: i + 1, half: 0 }, { page: i + 1, half: 1 });
      else leaves.push({ page: i + 1, half: -1 });
    });
    return { leaves: leaves, ratio: (mixed ? minW : sizes[0].w) / sizes[0].h };
  }

  /* ---- A viewer: the bar, the stage, the book. ----------------------------
     root holds .fb-title, .fb-count, .fb-dl, .fb-stage (.fb-hold, .prev,
     .next, .fb-load) and .fb-hint. An inline book sizes its own height from
     the page shape; the full-window one fills the window. */
  function Viewer(root, inline) {
    this.root = root;
    this.inline = inline;
    this.state = null;
    var self = this;
    this.$ = function (sel) { return root.querySelector(sel); };
    this.$('.fb-nav.prev').addEventListener('click', function () { self.turn(-1); });
    this.$('.fb-nav.next').addEventListener('click', function () { self.turn(1); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { self.turn(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { self.turn(-1); e.preventDefault(); }
    });
    var t, lastW = 0;
    window.addEventListener('resize', function () {
      if (!self.state || !self.state.flip) return;
      // A phone's address bar showing and hiding fires resize too; an inline
      // book sizes from its width, so only a change of width remounts it.
      var w = self.$('.fb-stage').clientWidth;
      if (self.inline && w === lastW) return;
      lastW = w;
      clearTimeout(t);
      t = setTimeout(function () { if (self.state && self.state.flip) self.mount(self.at()); }, 200);
    });
  }

  Viewer.prototype.turn = function (d) {
    var f = this.state && this.state.flip;
    if (f) { if (d > 0) f.flipNext(); else f.flipPrev(); }
  };

  Viewer.prototype.loading = function (text) {
    var l = this.$('.fb-load');
    l.hidden = !text;
    if (text) l.querySelector('span').textContent = text;
  };

  Viewer.prototype.open = function (href, title, at) {
    this.teardown();
    var self = this;
    var st = this.state = { href: href, title: title };
    this.$('.fb-title').textContent = title;
    this.$('.fb-count').textContent = '';
    this.$('.fb-dl').href = href;
    this.loading('Opening brochure…');
    return getDoc(href, function (p) {
      if (p.total && self.state === st) self.loading('Opening brochure… ' + Math.round(100 * p.loaded / p.total) + '%');
    }).then(function (plan) {
      if (self.state !== st) return;
      st.plan = plan;
      self.loading('');
      self.mount(at || 0);
    }).catch(function () {
      if (self.state !== st) return;
      self.loading('');
      self.$('.fb-hold').innerHTML =
        '<p class="fb-err">This brochure could not be opened here. ' +
        '<a data-noflip href="' + href + '" target="_blank" rel="noopener">Open the PDF instead ↗</a></p>';
    });
  };

  /* Size the book, build its leaves, hand them to StPageFlip. */
  Viewer.prototype.mount = function (at) {
    var st = this.state, plan = st.plan;
    var stage = this.$('.fb-stage');
    var hold = this.$('.fb-hold');
    if (st.flip) { try { st.flip.destroy(); } catch (e) { /* gone */ } st.flip = null; }
    // destroy() takes the book element with it; start each mount from a new one.
    hold.innerHTML = '';
    var book = document.createElement('div');
    book.className = 'fb-book';
    hold.appendChild(book);

    var W = stage.clientWidth;
    var narrow = W < 760;
    var spread = plan.ratio < 1 && !narrow && plan.leaves.length > 1;
    var availW = W - (narrow ? 24 : 150);
    var availH = this.inline
      ? Math.max(300, Math.min(window.innerHeight * 0.78, 820)) - 24
      : stage.clientHeight - 24;
    var pageW = spread ? availW / 2 : availW;
    var pageH = pageW / plan.ratio;
    if (pageH > availH) { pageH = availH; pageW = pageH * plan.ratio; }
    pageW = Math.floor(pageW); pageH = Math.floor(pageH);
    st.pageW = pageW; st.done = {};
    if (this.inline) stage.style.height = (pageH + 24) + 'px';

    // A landscape page on an upright phone comes out small; say how to fix it.
    var tilt = narrow && plan.ratio > 1 && window.innerHeight > window.innerWidth;
    this.root.classList.toggle('fb-tilt', tilt);
    this.$('.fb-hint').textContent = tilt
      ? 'Turn your phone sideways for a bigger page. Swipe to turn.'
      : 'Drag a corner, use the arrows, or swipe to turn the page.';

    // StPageFlip sizes the book to 100% of its parent and picks one page or
    // two from that width, so the parent carries the exact size.
    hold.style.width = (spread ? pageW * 2 : pageW) + 'px';
    hold.style.height = pageH + 'px';

    plan.leaves.forEach(function (lf, i) {
      var d = document.createElement('div');
      d.className = 'fb-page';
      if (i === 0 || i === plan.leaves.length - 1) d.setAttribute('data-density', 'hard');
      d.innerHTML = '<i class="fb-spin"></i>';
      book.appendChild(d);
    });

    var flip = new window.St.PageFlip(book, {
      width: pageW, height: pageH, size: 'fixed',
      showCover: spread, usePortrait: true, mobileScrollSupport: true,
      maxShadowOpacity: 0.35, flippingTime: 700,
      startPage: Math.min(at || 0, plan.leaves.length - 1),
    });
    flip.loadFromHTML(book.querySelectorAll('.fb-page'));
    st.flip = flip;
    st.pages = book.querySelectorAll('.fb-page');
    var self = this;
    flip.on('flip', function () { self.update(); });
    flip.on('changeOrientation', function () { self.update(); });
    this.update();
  };

  Viewer.prototype.update = function () {
    var st = this.state, n = st.plan.leaves.length;
    var i = st.flip.getCurrentPageIndex();
    var two = st.flip.getOrientation() === 'landscape' && i > 0 && i < n - 1;
    this.$('.fb-count').textContent = two
      ? 'Pages ' + (i + 1) + '–' + Math.min(i + 2, n) + ' of ' + n
      : 'Page ' + (i + 1) + ' of ' + n;
    this.$('.fb-nav.prev').disabled = i <= 0;
    this.$('.fb-nav.next').disabled = i >= n - (two ? 2 : 1);
    for (var k = i - 2; k <= i + 4; k++) this.draw(k);
  };

  /* Draw one leaf: render its PDF page at the size it is shown, and cut the
     half it needs when the page is a spread. */
  Viewer.prototype.draw = function (k) {
    var st = this.state;
    if (k < 0 || k >= st.plan.leaves.length || st.done[k]) return;
    st.done[k] = true;
    var lf = st.plan.leaves[k];
    var pages = st.pages;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    st.plan.doc.getPage(lf.page).then(function (pg) {
      var base = pg.getViewport({ scale: 1 });
      var vp = pg.getViewport({ scale: st.pageW * dpr * (lf.half >= 0 ? 2 : 1) / base.width });
      var c = document.createElement('canvas');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () { return c; });
    }).then(function (c) {
      if (st.pages !== pages) return;
      var out = c;
      if (lf.half >= 0) {
        out = document.createElement('canvas');
        out.width = Math.floor(c.width / 2); out.height = c.height;
        out.getContext('2d').drawImage(c, lf.half * out.width, 0, out.width, c.height, 0, 0, out.width, c.height);
      }
      out.className = 'fb-img';
      if (pages[k]) { pages[k].innerHTML = ''; pages[k].appendChild(out); }
    }).catch(function () { st.done[k] = false; });
  };

  Viewer.prototype.at = function () {
    return this.state && this.state.flip ? this.state.flip.getCurrentPageIndex() : 0;
  };

  Viewer.prototype.teardown = function () {
    var st = this.state;
    if (st && st.flip) { try { st.flip.destroy(); } catch (e) { /* gone */ } }
    this.state = null;
    this.$('.fb-hold').innerHTML = '';
  };

  /* ---- The full-window viewer -------------------------------------------- */
  var modal, modalView, opener;
  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'fb';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Brochure');
    modal.innerHTML =
      '<div class="fb-bar">' +
        '<p class="fb-title"></p>' +
        '<p class="fb-count" aria-live="polite"></p>' +
        '<div class="fb-act">' +
          '<a class="fb-dl" data-noflip download>Download PDF</a>' +
          '<button type="button" class="fb-x" aria-label="Close brochure">Close ✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="fb-stage">' +
        '<button type="button" class="fb-nav prev" aria-label="Previous page">‹</button>' +
        '<div class="fb-hold"></div>' +
        '<button type="button" class="fb-nav next" aria-label="Next page">›</button>' +
        '<div class="fb-load" hidden><i></i><span></span></div>' +
      '</div>' +
      '<p class="fb-hint"></p>';
    document.body.appendChild(modal);
    modalView = new Viewer(modal, false);
    modal.querySelector('.fb-x').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) { if (e.target.classList.contains('fb-stage')) closeModal(); });
    document.addEventListener('keydown', function (e) { if (!modal.hidden && e.key === 'Escape') closeModal(); });
  }

  function openModal(href, title, from, at) {
    if (!modal) buildModal();
    opener = from;
    modal.hidden = false;
    document.documentElement.classList.add('fb-on');
    modal.querySelector('.fb-x').focus();
    modalView.open(href, title, at);
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modalView.teardown();
    modal.hidden = true;
    document.documentElement.classList.remove('fb-on');
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  /* ---- Inline books on the project page ---------------------------------- */
  var inlines = [];
  function setupInline(block) {
    var view = new Viewer(block, true);
    var tabs = [].slice.call(block.querySelectorAll('[data-fb-file]'));
    var current = tabs[0];
    var started = false;
    function pick(tab, at) {
      started = true;
      current = tab;
      tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t === tab)); });
      view.open(tab.getAttribute('data-fb-file'), tab.getAttribute('data-fb-title'), at);
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { if (t !== current || !view.state) pick(t); }); });
    var full = block.querySelector('.fb-full');
    if (full) full.addEventListener('click', function () {
      openModal(current.getAttribute('data-fb-file'), current.getAttribute('data-fb-title'), full, view.at());
    });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); if (!started) pick(current); }
      }, { rootMargin: '900px 0px' });
      io.observe(block);
    } else pick(current);

    inlines.push({
      has: function (href) { return tabs.some(function (t) { return t.getAttribute('data-fb-file') === href; }); },
      show: function (href) {
        var tab = tabs.filter(function (t) { return t.getAttribute('data-fb-file') === href; })[0];
        if (tab !== current || !view.state) pick(tab);
        block.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    });
  }
  document.querySelectorAll('[data-flipbook]').forEach(setupInline);

  /* ---- Links to a PDF ---------------------------------------------------- */
  function titleFor(a) {
    var t = a.getAttribute('data-flip-title');
    if (t) return t;
    var label = (a.querySelector('b') || a).textContent.trim();
    var h = document.querySelector('.pj-hero h1');
    var name = h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    return name && label.toLowerCase().indexOf(name.toLowerCase()) < 0 ? name + ' — ' + label : label;
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a || a.hasAttribute('data-noflip') || a.hasAttribute('download')) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin || !IS_PDF.test(url.pathname)) return;
    e.preventDefault();
    var here = inlines.filter(function (b) { return b.has(url.pathname); })[0];
    if (here && (!modal || modal.hidden)) here.show(url.pathname);
    else openModal(url.pathname, titleFor(a), a);
  });

  window.RWDFlipbook = { open: openModal, close: closeModal };
}());
