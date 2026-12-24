(function () {
  var D = JSON.parse(document.getElementById('xt-data').textContent);
  var NS = 'http://www.w3.org/2000/svg';
  var sel = {}; sel[D.order[0]] = true;   /* games highlighted on the main chart */
  function col(c) { return 'hsl(' + D.hue[c] + ' 60% var(--' + (D.alt[c] ? 'line-l2' : 'line-l') + '))'; }
  /* names and notes from the CSVs go into tooltip HTML, so escape them */
  function escH(s) { return String(s).replace(/[&<>"']/g, function (ch) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]; }); }
  function sw(c) { return '<i class="sw"></i>'; }   /* the colour comes from the g- class of the row */
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function label(iso) {
    var m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var p = iso.split('-'); return (+p[2]) + ' ' + m[+p[1] - 1] + ' ' + p[0];
  }

  /* One chart of rank (or store place) against week. opt.series: [{key, values, hl}]; yMin..yMax drawn top to bottom. */
  function drawChart(box, weeks, opt) {
    box.innerHTML = '';
    var W = Math.max(260, box.clientWidth), H = opt.height;
    var m = {l: 30, r: 10, t: opt.events ? 24 : 8, b: 22};
    var n = weeks.length, iw = W - m.l - m.r, ih = H - m.t - m.b;
    var x = function (i) { return m.l + (n > 1 ? i * iw / (n - 1) : 0); };
    var y = function (r) { return m.t + (r - opt.yMin) * ih / (opt.yMax - opt.yMin); };
    var svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': opt.aria}, box);
    opt.ticks.forEach(function (t) {
      el('line', {x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: 'var(--grid)', 'stroke-width': 1}, svg);
      var tx = el('text', {x: m.l - 6, y: y(t) + 4, 'text-anchor': 'end'}, svg); tx.textContent = t;
    });
    var lastYear = '';
    weeks.forEach(function (w, i) {
      var yr = w.slice(0, 4);
      if (yr !== lastYear) {
        lastYear = yr;
        if (i > 0) {
          el('line', {x1: x(i), x2: x(i), y1: m.t, y2: H - m.b, stroke: 'var(--grid)', 'stroke-width': 1}, svg);
          var t = el('text', {x: x(i) + 3, y: H - m.b + 15}, svg); t.textContent = yr;
        }
      }
    });
    if (opt.noData) opt.noData.forEach(function (ok, i) {
      var step = n > 1 ? iw / (n - 1) : iw;   /* the spacing of the weekly points */
      if (!ok) el('rect', {x: x(i) - step / 2, y: m.t, width: Math.max(2, step), height: ih, fill: 'var(--panel2)'}, svg);
    });
    /* release markers: a dashed line at the release day (placed between the weekly points) and a label above the plot */
    (opt.events || []).forEach(function (ev) {
      var day = function (s) { return Date.parse(s + 'T00:00:00Z') / 864e5; }, d = day(ev.date), pos = null;
      for (var i = 0; i < n - 1; i++) {
        var a = day(weeks[i]), b = day(weeks[i + 1]);
        if (d >= a && d <= b) { pos = m.l + (i + (d - a) / (b - a)) * iw / (n - 1); break; }
      }
      if (pos == null) return;   /* outside this chart's dates */
      el('line', {x1: pos, x2: pos, y1: m.t - 4, y2: H - m.b, stroke: 'var(--fg)', 'stroke-width': 1.25, 'stroke-dasharray': '4 3', opacity: .55}, svg);
      var right = pos > W - 170, t = el('text', {x: pos + (right ? -5 : 5), y: m.t - 10, 'text-anchor': right ? 'end' : 'start',
        'class': 'evlabel'}, svg);
      t.textContent = ev.label + ' (' + label(ev.date) + ')';
    });
    opt.series.slice().sort(function (a, b) { return (a.hl ? 1 : 0) - (b.hl ? 1 : 0); }).forEach(function (s) {
      var col = s.hl ? (s.col || 'var(--accent)') : 'var(--ctx)', d = '', run = 0, single = [];
      s.values.forEach(function (v, i) {
        if (v == null) { if (run === 1) single.push(i - 1); run = 0; return; }
        d += (run ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1) + ' ';
        run++;
      });
      if (run === 1) single.push(s.values.length - 1);
      el('path', {d: d, fill: 'none', stroke: col, 'stroke-width': s.hl ? 2 : 1.25, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}, svg);
      single.forEach(function (i) { el('circle', {cx: x(i), cy: y(s.values[i]), r: s.hl ? 3 : 2, fill: col}, svg); });
    });
    var cross = el('line', {y1: m.t, y2: H - m.b, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', visibility: 'hidden'}, svg);
    var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; box.appendChild(tip);
    var hs = opt.series.filter(function (s) { return s.hl; });
    var dots = hs.map(function (s) {   /* one hover dot per highlighted game */
      return el('circle', {r: 4.5, fill: s.col || 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 2, visibility: 'hidden'}, svg);
    });
    var hit = el('rect', {x: m.l, y: 0, width: iw, height: H, fill: 'transparent'}, svg);
    function move(ev) {
      var r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width;
      var i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) * (n - 1) / iw)));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      hs.forEach(function (s, k) {
        var v = s.values[i];
        if (v != null) { dots[k].setAttribute('cx', x(i)); dots[k].setAttribute('cy', y(v)); dots[k].setAttribute('visibility', 'visible'); }
        else dots[k].setAttribute('visibility', 'hidden');
      });
      tip.innerHTML = opt.tip(i);
      tip.hidden = false;
      var left = x(i) * r.width / W + 12;
      if (left + tip.offsetWidth > box.clientWidth) left = x(i) * r.width / W - tip.offsetWidth - 12;
      tip.style.left = Math.max(0, left) + 'px'; tip.style.top = '4px';
    }
    function leave() { cross.setAttribute('visibility', 'hidden'); dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); }); tip.hidden = true; }
    hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move); hit.addEventListener('pointerleave', leave);
  }

  function rankTip(i, only) {
    var h = '<b>Week of ' + label(D.weeks[i]) + '</b>';
    if (!D.ta[i]) return h + '<div>No TrueAchievements data this week.</div>';
    var rows = (only ? [only] : D.order).map(function (c) { return [c, D.ranks[c][i]]; })
      .filter(function (p) { return p[1] != null; }).sort(function (a, b) { return a[1] - b[1]; });
    if (!rows.length) return h + '<div>' + (only ? 'Not in the top 40.' : 'None of these games were in the top 40.') + '</div>';
    rows.forEach(function (p) {
      var on = !only && sel[p[0]];
      h += '<div class="row g-' + p[0] + (on ? ' hl gx' : '') + '"><span>' + sw(p[0]) +
        escH(D.names[p[0]]) + '</span><span>#' + p[1] + '</span></div>';
    });
    return h;
  }

  function drawMain() {
    var on = D.order.filter(function (c) { return sel[c]; });
    drawChart(document.getElementById('rankchart'), D.weeks, {
      height: 380, yMin: 1, yMax: 40, ticks: [1, 10, 20, 30, 40], noData: D.ta, events: D.events,
      aria: 'Weekly TrueAchievements rank for each game, ' +
        (on.length ? on.map(function (c) { return D.names[c]; }).join(', ') + ' highlighted' : 'none highlighted'),
      series: D.order.map(function (c) { return {key: c, values: D.ranks[c], hl: !!sel[c], col: col(c)}; }),
      tip: function (i) { return rankTip(i); }
    });
  }
  var pick = document.getElementById('pick');
  function syncPick() {
    D.order.forEach(function (c) { document.getElementById('pick-' + c).setAttribute('aria-pressed', sel[c] ? 'true' : 'false'); });
  }
  D.order.forEach(function (c) {
    var b = document.createElement('button'); b.type = 'button'; b.id = 'pick-' + c; b.className = 'g-' + c;
    b.innerHTML = '<i class="sw"></i>'; b.appendChild(document.createTextNode(D.names[c]));
    b.addEventListener('click', function () {
      if (sel[c]) delete sel[c]; else sel[c] = true;
      syncPick(); drawMain();
    });
    pick.appendChild(b);
  });
  [['All', true], ['Clear', false]].forEach(function (a) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'act'; b.textContent = a[0];
    b.addEventListener('click', function () {
      sel = {}; if (a[1]) D.order.forEach(function (c) { sel[c] = true; });
      syncPick(); drawMain();
    });
    pick.appendChild(b);
  });
  syncPick();

  function drawMultiples() {
    var wrap = document.getElementById('multiples');
    wrap.style.minHeight = wrap.offsetHeight + 'px';   // so emptying it doesn't move a reader further down the page
    wrap.innerHTML = '';
    D.order.forEach(function (c) {
      var card = document.createElement('div'); card.className = 'panel g-' + c;
      var h = document.createElement('h3'); h.textContent = D.names[c]; card.appendChild(h);
      var s = document.createElement('div'); s.className = 'sub'; s.textContent = D.sub[c]; card.appendChild(s);
      var box = document.createElement('div'); box.className = 'chart'; card.appendChild(box);
      wrap.appendChild(card);
      drawChart(box, D.weeks, {height: 130, yMin: 1, yMax: 40, ticks: [1, 20, 40],
        aria: D.names[c] + ' weekly rank', series: [{key: c, values: D.ranks[c], hl: true, col: col(c)}],
        tip: function (i) { return rankTip(i, c); }});
    });
    wrap.removeAttribute('style');
  }

  function drawStore() {
    var first = D.store.findIndex(function (v) { return v != null; });
    if (first < 0) return;
    var weeks = D.weeks.slice(first), store = D.store.slice(first), notes = D.storeNote.slice(first);
    var top = Math.ceil(Math.max.apply(null, store.filter(function (v) { return v != null; })) / 40) * 40, ticks = [1];
    for (var t = 40; t <= top; t += 40) ticks.push(t);
    drawChart(document.getElementById('storechart'), weeks, {
      height: 300, yMin: 1, yMax: top, ticks: ticks, events: D.events,
      aria: 'Starfield place on the Microsoft Store most popular Xbox games list',
      series: [{key: 'store', values: store, hl: true, col: col('Starfield')}],
      tip: function (i) {
        var v = store[i];
        return '<b>Week of ' + label(weeks[i]) + '</b><div class="row g-Starfield hl gx"><span>' + sw('Starfield') + 'Starfield</span><span>' +
          (v != null ? '#' + v : 'no figure') + '</span></div>' + (v == null && notes[i] ? '<div>' + escH(notes[i]) + '</div>' : '');
      }
    });
  }

  function drawAll() { drawMain(); drawMultiples(); drawStore(); }
  drawAll();
  // redraw when the page column changes width: a window resize, Hide menu or Show menu (also a menu already hidden
  // when the page opens, which the menu script applies after these charts are drawn)
  var rt, column = document.querySelector('main'), lastW = column.clientWidth;
  new ResizeObserver(function () {
    if (column.clientWidth === lastW) return;
    lastW = column.clientWidth; clearTimeout(rt); rt = setTimeout(drawAll, 150);
  }).observe(column);
})();
