/* Карта мира: SVG + камера (перемещение/масштаб), заплатки, подписи, столицы.
   Плавность: во время жеста двигаем готовую картинку CSS-трансформом (GPU), а SVG перерисовываем
   («фиксируем камеру») только когда жест закончился — так карта не тормозит даже на телефоне. */
(function () {
  "use strict";
  var W = window.WORLD, NS = "http://www.w3.org/2000/svg", G = 1 / W.grid;
  var M = window.GeoMap = {};
  var box, stage, svg, defs, gLand, gPatch, gStitch, gMarks, gCaps, gFx, gLbl, zstyle, pats = [];
  var C = { x: 0, y: 0, k: 1 }, R = { x: 0, y: 0, k: 1 };   // C — что видно сейчас, R — как отрисован SVG
  var VW = 1, VH = 1, ins = { t: 0, r: 0, b: 0, l: 0 };
  var commitT = 0, anim = null, onTap = null, onView = null;
  var CS = W.countries, byId = {}, all = [];
  var landUse = {}, patchUse = {}, stitchUse = {}, markEl = {}, capEl = {}, lblEl = {};
  var state = { open: {}, far: {}, target: null, labels: true, marks: true, capAll: false };

  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }

  M.byId = byId;
  M.init = function (container, opts) {
    opts = opts || {};
    onTap = opts.onTap; onView = opts.onView;
    box = container;
    stage = document.createElement("div"); stage.className = "stage"; box.appendChild(stage);
    svg = el("svg", { "class": "world", role: "img", "aria-label": "Карта мира" }, stage);
    zstyle = el("style", {}, svg);
    defs = el("defs", {}, svg);
    buildDefs();
    var x0 = W.full[0], y0 = W.full[1], x1 = W.full[2], y1 = W.full[3];
    el("rect", { x: x0 - 4000, y: y0 - 4000, width: x1 - x0 + 8000, height: y1 - y0 + 8000, fill: "transparent", "class": "bgcatch" }, svg);
    el("path", { d: W.sphere, "class": "sea", fill: "url(#seaG)" }, svg);
    el("path", { d: W.sphere, "class": "sea2", fill: "url(#waves)" }, svg);
    el("path", { d: W.grat, "class": "grat" }, svg);
    el("path", { d: W.sphere, "class": "rim" }, svg);
    el("path", { d: W.coast, "class": "coast1" }, svg);
    var gT = el("g", { "class": "terrs" }, svg);
    W.terr.forEach(function (t) { el("path", { d: t.d, "class": "terr" + (t.id === "ATA" ? " ice" : ""), "data-t": t.id }, gT); });
    gLand = el("g", { "class": "lands" }, svg);
    gPatch = el("g", { "class": "patches" }, svg);
    gStitch = el("g", { "class": "stitches" }, svg);
    gMarks = el("g", { "class": "marks" }, svg);
    gCaps = el("g", { "class": "caps" }, svg);
    gLbl = el("g", { "class": "lbls" }, svg);
    gFx = el("g", { "class": "fx" }, svg);
    CS.forEach(function (c, i) {
      c.i = i; byId[c.id] = c; all.push(c);
      el("path", { id: "g-" + c.id, d: c.d }, defs);
      var w = c.bb[2] - c.bb[0], h = c.bb[3] - c.bb[1];
      c.small = Math.max(w, h) < 104;
      landUse[c.id] = el("use", { href: "#g-" + c.id, "class": "cty k" + c.col, "data-i": c.id }, gLand);
      patchUse[c.id] = el("use", { href: "#g-" + c.id, "class": "pt w" + (c.col % 6), "data-i": c.id }, gPatch);
      stitchUse[c.id] = el("use", { href: "#g-" + c.id, "class": "st" }, gStitch);
      if (c.small) markEl[c.id] = el("circle", { cx: c.lx, cy: c.ly, r: 3, "class": "mk", "data-i": c.id }, gMarks);
    });
    bind();
    M.resize();
    window.addEventListener("resize", function () { M.resize(); });
    M.fit(W.world, 0.02, false);
  };

  function buildDefs() {
    defs.innerHTML =
      '<radialGradient id="seaG" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#1f5a78"/><stop offset=".55" stop-color="#174862"/><stop offset="1" stop-color="#0d2d42"/></radialGradient>' +
      '<pattern id="waves" class="zp" width="26" height="16" patternUnits="userSpaceOnUse"><path d="M2 9q3-3 6 0t6 0M15 3q3-3 6 0t6 0" fill="none" stroke="#bfe9ff" stroke-opacity=".07" stroke-width="1.1" stroke-linecap="round"/></pattern>' +
      [["#dcbc8c", "#c9a573"], ["#d2ad7c", "#bd955f"], ["#e4c99f", "#d0b082"], ["#cba06c", "#b48955"], ["#dfb98a", "#c89f6b"], ["#d6b893", "#c0a079"]].map(function (p, i) {
        return '<pattern id="wv' + i + '" class="zp" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="' + p[0] + '"/>' +
          '<path d="M0 7L7 0M-1 1L1 -1M6 8L8 6" stroke="' + p[1] + '" stroke-width="1" opacity=".55"/><circle cx="2" cy="2" r=".55" fill="#fff" opacity=".22"/></pattern>';
      }).join("") +
      '<pattern id="wvGold" class="zp" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#ffd36b"/><path d="M0 7L7 0M-1 1L1 -1M6 8L8 6" stroke="#f0a92e" stroke-width="1" opacity=".6"/><circle cx="2" cy="2" r=".6" fill="#fff" opacity=".4"/></pattern>' +
      '<symbol id="star" viewBox="-10 -10 20 20"><path d="M0-9.5L2.6-3.2L9.3-2.9L4.1 1.4L5.8 7.9L0 4.3L-5.8 7.9L-4.1 1.4L-9.3-2.9L-2.6-3.2Z"/></symbol>';
    pats = [].slice.call(defs.querySelectorAll(".zp"));
  }

  /* ---------- состояние слоёв ---------- */
  M.setOpen = function (openMap) { state.open = openMap || {}; all.forEach(function (c) { applyCls(c); }); M.labels(); };
  M.setFar = function (farMap) { state.far = farMap || {}; all.forEach(function (c) { applyCls(c); }); zoomDeps(); };
  function applyCls(c) {
    var o = !!state.open[c.id], f = !!state.far[c.id];
    landUse[c.id].setAttribute("class", "cty k" + c.col + (f ? " far" : "") + (o ? "" : " hid"));
    patchUse[c.id].setAttribute("class", "pt w" + (c.col % 6) + (f ? " far" : "") + (o ? " hid" : "") + (state.target === c.id ? " tgt" : ""));
    stitchUse[c.id].setAttribute("class", "st" + (f ? " far" : "") + (o ? " hid" : ""));
    if (markEl[c.id]) markEl[c.id].setAttribute("class", "mk" + (o ? " open k" + c.col : "") + (f ? " far" : "") + (state.target === c.id ? " tgt" : ""));
  }
  M.openOne = function (id, animate) {
    var c = byId[id]; if (!c) return;
    state.open[id] = 1;
    if (animate) {
      var p = patchUse[id].cloneNode(); p.setAttribute("class", patchUse[id].getAttribute("class") + " peel");
      gFx.appendChild(p);
      var s = stitchUse[id].cloneNode(); s.setAttribute("class", "st peel"); gFx.appendChild(s);
      setTimeout(function () { p.remove(); s.remove(); }, 1100);
      landUse[id].classList.add("bloom");
      setTimeout(function () { landUse[id].classList.remove("bloom"); }, 1300);
      sparkle(c.lx, c.ly);
    }
    if (state.target === id) { state.target = null; if (tgtFx) { tgtFx.remove(); tgtFx = null; } }
    applyCls(c); M.labels();
  };

  function sparkle(x, y) {
    var u = 1 / C.k, g = el("g", { "class": "spark", transform: "translate(" + x + " " + y + ") scale(" + u + ")" }, gFx);
    var cols = ["#ffd36b", "#ffffff", "#ff9e5e", "#9be8ff", "#b9f5a0"];
    for (var i = 0; i < 14; i++) {
      var a = i / 14 * Math.PI * 2 + Math.random() * .3, d = 34 + Math.random() * 30;
      var s = el("circle", { r: 2.2 + Math.random() * 2.5, fill: cols[i % cols.length] }, g);
      s.style.setProperty("--dx", (Math.cos(a) * d).toFixed(1) + "px");
      s.style.setProperty("--dy", (Math.sin(a) * d).toFixed(1) + "px");
      s.style.animationDelay = (Math.random() * 90 | 0) + "ms";
    }
    el("circle", { r: 18, "class": "ringfx" }, g);
    setTimeout(function () { g.remove(); }, 1200);
  }

  /* цель (подсвеченная страна) */
  var tgtFx = null;
  M.setTarget = function (id) {
    var prev = state.target; state.target = id || null;
    if (prev && byId[prev]) applyCls(byId[prev]);
    if (tgtFx) { tgtFx.remove(); tgtFx = null; }
    if (!id) return;
    var c = byId[id]; applyCls(c);
    tgtFx = el("g", { "class": "tgtfx" }, gFx);
    el("use", { href: "#g-" + id, "class": "tglow" }, tgtFx);
    if (c.small || boxPx(c) < 30) {
      var r = el("g", { "class": "pulse", transform: "translate(" + c.lx + " " + c.ly + ")" }, tgtFx);
      el("circle", { r: 14, "class": "pr1" }, r); el("circle", { r: 14, "class": "pr2" }, r);
    }
    zoomDeps();
  };
  /* «где эта страна» — мягкая подсказка после неверного ответа */
  M.flash = function (id, text) {
    var c = byId[id]; if (!c) return;
    var g = el("g", { "class": "flash" }, gFx);
    el("use", { href: "#g-" + id, "class": "fglow" }, g);
    var t = el("text", { x: c.lx, y: c.ly, "class": "flbl" }, g); t.textContent = text || c.n;
    t.style.fontSize = (13 / C.k) + "px"; t.style.strokeWidth = (4 / C.k) + "px";
    setTimeout(function () { g.classList.add("out"); }, 1700);
    setTimeout(function () { g.remove(); }, 2300);
  };

  /* столицы: show = {id:1} точки; done = {id:1} — звёзды с подписью; target — большая звезда */
  M.setCaps = function (show, done, target, showName) {
    gCaps.innerHTML = ""; capEl = {};
    for (var id in show) {
      var c = byId[id]; if (!c || c.cx == null) continue;
      var isT = id === target, d = !!done[id];
      var g = el("g", { "class": "cap" + (d ? " done" : "") + (isT ? " ctgt" : ""), "data-cx": c.cx, "data-cy": c.cy, "data-i": id }, gCaps);
      if (isT) el("circle", { r: 15, "class": "cpulse" }, g);
      if (d || isT) el("use", { href: "#star", x: -9, y: -9, width: 18, height: 18, "class": "cstar" }, g);
      else el("circle", { r: 3.6, "class": "cdot" }, g);
      if (d || (isT && showName)) { var t = el("text", { x: 0, y: -12, "class": "clbl" }, g); t.textContent = c.cap; }
      capEl[id] = g;
    }
    zoomDeps();
  };

  /* ---------- подписи ---------- */
  M.showLabels = function (on, only) { state.labels = on; state.lblOnly = only || null; M.labels(); };
  M.labels = function () {
    if (!gLbl) return;
    var k = R.k, vx0 = R.x - VW / 2 / k, vx1 = R.x + VW / 2 / k, vy0 = R.y - VH / 2 / k, vy1 = R.y + VH / 2 / k;
    var placed = [], want = {};
    var cand = all.filter(function (c) { return state.labels && (!state.lblOnly || state.lblOnly[c.id]) && state.open[c.id] && !state.far[c.id] && c.id !== state.target && c.lx > vx0 && c.lx < vx1 && c.ly > vy0 && c.ly < vy1; });
    cand.sort(function (a, b) { return b.area - a.area; });
    cand.forEach(function (c) {
      var name = c.sn || c.n;
      var w = (c.bb[2] - c.bb[0]) * k, h = (c.bb[3] - c.bb[1]) * k, tw = name.length * 7.6 + 4;
      var ok = (w > tw * .9 && h > 13) || (c.small && k > .9 && w > 3) || (w > tw * .6 && h > 22 && k > .3);
      if (!ok) return;
      var sx = (c.lx - R.x) * k, sy = (c.ly - R.y) * k + (c.small ? -12 : 0), r = [sx - tw / 2, sy - 9, sx + tw / 2, sy + 9];
      for (var i = 0; i < placed.length; i++) { var q = placed[i]; if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) return; }
      placed.push(r); want[c.id] = 1;
    });
    all.forEach(function (c) {
      var t = lblEl[c.id], name = c.sn || c.n;
      if (want[c.id]) {
        if (!t) { t = lblEl[c.id] = el("text", { x: c.lx, y: c.ly, "class": "lbl" }, gLbl); t.textContent = name; }
        t.setAttribute("y", c.small ? c.ly - 12 / k : c.ly);
      } else if (t) { t.remove(); delete lblEl[c.id]; }
    });
    zstyleSet();
  };

  function zstyleSet() {
    var u = 1 / R.k;
    function px(v) { return (v * u).toFixed(4) + "px"; }
    zstyle.textContent =
      ".cty{stroke-width:" + px(.85) + "}.pt{stroke-width:" + px(1.5) + "}.st{stroke-width:" + px(.9) + ";stroke-dasharray:" + px(3.2) + " " + px(2.6) + "}" +
      ".coast1{stroke-width:" + px(7) + "}.grat,.rim{stroke-width:" + px(1) + "}.terr{stroke-width:" + px(.7) + "}" +
      ".lbl{font-size:" + px(12.5) + ";stroke-width:" + px(3.2) + "}" +
      ".tglow{stroke-width:" + px(3) + "}.fglow{stroke-width:" + px(2.5) + "}.mk{stroke-width:" + px(1.4) + "}";
  }
  function zoomDeps() {
    var u = 1 / R.k;
    pats.forEach(function (p) { p.setAttribute("patternTransform", "scale(" + u.toFixed(5) + ")"); });
    for (var id in markEl) {
      var c = byId[id], sz = Math.max(c.bb[2] - c.bb[0], c.bb[3] - c.bb[1]) * R.k;
      var on = state.marks && !state.far[id] && (sz < 11 || id === state.target);
      markEl[id].style.display = on ? "" : "none";
      if (on) markEl[id].setAttribute("r", ((id === state.target ? 9 : 6.5) * u).toFixed(3));
    }
    [].forEach.call(gCaps.childNodes, function (g) {
      var c = byId[g.getAttribute("data-i")], sz = Math.max(c.bb[2] - c.bb[0], c.bb[3] - c.bb[1]) * R.k;
      g.style.display = (state.capAll || sz > 34 || R.k > 1.2 || g.classList.contains("ctgt") || g.classList.contains("done")) ? "" : "none";
      g.setAttribute("transform", "translate(" + g.getAttribute("data-cx") + " " + g.getAttribute("data-cy") + ") scale(" + u.toFixed(5) + ")");
    });
    if (tgtFx) { var pu = tgtFx.querySelector(".pulse"); if (pu) pu.setAttribute("transform", pu.getAttribute("transform").replace(/ scale\([^)]*\)/, "") + " scale(" + u.toFixed(5) + ")"); }
  }
  M.setMarks = function (on) { state.marks = !!on; zoomDeps(); };
  M.setCapAll = function (on) { state.capAll = !!on; };

  /* ---------- камера ---------- */
  function limits() {
    var w = W.world[2] - W.world[0], fitK = Math.min(VW / w, VH / (W.world[3] - W.world[1]));
    return { min: fitK * .55, max: 3.6 };
  }
  function clampCam(c) {
    var L = limits();
    c.k = Math.max(L.min, Math.min(L.max, c.k));
    // вид не уезжает за край карты (а если карта меньше экрана — держим её посередине)
    var b = [W.world[0] - ins.l / c.k, W.world[1] - 300 - ins.t / c.k, W.world[2] + ins.r / c.k, W.full[3] - 200 + ins.b / c.k];
    var hw = VW / 2 / c.k, hh = VH / 2 / c.k, m = 0;
    if (2 * hw < b[2] - b[0]) c.x = Math.max(b[0] + hw - m, Math.min(b[2] - hw + m, c.x)); else c.x = Math.max(b[2] - hw, Math.min(b[0] + hw, c.x));
    if (2 * hh < b[3] - b[1]) c.y = Math.max(b[1] + hh - m, Math.min(b[3] - hh + m, c.y)); else c.y = Math.max(b[3] - hh, Math.min(b[1] + hh, c.y));
    return c;
  }
  M.resize = function () {
    var r = box.getBoundingClientRect(); VW = Math.max(1, r.width); VH = Math.max(1, r.height);
    svg.setAttribute("width", VW); svg.setAttribute("height", VH);
    commit();
  };
  M.setInsets = function (o) { ins = { t: o.t || 0, r: o.r || 0, b: o.b || 0, l: o.l || 0 }; };
  function show() {   // CSS-трансформ от R к C
    var s = C.k / R.k, tx = (R.x - C.x) * C.k, ty = (R.y - C.y) * C.k;
    if (Math.abs(s - 1) < 1e-4 && Math.abs(tx) < .05 && Math.abs(ty) < .05) stage.style.transform = "";
    else stage.style.transform = "translate(" + tx.toFixed(2) + "px," + ty.toFixed(2) + "px) scale(" + s.toFixed(5) + ")";
    // слишком далеко ушли от отрисованного — перерисовать посреди жеста
    var far = s > 2.6 || s < .5 || Math.abs(tx) > VW * .45 || Math.abs(ty) > VH * .45;
    clearTimeout(commitT);
    if (far && !anim) commit(); else commitT = setTimeout(commit, anim ? 400 : 140);
  }
  function commit() {
    clearTimeout(commitT);
    R = { x: C.x, y: C.y, k: C.k };
    svg.setAttribute("viewBox", (R.x - VW / 2 / R.k).toFixed(3) + " " + (R.y - VH / 2 / R.k).toFixed(3) + " " + (VW / R.k).toFixed(3) + " " + (VH / R.k).toFixed(3));
    stage.style.transform = "";
    zoomDeps(); M.labels();
    if (onView) onView(R);
  }
  M.cam = function () { return { x: C.x, y: C.y, k: C.k }; };

  function camForBox(b, pad, boost) {
    var bw = Math.max(b[2] - b[0], 1), bh = Math.max(b[3] - b[1], 1);
    var aw = Math.max(80, VW - ins.l - ins.r), ah = Math.max(80, VH - ins.t - ins.b);
    var kc = Math.min(aw / (bw * (1 + 2 * pad)), ah / (bh * (1 + 2 * pad))), kv = Math.max(aw / (bw * (1 + 2 * pad)), ah / (bh * (1 + 2 * pad)));
    var k = kc * Math.min(boost || 1, Math.max(1, kv / kc / 1.25));   // boost>1: чуть «заполнить» экран, если пропорции сильно разные
    var vcx = ins.l + aw / 2, vcy = ins.t + ah / 2;
    var c = { k: k, x: 0, y: 0 };
    c.x = (b[0] + b[2]) / 2 - (vcx - VW / 2) / k;
    c.y = (b[1] + b[3]) / 2 - (vcy - VH / 2) / k;
    return c;
  }
  M.fit = function (b, pad, animate, maxK, boost) {
    var c = camForBox(b, pad == null ? .06 : pad, boost);
    if (maxK && c.k > maxK) { var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, k0 = c.k; c.k = maxK; c.x = cx + (c.x - cx) * k0 / maxK; c.y = cy + (c.y - cy) * k0 / maxK; }
    M.go(clampCam(c), animate);
  };
  M.ensureVisible = function (id, minPx) {   // приблизить/сдвинуть, если страна мелкая или за краем экрана
    var c = byId[id]; if (!c) return;
    minPx = minPx || 22;
    var bb = c.bb, sz = Math.max(bb[2] - bb[0], bb[3] - bb[1]), wpx = sz * C.k;
    var aw = VW - ins.l - ins.r, ah = VH - ins.t - ins.b;
    function scr(x, y) { return [(x - C.x) * C.k + VW / 2, (y - C.y) * C.k + VH / 2]; }
    var a = scr(bb[0], bb[1]), b = scr(bb[2], bb[3]);
    var ix = Math.max(0, Math.min(b[0], VW - ins.r) - Math.max(a[0], ins.l)), iy = Math.max(0, Math.min(b[1], VH - ins.b) - Math.max(a[1], ins.t));
    var vis = (ix * iy) / Math.max(1, (b[0] - a[0]) * (b[1] - a[1]));
    var lp = scr(c.lx, c.ly), lin = lp[0] > ins.l + 16 && lp[0] < VW - ins.r - 16 && lp[1] > ins.t + 16 && lp[1] < VH - ins.b - 16;
    if (wpx >= minPx && (vis > .5 || (wpx > 160 && vis > .12) || (lin && vis > .3))) return false;
    var need = C.k;
    if (wpx < minPx) need = Math.min(Math.max(C.k, minPx * 2.4 / Math.max(sz, 2)), Math.min(aw, ah) / (sz * 1.6), 3.4);
    need = Math.max(need, C.k * (wpx < minPx ? 1 : 1));
    var cx = (wpx > 120) ? (bb[0] + bb[2]) / 2 : c.lx, cy = (wpx > 120) ? (bb[1] + bb[3]) / 2 : c.ly;
    var cam = { k: need, x: cx - ((ins.l + aw / 2) - VW / 2) / need, y: cy - ((ins.t + ah / 2) - VH / 2) / need };
    M.go(clampCam(cam), true);
    return true;
  };
  M.ensurePoint = function (x, y) {   // точка (столица) должна быть в видимой части
    var sx = (x - C.x) * C.k + VW / 2, sy = (y - C.y) * C.k + VH / 2, m = 40;
    if (sx > ins.l + m && sx < VW - ins.r - m && sy > ins.t + m && sy < VH - ins.b - m) return false;
    var aw = VW - ins.l - ins.r, ah = VH - ins.t - ins.b;
    M.go(clampCam({ k: C.k, x: x - ((ins.l + aw / 2) - VW / 2) / C.k, y: y - ((ins.t + ah / 2) - VH / 2) / C.k }), true);
    return true;
  };
  M.go = function (to, animate) {
    if (anim) { cancelAnimationFrame(anim.raf); anim = null; }
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { C = to; commit(); return; }
    var from = { x: C.x, y: C.y, k: C.k };
    // отрисовать заранее вид, охватывающий и начало, и конец (иначе при отдалении края пустые)
    var hw0 = VW / 2 / from.k, hh0 = VH / 2 / from.k, hw1 = VW / 2 / to.k, hh1 = VH / 2 / to.k;
    var ux0 = Math.min(from.x - hw0, to.x - hw1), ux1 = Math.max(from.x + hw0, to.x + hw1);
    var uy0 = Math.min(from.y - hh0, to.y - hh1), uy1 = Math.max(from.y + hh0, to.y + hh1);
    var uk = Math.min(VW / (ux1 - ux0), VH / (uy1 - uy0));
    if (uk < from.k * .98) { C = { x: (ux0 + ux1) / 2, y: (uy0 + uy1) / 2, k: uk }; commit(); C = from; show(); }
    var t0 = performance.now(), dur = Math.min(1100, 520 + 160 * Math.abs(Math.log(to.k / from.k)) + 120 * Math.min(2, Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.k, to.k) / VW));
    anim = { raf: 0 };
    var step = function (t) {
      var p = Math.min(1, (t - t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      var lk = Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * e, k = Math.exp(lk);
      // центр интерполируем «в экранных» единицах — меньше рывков при сильном зуме
      var f = (from.k === to.k) ? e : (1 / from.k - 1 / k) / (1 / from.k - 1 / to.k);
      if (!isFinite(f)) f = e;
      C = { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, k: k };
      if (p < 1) { anim.raf = requestAnimationFrame(step); show(); }
      else { anim = null; C = to; commit(); }
    };
    anim.raf = requestAnimationFrame(step);
  };
  M.zoomBy = function (f, sx, sy) {
    if (sx == null) { sx = ins.l + (VW - ins.l - ins.r) / 2; sy = ins.t + (VH - ins.t - ins.b) / 2; }
    var mx = C.x + (sx - VW / 2) / C.k, my = C.y + (sy - VH / 2) / C.k;
    var k = C.k * f, L = limits(); k = Math.max(L.min, Math.min(L.max, k));
    var to = { k: k, x: mx - (sx - VW / 2) / k, y: my - (sy - VH / 2) / k };
    M.go(clampCam(to), true);
  };

  /* ---------- жесты ---------- */
  function bind() {
    var pts = {}, n = 0, start = null, moved = 0, downT = 0, lastTap = 0, downTarget = null, pinch = null;
    box.addEventListener("pointerdown", function (e) {
      if (e.button > 0) return;
      try { box.setPointerCapture(e.pointerId); } catch (er) {}
      pts[e.pointerId] = { x: e.clientX, y: e.clientY }; n = Object.keys(pts).length;
      if (anim) { cancelAnimationFrame(anim.raf); anim = null; }
      if (n === 1) { start = { x: e.clientX, y: e.clientY, cx: C.x, cy: C.y }; moved = 0; downT = Date.now(); downTarget = e.target; }
      if (n === 2) pinch = pinchStart();
    });
    function pinchStart() {
      var a = Object.keys(pts).map(function (k) { return pts[k]; });
      var r = box.getBoundingClientRect();
      return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx: (a[0].x + a[1].x) / 2 - r.left, my: (a[0].y + a[1].y) / 2 - r.top, c: { x: C.x, y: C.y, k: C.k } };
    }
    box.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (n === 1 && start) {
        var dx = e.clientX - start.x, dy = e.clientY - start.y;
        moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
        if (moved > 6) { box.classList.add("drag"); C = clampCam({ k: C.k, x: start.cx - dx / C.k, y: start.cy - dy / C.k }); show(); }
      } else if (n === 2 && pinch) {
        var p = pinchStart(); moved = 99;
        var L = limits(), k = Math.max(L.min, Math.min(L.max, pinch.c.k * p.d / Math.max(10, pinch.d)));
        var mx = pinch.c.x + (pinch.mx - VW / 2) / pinch.c.k, my = pinch.c.y + (pinch.my - VH / 2) / pinch.c.k;
        C = clampCam({ k: k, x: mx - (p.mx - VW / 2) / k, y: my - (p.my - VH / 2) / k }); show();
      }
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      delete pts[e.pointerId]; var was = n; n = Object.keys(pts).length;
      box.classList.remove("drag");
      if (n === 1) { var k = Object.keys(pts)[0]; start = { x: pts[k].x, y: pts[k].y, cx: C.x, cy: C.y }; pinch = null; return; }
      if (n === 0 && was === 1 && moved <= 6 && Date.now() - downT < 600 && e.type === "pointerup") {
        var r = box.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, now = Date.now();
        var hit = pick(downTarget, e.clientX, e.clientY);
        if (now - lastTap < 300 && !hit) { M.zoomBy(2, sx, sy); lastTap = 0; return; }
        lastTap = now;
        if (onTap) onTap(hit, sx, sy);
      }
      pinch = null; start = null;
    }
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
    box.addEventListener("wheel", function (e) {
      e.preventDefault();
      var r = box.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
      var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      var f = Math.exp(-dy * (e.ctrlKey ? .01 : .0022));
      var mx = C.x + (sx - VW / 2) / C.k, my = C.y + (sy - VH / 2) / C.k;
      var L = limits(), k = Math.max(L.min, Math.min(L.max, C.k * f));
      if (anim) { cancelAnimationFrame(anim.raf); anim = null; }
      C = clampCam({ k: k, x: mx - (sx - VW / 2) / k, y: my - (sy - VH / 2) / k }); show();
    }, { passive: false });
    box.addEventListener("dblclick", function (e) { e.preventDefault(); });
  }
  function pick(t, x, y) {
    var n = t && t.closest ? t.closest("[data-i],[data-t]") : null;
    if (!n) { var e2 = document.elementFromPoint(x, y); n = e2 && e2.closest ? e2.closest("[data-i],[data-t]") : null; }
    if (n && n.hasAttribute("data-i")) return n.getAttribute("data-i");
    var terr = n ? n.getAttribute("data-t") : null;
    // мелкие страны: ближайшая метка в радиусе 22px
    var best = null, bd = 22, r = box.getBoundingClientRect();
    for (var id in markEl) {
      if (markEl[id].style.display === "none") continue;
      var c = byId[id], sx = (c.lx - C.x) * C.k + VW / 2 + r.left, sy = (c.ly - C.y) * C.k + VH / 2 + r.top, d = Math.hypot(sx - x, sy - y);
      if (d < bd) { bd = d; best = id; }
    }
    return best || (terr ? "T:" + terr : null);
  }
  function boxPx(c) { return Math.max(c.bb[2] - c.bb[0], c.bb[3] - c.bb[1]) * C.k; }
  M.screenOf = function (id) { var c = byId[id]; return { x: (c.lx - C.x) * C.k + VW / 2, y: (c.ly - C.y) * C.k + VH / 2 }; };
})();
