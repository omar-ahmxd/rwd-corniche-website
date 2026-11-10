/* RWD — even card columns for the project sheet (amenities, nearby,
   specifications).
   CSS columns fill one column before the next, so the last one often ends
   far short of the others. This deals the cards out instead: the tallest cards are
   placed first, each into the shortest column, and every column keeps the
   original order. Without JavaScript the CSS columns stay, which is still fine.
   Re-dealt when the width changes the column count and when an amenity
   filter chip is pressed. */
(function () {
  var GAP = 18, MIN = 300, MAX = 3;
  function deal(box) {
    if (!box._cards) box._cards = [].slice.call(box.children);
    var cards = box._cards;
    var shown = cards.filter(function (c) { return !c.hidden; });
    /* data-cards="2:400" caps the columns at 2 and makes each at least
       400px wide; a bare data-cards is up to 3 columns of 300px. */
    var opt = (box.getAttribute('data-cards') || '').split(':');
    var max = Number(opt[0]) || MAX, min = Number(opt[1]) || MIN;
    var n = Math.max(1, Math.min(max, Math.floor((box.clientWidth + GAP) / (min + GAP))));
    if (box.closest('.am-one')) n = 1;
    n = Math.min(n, Math.max(1, shown.length));
    if (box._n === n && box._shown === shown.length) return;
    box._n = n; box._shown = shown.length;
    [].slice.call(box.querySelectorAll(':scope > .cc-col')).forEach(function (c) { c.remove(); });
    if (n === 1) {
      box.classList.remove('cc-on');
      cards.forEach(function (c) { box.appendChild(c); });
      return;
    }
    box.classList.add('cc-on');
    var cols = [];
    for (var i = 0; i < n; i++) { var col = document.createElement('div'); col.className = 'cc-col'; box.appendChild(col); cols.push(col); }
    /* Measure every card at column width, then place the tallest first,
       each into the shortest column; within a column the cards keep their
       original order. */
    cards.forEach(function (c) { cols[0].appendChild(c); });
    var h = shown.map(function (c) { return { c: c, h: c.offsetHeight, i: cards.indexOf(c) }; });
    var load = cols.map(function () { return 0; });
    var into = cols.map(function () { return []; });
    h.slice().sort(function (a, b) { return b.h - a.h; }).forEach(function (it) {
      var k = load.indexOf(Math.min.apply(null, load));
      load[k] += it.h + GAP; into[k].push(it);
    });
    into.forEach(function (list, k) {
      list.sort(function (a, b) { return a.i - b.i; }).forEach(function (it) { cols[k].appendChild(it.c); });
    });
  }
  var boxes = [].slice.call(document.querySelectorAll('[data-cards]'));
  if (!boxes.length) return;
  function all() { boxes.forEach(deal); }
  all();
  /* Web fonts change card heights once they land. */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { boxes.forEach(function (b) { b._n = 0; }); all(); });
  var t;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(all, 150); });
  document.querySelectorAll('[data-amen] [data-am]').forEach(function (chip) {
    chip.addEventListener('click', function () { setTimeout(all, 0); });
  });
}());
