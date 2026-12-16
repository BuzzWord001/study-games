// Рисунки игры «Строение листа»: всё SVG рисуется кодом, без картинок из учебника.
// ВАЖНО: в outer() и cross() атрибуты data-part, их вложенность и смысл частей не менять —
// на них завязаны вопросы «найди на рисунке» (координаты подписей — в data.js, поле at).
(function () {
  "use strict";
  var R = function (v) { return Math.round(v * 10) / 10; };
  var uid = 0;
  function nid(p) { return p + "-" + (++uid); }

  // ---------- палитры листьев: [светлый, тёмный, контур, жилки] ----------
  var C = {
    g: ["#a8ee72", "#45b034", "#24701b", "#2a6f1e"],
    g2: ["#9fe36b", "#3d9f2d", "#1f6416", "#235f19"],
    dark: ["#86d45a", "#2f8a2a", "#1b5c16", "#1d5716"],
    birch: ["#d4f57f", "#86c83a", "#4b8a1d", "#4d7f1c"],
    oak: ["#9bdc5a", "#3f9426", "#235d14", "#21561a"],
    grass: ["#c4f08a", "#5fb33e", "#2f7a22", "#3a8a2a"],
    mint: ["#b5f0a0", "#47ae5c", "#21703a", "#2b7a40"],
    blue: ["#b9ecb0", "#4f9f73", "#2a6a4a", "#2e6e4f"],
    clover: ["#9be68a", "#2f9b48", "#1b6630", "#1f6a34"],
    pea: ["#c2f3a3", "#5bbb6a", "#2c7d3e", "#2f7f42"],
    maple: ["#b5ec62", "#4fae2c", "#2a6e18", "#2a6a1b"]
  };
  var FILL = "#7bd65a", STROKE = "#2c7a20", VEIN = "#256a1b";

  // ---------- формы пластинок: ширина (0..1) в точке t (0 — основание, 1 — верхушка) ----------
  var SH = {
    oval: function (t) { return Math.pow(Math.sin(Math.PI * t), 0.8); },
    ovate: function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85); },
    obovate: function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 1.45)), 0.75); },
    lance: function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 1.0); },
    heart: function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.62); },
    rhomb: function (t) { return t < 0.38 ? Math.pow(t / 0.38, 0.7) : Math.pow((1 - t) / 0.62, 0.95); },
    round: function (t) { return Math.pow(Math.sin(Math.PI * t), 0.5); },
    broad: function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.55); },
    grass: function (t) { return (t < 0.08 ? 0.5 + t / 0.08 * 0.5 : 1) * (t > 0.45 ? Math.pow((1 - t) / 0.55, 0.9) : 1); },   // линейный лист злака: лента с длинной острой верхушкой
    oak: function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 0.95)), 0.7) * (0.55 + 0.45 * Math.pow(Math.abs(Math.sin(t * Math.PI * 4.5 + 0.35)), 0.55)); },
    dand: function (t) { var b = Math.pow(Math.sin(Math.PI * Math.pow(t, 1.15)), 0.7), fr = (t * 5.2) % 1; return t > 0.85 ? b : b * (0.3 + 0.7 * (1 - fr)); }
  };
  SH.leaf = SH.oval;

  function pts(len, w, shape, teeth) {
    var f = SH[shape] || SH.oval, N = Math.max(40, (teeth || 0) * 5), out = [];
    for (var i = 1; i < N; i++) {
      var t = i / N, k = f(t), s = 0;
      if (teeth && t > 0.07 && t < 0.95) s = -0.11 * (1 - ((t * teeth) % 1));
      var y = -len * t;
      if (shape === "heart" && t < 0.16) y += len * 0.09 * Math.sin(Math.PI * t / 0.16);
      out.push([w * k * (1 + s), y]);
    }
    return out;
  }
  function shapeD(len, w, shape, teeth) {
    var p = pts(len, w, shape, teeth), d = "M0,0", i;
    for (i = 0; i < p.length; i++) d += " L" + R(p[i][0]) + "," + R(p[i][1]);
    d += " L0," + R(-len);
    for (i = p.length - 1; i >= 0; i--) d += " L" + R(-p[i][0]) + "," + R(p[i][1]);
    return d + "Z";
  }
  function halfD(len, w, shape, teeth) {
    var p = pts(len, w, shape, teeth), d = "M0,0";
    for (var i = 0; i < p.length; i++) d += " L" + R(p[i][0]) + "," + R(p[i][1]);
    return d + " L0," + R(-len) + "Z";
  }
  // старый гладкий контур (используется в рисунке внешнего строения)
  function bladeD(len, w) {
    return "M0,0 C" + R(w) + "," + R(-len * 0.22) + " " + R(w * 0.95) + "," + R(-len * 0.72) + " 0," + R(-len) +
      " C" + R(-w * 0.95) + "," + R(-len * 0.72) + " " + R(-w) + "," + R(-len * 0.22) + " 0,0Z";
  }
  function g(x, y, ang, inner, attrs) {
    return '<g transform="translate(' + R(x) + "," + R(y) + ") rotate(" + R(ang) + ')"' + (attrs || "") + ">" + inner + "</g>";
  }
  function grad(col, vertical) {
    var id = nid("lg");
    return { id: id, def: '<linearGradient id="' + id + '" x1="0" y1="1" x2="' + (vertical ? 0 : 1) + '" y2="0"><stop offset="0" stop-color="' + col[1] + '"/><stop offset="1" stop-color="' + col[0] + '"/></linearGradient>' };
  }

  // ---------- лист: ven = pinnate | palmate | parallel | arcuate ----------
  // opts: shape, teeth, col, petiole, lobes (maple|grape), mark (белый уголок клевера), flat (без бликов)
  function leaf(x, y, len, w, ang, ven, opts) {
    opts = opts || {};
    var col = opts.col || C.g, gr = grad(col), s = "<defs>" + gr.def + "</defs>", sw = Math.max(0.8, len / 70);
    if (ven === "palmate") {
      var maple = opts.lobes !== "grape";
      var lobes = maple ? [[-100, 0.5], [-52, 0.8], [0, 1], [52, 0.8], [100, 0.5]] : [[-82, 0.62], [-40, 0.86], [0, 1], [40, 0.86], [82, 0.62]];
      var c = -len * 0.1, outline = "", fillp = "", vv = "";
      lobes.forEach(function (lb) {
        var L = len * lb[1], d = maple ? shapeD(L, L * 0.34, "lance", 5) : shapeD(L, L * 0.46, "round", 9);
        var tr = ' transform="translate(0,' + R(c) + ") rotate(" + lb[0] + ')"';
        outline += "<path" + tr + ' d="' + d + '" fill="' + col[2] + '" stroke="' + col[2] + '" stroke-width="' + R(sw * 2.4) + '" stroke-linejoin="round"/>';
        fillp += "<path" + tr + ' d="' + d + '" fill="url(#' + gr.id + ')"/>';
        vv += "<g" + tr + '><line x1="0" y1="0" x2="0" y2="' + R(-L * 0.88) + '" stroke="' + col[3] + '" stroke-width="' + R(sw * 1.2) + '" stroke-linecap="round"/>' +
          '<path d="M0,' + R(-L * 0.35) + " l" + R(L * 0.16) + "," + R(-L * 0.14) + " M0," + R(-L * 0.35) + " l" + R(-L * 0.16) + "," + R(-L * 0.14) +
          " M0," + R(-L * 0.6) + " l" + R(L * 0.11) + "," + R(-L * 0.1) + " M0," + R(-L * 0.6) + " l" + R(-L * 0.11) + "," + R(-L * 0.1) +
          '" stroke="' + col[3] + '" stroke-width="' + R(sw * 0.6) + '" fill="none" opacity=".8"/></g>';
      });
      s += outline + fillp + '<g opacity=".9">' + vv + "</g>" +
        '<line x1="0" y1="' + R(len * 0.12) + '" x2="0" y2="' + R(c) + '" stroke="' + col[2] + '" stroke-width="' + R(sw * 1.6) + '" stroke-linecap="round"/>';
      return g(x, y, ang, s);
    }
    var shape = opts.shape || (ven === "parallel" ? "grass" : ven === "arcuate" ? "broad" : "ovate");
    if (!opts.shape && ven === "parallel") w = w * 0.6;
    if (!opts.shape && ven === "arcuate") w = w * 1.1;
    var d = shapeD(len, w, shape, opts.teeth), f = SH[shape] || SH.oval;
    if (opts.petiole) s += '<line x1="0" y1="' + R(opts.petiole) + '" x2="0" y2="0" stroke="' + col[2] + '" stroke-width="' + R(sw * 1.5) + '" stroke-linecap="round"/>';
    s += '<path d="' + d + '" fill="url(#' + gr.id + ')" stroke="' + col[2] + '" stroke-width="' + R(sw * 0.9) + '" stroke-linejoin="round"/>';
    if (ven === "pinnate") {
      var k = len < 40 ? 3 : 5, vs = "";
      for (var j = 1; j <= k; j++) {
        var t = 0.08 + j * (0.78 / (k + 0.4)), t2 = Math.min(0.95, t + 0.12), ex = w * f(t2) * 0.82;
        var y0 = -len * t, y1 = -len * t2;
        vs += "M0," + R(y0) + " Q" + R(ex * 0.45) + "," + R(y0 - len * 0.03) + " " + R(ex) + "," + R(y1) +
          " M0," + R(y0) + " Q" + R(-ex * 0.45) + "," + R(y0 - len * 0.03) + " " + R(-ex) + "," + R(y1) + " ";
      }
      s += '<path d="' + vs + '" fill="none" stroke="' + col[3] + '" stroke-width="' + R(sw * 0.7) + '" stroke-linecap="round" opacity=".75"/>';
      s += '<line x1="0" y1="0" x2="0" y2="' + R(-len * 0.96) + '" stroke="' + col[3] + '" stroke-width="' + R(sw * 1.15) + '" stroke-linecap="round"/>';
    } else {
      var lines = ven === "parallel" ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.72, -0.4, 0, 0.4, 0.72], ps = "";
      lines.forEach(function (fr) {
        ps += "M" + R(fr * w * 0.2) + ",0";
        for (var q = 1; q <= 16; q++) { var tt = q / 16 * 0.97; ps += " L" + R(fr * w * f(tt) * 0.82) + "," + R(-len * tt); }
        ps += " ";
      });
      s += '<path d="' + ps + '" fill="none" stroke="' + col[3] + '" stroke-width="' + R(sw * 0.75) + '" stroke-linejoin="round" opacity=".8"/>';
    }
    if (opts.mark) s += '<path d="M' + R(-w * 0.55) + "," + R(-len * 0.32) + " L0," + R(-len * 0.55) + " L" + R(w * 0.55) + "," + R(-len * 0.32) + '" fill="none" stroke="#fff" stroke-width="' + R(sw * 1.6) + '" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>';
    if (!opts.flat) s += '<path d="' + halfD(len, w, shape, opts.teeth) + '" fill="#fff" opacity=".16" pointer-events="none"/>';
    return g(x, y, ang, s);
  }

  // ---------- растения: форма листа / листочка ----------
  var PL = {
    "дуб": { shape: "oak", col: C.oak, wk: 0.42 },
    "берёза": { shape: "rhomb", teeth: 12, col: C.birch, wk: 0.48 },
    "береза": { shape: "rhomb", teeth: 12, col: C.birch, wk: 0.48 },
    "тополь": { shape: "heart", teeth: 11, col: C.g, wk: 0.52 },
    "липа": { shape: "heart", teeth: 16, col: C.g2, wk: 0.6 },
    "вишня": { shape: "lance", teeth: 18, col: C.g, wk: 0.34 },
    "яблоня": { shape: "oval", teeth: 14, col: C.g, wk: 0.4 },
    "слива": { shape: "obovate", teeth: 14, col: C.g2, wk: 0.4 },
    "сирень": { shape: "heart", col: C.dark, wk: 0.5 },
    "одуванчик": { shape: "dand", col: C.g, wk: 0.34 },
    "клён": { ven: "palmate", lobes: "maple", col: C.maple },
    "клен": { ven: "palmate", lobes: "maple", col: C.maple },
    "виноград": { ven: "palmate", lobes: "grape", col: C.g2 },
    "пшеница": { shape: "grass", col: C.grass, wk: 0.07 },
    "рожь": { shape: "grass", col: C.blue, wk: 0.065 },
    "кукуруза": { shape: "grass", col: C.grass, wk: 0.1 },
    "подорожник": { shape: "oval", col: C.g2, wk: 0.42 },
    "ландыш": { shape: "lance", col: C.g, wk: 0.3 },
    "мята": { shape: "ovate", teeth: 9, col: C.mint, wk: 0.48 },
    "олеандр": { shape: "lance", col: C.dark, wk: 0.17 },
    "вороний глаз": { shape: "ovate", col: C.g, wk: 0.48 },
    "элодея": { shape: "lance", col: C.g, wk: 0.24 },
    "клевер": { shape: "round", col: C.clover, mark: 1, wk: 0.62 },
    "земляника": { shape: "ovate", teeth: 8, col: C.g2, wk: 0.55 },
    "малина": { shape: "ovate", teeth: 11, col: C.dark, wk: 0.5 },
    "крапива": { shape: "ovate", teeth: 14, col: C.dark, wk: 0.5 },
    "конский каштан": { shape: "obovate", teeth: 12, col: C.g2, wk: 0.26 },
    "каштан": { shape: "obovate", teeth: 12, col: C.g2, wk: 0.26 },
    "шиповник": { shape: "oval", teeth: 9, col: C.g2, n: 3, wk: 0.5 },
    "роза": { shape: "oval", teeth: 9, col: C.dark, n: 2, wk: 0.5 },
    "рябина": { shape: "lance", teeth: 8, col: C.g, n: 6, wk: 0.3 },
    "ясень": { shape: "lance", teeth: 5, col: C.g, n: 4, wk: 0.34 },
    "горох": { shape: "oval", col: C.pea, n: 2, tendril: 1, wk: 0.5 },
    "акация": { shape: "oval", col: C.blue, n: 6, wk: 0.5 }
  };
  function spec(name) {
    var n = String(name || "").toLowerCase();
    for (var k in PL) if (n.indexOf(k) === 0) return PL[k];
    return null;
  }

  function frame(inner, vb) {
    return '<svg viewBox="' + (vb || "0 0 200 200") + '" xmlns="http://www.w3.org/2000/svg">' +
      '<ellipse cx="100" cy="194" rx="56" ry="5" fill="#1b4d12" opacity=".1"/>' + inner + "</svg>";
  }
  function stemLine(x1, y1, x2, y2, w, col) {
    return '<path d="M' + x1 + "," + y1 + " L" + x2 + "," + y2 + '" stroke="' + (col || "#3f8a2a") + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<path d="M' + (x1 - w * 0.2) + "," + y1 + " L" + (x2 - w * 0.2) + "," + y2 + '" stroke="#fff" stroke-width="' + R(w * 0.25) + '" stroke-linecap="round" opacity=".25"/>';
  }
  function tendril(x, y, ang, size, col) {
    var d = "M0,0", L = size * 0.55, i;
    d += " Q" + R(size * 0.08) + "," + R(-L * 0.5) + " 0," + R(-L);
    for (i = 0; i <= 36; i++) {
      var a = i / 36 * Math.PI * 3.2, r = size * 0.2 * (1 - i / 44);
      d += " L" + R(r - r * Math.cos(a)) + "," + R(-L - r * Math.sin(a));
    }
    return g(x, y, ang, '<path d="' + d + '" fill="none" stroke="' + (col || "#4f9e3a") + '" stroke-width="2.2" stroke-linecap="round"/>');
  }

  // простые листья — форма по растению, жилкование по типу иконки
  function simpleIcon(ven, name) {
    var p = spec(name) || {};
    if (ven === "palmate" || p.ven === "palmate") return frame(leaf(100, 186, 150, 0, 0, "palmate", { lobes: p.lobes || (ven === "palmate" && !p.ven ? "maple" : p.lobes), col: p.col || C.maple }));
    if (ven === "parallel") {
      var wk = p.wk || 0.075, gc = p.col || C.grass, nm = String(name || "").toLowerCase(), s = "";
      var corn = nm.indexOf("кукуруз") === 0;
      s += stemLine(100, 198, 100, corn ? 40 : 30, corn ? 7 : 4, "#6fae45");
      if (!corn) {
        s += '<g transform="translate(100,30)">';
        for (var e = 0; e < 7; e++) s += '<ellipse cx="' + (e % 2 ? 5 : -5) + '" cy="' + (-e * 7 + 22) + '" rx="5" ry="8" fill="#e9c75a" stroke="#b8902a" stroke-width="1" transform="rotate(' + (e % 2 ? 20 : -20) + "," + (e % 2 ? 5 : -5) + "," + (-e * 7 + 22) + ')"/>';
        s += '<path d="M0,-24 l0,-22 M-5,-18 l-6,-22 M5,-18 l6,-22" stroke="#d9b54a" stroke-width="1.2"/></g>';
      } else {
        s += '<g transform="translate(112,92) rotate(18)"><ellipse rx="11" ry="30" fill="#ffd54a" stroke="#d19a12" stroke-width="1.5"/><path d="M-11,6 Q-16,-30 0,-38 Q-6,-10 -11,6Z M11,6 Q16,-30 0,-38 Q6,-10 11,6Z" fill="#8fd66a"/></g>';
      }
      s += leaf(100, 176, 150, 150 * wk, -38, "parallel", { shape: "grass", col: gc }) + leaf(100, 140, 140, 140 * wk, 34, "parallel", { shape: "grass", col: gc }) +
        leaf(100, 104, 110, 110 * wk, -30, "parallel", { shape: "grass", col: gc });
      return frame(s);
    }
    if (ven === "arcuate") return frame(leaf(100, 186, 160, 160 * (p.wk || 0.42), 0, "arcuate", { shape: p.shape || "broad", col: p.col || C.g2, petiole: 12 }));
    var shape = p.shape || "ovate", len = shape === "oak" ? 160 : 150, w = len * (p.wk || 0.36);
    return frame(leaf(100, 172, len, w, 0, "pinnate", { shape: shape, teeth: p.teeth, col: p.col || C.g, petiole: 22 }));
  }
  function cmpPinnate(odd, name) {
    var p = spec(name) || {}, n = p.n || 4, s = "", top = 26, base = 192;
    var ll = Math.min(p.tendril ? 40 : 52, Math.max(30, 150 / (n + 0.6))), lw = ll * (p.wk || 0.36), col = p.col || C.g;
    var step = (base - 40 - top) / (n + (odd ? 0.4 : 0));
    s += stemLine(100, base, 100, odd ? top + 18 : top + step * 0.4, 3.4);
    if (p.tendril) {
      s += tendril(100, top + step * 0.4, -30, 46) + tendril(100, top + step * 0.4, 25, 40) + tendril(100, top + step * 0.4 + 4, 0, 52);
      s += leaf(100, base - 4, 30, 18, -100, "pinnate", { shape: "heart", col: col }) + leaf(100, base - 4, 30, 18, 100, "pinnate", { shape: "heart", col: col });
    }
    for (var i = 0; i < n; i++) {
      var y = base - 40 - i * step, L = ll, an = n > 4 ? 76 : 66;
      s += leaf(100, y, L, L * (p.wk || 0.36), an, "pinnate", { shape: p.shape || "oval", teeth: p.teeth, col: col }) +
        leaf(100, y, L, L * (p.wk || 0.36), -an, "pinnate", { shape: p.shape || "oval", teeth: p.teeth, col: col });
    }
    if (odd) s += leaf(100, top + 22, ll, lw, 0, "pinnate", { shape: p.shape || "oval", teeth: p.teeth, col: col });
    return frame(s);
  }
  function cmpPalmate(name) {
    var p = spec(name) || {}, s = stemLine(100, 196, 100, 118, 4.5), col = p.col || C.g2;
    var A = [-92, -62, -31, 0, 31, 62, 92], L = [56, 74, 88, 96, 88, 74, 56];
    A.forEach(function (a, k) { s += leaf(100, 118, L[k], L[k] * (p.wk || 0.32), a, "pinnate", { shape: p.shape || "obovate", teeth: p.teeth || 12, col: col }); });
    s += '<circle cx="100" cy="118" r="4.5" fill="#3f8a2a"/>';
    return frame(s);
  }
  function cmpTernate(name) {
    var p = spec(name) || {}, s = stemLine(100, 196, 100, 112, 4), col = p.col || C.g2;
    var sh = p.shape || "ovate", len = sh === "round" ? 62 : 80;
    var pl = sh === "round" ? 5 : 10;   // черешочки листочков: все три сходятся в одной точке черешка
    [-72, 0, 72].forEach(function (a) { var r = a * Math.PI / 180; s += leaf(100 + Math.sin(r) * pl, 112 - Math.cos(r) * pl, len, len * (p.wk || 0.46), a, "pinnate", { shape: sh, teeth: p.teeth, col: col, mark: p.mark, petiole: pl }); });
    s += '<circle cx="100" cy="112" r="4" fill="#3f8a2a"/>';
    return frame(s);
  }
  // листорасположение — с листьями «своего» растения
  function arrLeaf(x, y, L, ang, p) {
    if (p.ven === "palmate") return leaf(x, y, L * 0.85, 0, ang, "palmate", { lobes: p.lobes, col: p.col });
    return leaf(x, y, L, L * (p.wk || 0.32), ang, "pinnate", { shape: p.shape || "ovate", teeth: p.teeth ? Math.round(p.teeth * 0.6) : 0, col: p.col || C.g, petiole: 6 });
  }
  function arrIcon(kind, name) {
    var p = spec(name) || {}, s = stemLine(100, 198, 100, 6, 6, "#6b8f3a");
    if (kind === "alt") {
      [[170, 52], [130, -52], [90, 52], [50, -52]].forEach(function (q) { s += arrLeaf(100, q[0], 50, q[1], p) + '<circle cx="100" cy="' + q[0] + '" r="3.5" fill="#4d6f2a"/>'; });
      s += leaf(100, 22, 24, 9, 0, "pinnate", { col: C.g });
    } else if (kind === "opp") {
      [164, 110, 56].forEach(function (y) { s += arrLeaf(100, y, 50, 62, p) + arrLeaf(100, y, 50, -62, p) + '<ellipse cx="100" cy="' + y + '" rx="6" ry="3.5" fill="#4d6f2a"/>'; });
    } else {
      [152, 72].forEach(function (y) {
        [-112, -58, 58, 112].forEach(function (a) { s += arrLeaf(100, y, 46, a, p); });
        s += arrLeaf(100, y, 30, -14, p) + '<ellipse cx="100" cy="' + y + '" rx="9" ry="4.5" fill="#4d6f2a"/>';
      });
    }
    return frame(s);
  }

  // сидячие листья (лён, гвоздика): пластинка сидит прямо на стебле, черешка нет
  function sessileIcon() {
    var s = stemLine(100, 198, 100, 26, 5, "#5fae3e");
    [[178, -56], [150, 56], [122, -54], [94, 54], [68, -50], [46, 48]].forEach(function (q, k) {
      var L = 72 - k * 7;
      s += leaf(100, q[0], L, L * 0.2, q[1], "pinnate", { shape: "lance", col: C.g });
      s += '<ellipse cx="100" cy="' + q[0] + '" rx="4.5" ry="3" fill="#3f8a2a"/>';
    });
    s += '<g transform="translate(100,22)">' + [0, 72, 144, 216, 288].map(function (r) { return '<path d="M0,0 L-6,-15 L-2,-13 L0,-17 L2,-13 L6,-15Z" fill="#ff7eb0" stroke="#d94f86" stroke-width=".8" transform="rotate(' + r + ')"/>'; }).join("") + '<circle r="3.5" fill="#fff0a8"/></g>';
    return frame(s);
  }
  // листовое влагалище злака: основание листа трубкой обхватывает стебель
  function sheathIcon() {
    var s = stemLine(100, 198, 100, 8, 7, "#8cc45a"), gc = C.grass;
    [[194, 132, 1, 104], [112, 60, -1, 78]].forEach(function (q) {
      var y0 = q[0], y1 = q[1], sd = q[2], id = nid("sh");
      s += '<defs><linearGradient id="' + id + '" x1="0" x2="1"><stop offset="0" stop-color="#4f9e34"/><stop offset=".45" stop-color="#b9ec8a"/><stop offset="1" stop-color="#4f9e34"/></linearGradient></defs>';
      s += '<path d="M89,' + y0 + " L89," + (y1 + 4) + " Q100," + (y1 - 2) + " 111," + (y1 + 4) + " L111," + y0 + 'Z" fill="url(#' + id + ')" stroke="#2f7a22" stroke-width="1.8"/>';
      s += '<path d="M94,' + (y0 - 4) + " L94," + (y1 + 8) + " M100," + (y0 - 4) + " L100," + (y1 + 6) + " M106," + (y0 - 4) + " L106," + (y1 + 8) + '" stroke="#2f7a22" stroke-width=".9" opacity=".45"/>';
      s += '<path d="M' + (sd > 0 ? 106 : 94) + "," + (y0 - 2) + " Q" + (sd > 0 ? 112 : 88) + "," + R((y0 + y1) / 2) + " " + (sd > 0 ? 104 : 96) + "," + (y1 + 4) + '" stroke="#2f7a22" stroke-width="1.2" fill="none" opacity=".7"/>';
      s += '<ellipse cx="100" cy="' + y0 + '" rx="12" ry="4.5" fill="#5f8f2a" stroke="#3a5f1a" stroke-width="1.2"/>';
      s += leaf(100 + sd * 9, y1 + 4, q[3], 10, sd * 40, "parallel", { shape: "grass", col: gc });
    });
    return frame(s);
  }
  // сложный лист на стебле: почка только в пазухе всего листа, у листочков почек нет
  function cmpBudIcon() {
    var s = stemLine(42, 198, 42, 6, 7, "#6b8f3a"), inner = stemLine(0, 0, 0, -146, 3.4, "#4f8a32");
    for (var i = 0; i < 5; i++) {
      var y = -40 - i * 24;
      inner += leaf(0, y, 30, 10, 68, "pinnate", { shape: "lance", teeth: 7, col: C.g }) + leaf(0, y, 30, 10, -68, "pinnate", { shape: "lance", teeth: 7, col: C.g });
    }
    inner += leaf(0, -146, 30, 10, 0, "pinnate", { shape: "lance", teeth: 7, col: C.g });
    s += g(42, 156, 54, inner);
    s += '<ellipse cx="42" cy="156" rx="7" ry="3.5" fill="#4d6f2a"/>';
    s += '<g transform="translate(49,145) rotate(24)"><ellipse rx="4.2" ry="9" fill="#c9852f" stroke="#6e430f" stroke-width="1.4"/><path d="M-1.5,5 Q-1,-2 1,-7" stroke="#ffe2a8" stroke-width="1.2" fill="none" opacity=".8"/></g>';
    s += '<circle cx="49" cy="145" r="14" fill="none" stroke="#ff8a00" stroke-width="2.4" stroke-dasharray="4 3"/>';
    return frame(s);
  }
  // листовая мозаика: побег сверху, листья раскладываются, почти не заслоняя друг друга
  function mosaicIcon() {
    var s = "", cols = [C.g, C.g2, C.g, C.dark];
    for (var k = 0; k < 10; k++) {
      var L = 94 - k * 7;
      s += leaf(100, 100, L, L * 0.36, k * 137.5, "pinnate", { shape: "ovate", col: cols[k % 4], petiole: 0 });
    }
    return frame(s + '<circle cx="100" cy="100" r="5" fill="#4d6f2a"/>');
  }

  var ICONS = {
    "leaf-sessile": function () { return sessileIcon(); },
    "leaf-sheath": function () { return sheathIcon(); },
    "cmp-bud": function () { return cmpBudIcon(); },
    "arr-mosaic": function () { return mosaicIcon(); },
    "simple-pinnate": function (n) { return simpleIcon("pinnate", n); },
    "simple-palmate": function (n) { return simpleIcon("palmate", n); },
    "simple-parallel": function (n) { return simpleIcon("parallel", n); },
    "simple-arcuate": function (n) { return simpleIcon("arcuate", n); },
    "cmp-pinnate": function (n) { return cmpPinnate(true, n); },
    "cmp-paripinnate": function (n) { return cmpPinnate(false, n); },
    "cmp-palmate": function (n) { return cmpPalmate(n); },
    "cmp-ternate": function (n) { return cmpTernate(n); },
    "arr-alt": function (n) { return arrIcon("alt", n); },
    "arr-opp": function (n) { return arrIcon("opp", n); },
    "arr-whorl": function (n) { return arrIcon("whorl", n); }
  };

  // ---------- видоизменения листьев (рисунки вместо эмодзи) ----------
  function radial(id, a, b) { return '<radialGradient id="' + id + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient>'; }
  function lin(id, a, b, horiz) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horiz ? 1 : 0) + '" y2="' + (horiz ? 0 : 1) + '"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'; }
  var MODS = {
    "кактус": function () {
      var a = nid("c"), b = nid("c"), s = "<defs>" + '<linearGradient id="' + a + '" x1="0" x2="1"><stop offset="0" stop-color="#2f8a3a"/><stop offset=".5" stop-color="#78d36a"/><stop offset="1" stop-color="#2f8a3a"/></linearGradient>' + lin(b, "#e98b5a", "#b4532a") + "</defs>";
      s += '<path d="M62,168 L138,168 L130,196 L70,196Z" fill="url(#' + b + ')"/><rect x="58" y="160" width="84" height="12" rx="4" fill="#d9774a"/>';
      s += '<path d="M78,160 L78,58 Q100,22 122,58 L122,160Z" fill="url(#' + a + ')" stroke="#1f6a2a" stroke-width="2"/>';
      s += '<path d="M78,118 L58,118 Q46,118 46,104 L46,78 Q53,66 60,78 L60,104 L78,104Z" fill="url(#' + a + ')" stroke="#1f6a2a" stroke-width="2"/>';
      s += '<path d="M122,100 L142,100 Q154,100 154,86 L154,66 Q147,54 140,66 L140,86 L122,86Z" fill="url(#' + a + ')" stroke="#1f6a2a" stroke-width="2"/>';
      s += '<path d="M92,44 L92,158 M108,44 L108,158" stroke="#1f6a2a" stroke-width="1.4" opacity=".45"/>';
      for (var y = 56; y < 156; y += 16) [84, 100, 116].forEach(function (x, k) {
        var yy = y + (k % 2) * 8;
        s += '<path d="M' + (x - 5) + "," + (yy - 3) + " L" + (x + 5) + "," + (yy + 3) + " M" + (x - 5) + "," + (yy + 3) + " L" + (x + 5) + "," + (yy - 3) + " M" + x + "," + (yy - 6) + " L" + x + "," + (yy + 6) + '" stroke="#fff6c8" stroke-width="1.3" stroke-linecap="round"/>';
      });
      s += '<g transform="translate(100,36)">' + [0, 72, 144, 216, 288].map(function (r) { return '<ellipse rx="6" ry="12" cy="-9" fill="#ff6fa3" transform="rotate(' + r + ')"/>'; }).join("") + '<circle r="5" fill="#ffd23f"/></g>';
      return frame(s);
    },
    "венерина мухоловка": function () {
      var a = nid("f"), s = "<defs>" + radial(a, "#ff7a7a", "#c3122f") + "</defs>";
      s += leaf(100, 196, 70, 16, -30, "pinnate", { shape: "obovate", col: C.g2 }) + leaf(100, 196, 64, 14, 34, "pinnate", { shape: "obovate", col: C.g2 });
      s += stemLine(100, 196, 100, 128, 7, "#5fae3e");
      // верхняя и нижняя половинки ловушки
      s += '<path d="M40,104 Q100,28 160,104Z" fill="#6cc04a" stroke="#2f7a22" stroke-width="2.5"/><path d="M50,102 Q100,44 150,102Z" fill="url(#' + a + ')"/>';
      s += '<path d="M40,116 Q100,190 160,116Z" fill="#6cc04a" stroke="#2f7a22" stroke-width="2.5"/><path d="M50,118 Q100,174 150,118Z" fill="url(#' + a + ')"/>';
      for (var x = 44; x <= 156; x += 8) s += '<path d="M' + x + ",104 l" + ((x - 100) * 0.06) + ",8 M" + x + ",116 l" + ((x - 100) * 0.06) + ',-8" stroke="#3f9a2c" stroke-width="2.2" stroke-linecap="round"/>';
      s += '<g transform="translate(150,52)"><ellipse rx="8" ry="5" fill="#333"/><ellipse cx="-3" cy="-6" rx="6" ry="4" fill="#cfe9ff" opacity=".85"/><ellipse cx="4" cy="-6" rx="6" ry="4" fill="#cfe9ff" opacity=".85"/><circle cx="7" cy="0" r="2.5" fill="#a00"/></g>';
      s += '<path d="M138,62 q-6,8 -14,6 q-8,-2 -12,6" fill="none" stroke="#777" stroke-width="1" stroke-dasharray="2 3"/>';
      return frame(s);
    },
    "алоэ": function () {
      var b = nid("a"), s = "<defs>" + lin(b, "#e98b5a", "#b4532a") + "</defs>";
      var col = ["#b8ead0", "#4f9f73", "#2a6a4a", "#2e6e4f"];
      [[-62, 110], [62, 110], [-38, 140], [38, 140], [-16, 156], [16, 150], [0, 160]].forEach(function (q) {
        s += leaf(100, 168, q[1], 24, q[0], "parallel", { shape: "lance", teeth: 7, col: col, flat: false });
      });
      for (var i = 0; i < 9; i++) s += '<ellipse cx="' + (92 + (i % 3) * 8) + '" cy="' + (70 + i * 9) + '" rx="2" ry="1.2" fill="#fff" opacity=".7"/>';
      s += '<path d="M64,166 L136,166 L128,196 L72,196Z" fill="url(#' + b + ')"/><rect x="60" y="160" width="80" height="12" rx="4" fill="#d9774a"/>';
      s += '<path d="M150,40 q6,10 0,14 q-6,-4 0,-14Z M160,62 q5,8 0,11 q-5,-3 0,-11Z" fill="#7cc8ff"/>';
      return frame(s);
    },
    "лук": function () {
      var a = nid("o"), s = "<defs>" + radial(a, "#ffd98a", "#c47a1c") + "</defs>";
      [-14, -4, 6, 16].forEach(function (dx, k) { s += '<path d="M' + (100 + dx * 0.4) + ",80 Q" + (100 + dx * 2) + "," + (40 - k * 4) + " " + (100 + dx * 2.6) + "," + (12 + k * 3) + '" stroke="#4fae3a" stroke-width="7" fill="none" stroke-linecap="round"/>'; });
      s += '<path d="M100,72 C140,86 162,120 148,152 C138,174 120,182 100,182 C80,182 62,174 52,152 C38,120 60,86 100,72Z" fill="url(#' + a + ')" stroke="#9a5a12" stroke-width="2.5"/>';
      s += '<path d="M100,76 C120,100 124,150 100,180 M100,76 C80,100 76,150 100,180 M100,76 C136,104 142,148 118,178 M100,76 C64,104 58,148 82,178" fill="none" stroke="#a8641a" stroke-width="1.6" opacity=".6"/>';
      for (var i = -3; i <= 3; i++) s += '<path d="M' + (100 + i * 5) + ",182 q" + (i * 3) + ",8 " + (i * 2) + ',14" stroke="#c9b48a" stroke-width="1.6" fill="none"/>';
      // правая половина — разрез: видны сочные чешуи (видоизменённые листья) на плоском донце
      var cp = nid("oc"), bulb = "M100,72 C140,86 162,120 148,152 C138,174 120,182 100,182 C80,182 62,174 52,152 C38,120 60,86 100,72Z";
      s += '<defs><clipPath id="' + cp + '"><rect x="100" y="60" width="70" height="130"/></clipPath></defs>';
      s += '<g clip-path="url(#' + cp + ')"><path d="' + bulb + '" fill="#fff6dc" stroke="#9a5a12" stroke-width="2.5"/>';
      for (var q = 0; q < 5; q++) s += '<path d="M100,' + (174 - q * 2) + " C" + (146 - q * 10) + "," + (168 - q * 4) + " " + (142 - q * 9) + "," + (98 + q * 8) + " 100," + (78 + q * 12) + '" fill="none" stroke="#e0b55a" stroke-width="2.6"/>';
      s += "</g>";
      s += '<path d="M78,176 Q100,170 122,176 L120,182 Q100,186 80,182Z" fill="#b08550" stroke="#7a5426" stroke-width="1.2"/>';
      return frame(s);
    },
    "горох": function () {
      var s = stemLine(100, 198, 100, 70, 4, "#5fae3e");
      s += leaf(100, 160, 50, 30, 64, "pinnate", { shape: "oval", col: C.pea }) + leaf(100, 160, 50, 30, -64, "pinnate", { shape: "oval", col: C.pea });
      s += leaf(100, 116, 44, 26, 60, "pinnate", { shape: "oval", col: C.pea }) + leaf(100, 116, 44, 26, -60, "pinnate", { shape: "oval", col: C.pea });
      s += tendril(100, 72, -34, 70, "#3f9a2c") + tendril(100, 72, 30, 64, "#3f9a2c") + tendril(100, 72, 0, 80, "#3f9a2c");
      s += '<path d="M150,186 q18,-20 34,-30 q-6,24 -34,30Z" fill="#8fdc6a" stroke="#3f8a2a" stroke-width="1.5"/>' + [158, 166, 174].map(function (x, k) { return '<circle cx="' + x + '" cy="' + (176 - k * 6) + '" r="3.4" fill="#5fbf3e"/>'; }).join("");
      return frame(s);
    },
    "чина": function () {
      var s = stemLine(100, 198, 100, 64, 3, "#5fae3e");
      for (var i = 0; i < 5; i++) { var y = 176 - i * 22; s += leaf(100, y, 30, 8, 70, "pinnate", { shape: "lance", col: C.g }) + leaf(100, y, 30, 8, -70, "pinnate", { shape: "lance", col: C.g }); }
      s += tendril(100, 66, -20, 62, "#3f9a2c") + tendril(100, 66, 26, 54, "#3f9a2c");
      s += '<g transform="translate(152,60)">' + [0, 1, 2].map(function (k) { return '<path d="M0,' + (k * 14) + ' q-14,-6 -10,6 q4,6 10,-6Z" fill="#a35bd8"/>'; }).join("") + "</g>";
      return frame(s);
    },
    "барбарис": function () {
      var s = '<path d="M40,190 Q90,140 110,90 Q124,56 160,24" stroke="#7a4a22" stroke-width="7" fill="none" stroke-linecap="round"/>';
      [[72, 160], [98, 116], [128, 66]].forEach(function (q, k) {
        s += '<path d="M' + q[0] + "," + q[1] + " l-24,-2 M" + q[0] + "," + q[1] + " l-14,-20 M" + q[0] + "," + q[1] + ' l-22,14" stroke="#8a5a2a" stroke-width="2.4" stroke-linecap="round"/>';
        [20, 50, 80, 110].forEach(function (a) { s += leaf(q[0], q[1], 26, 9, a, "pinnate", { shape: "obovate", col: C.g }); });
        if (k < 2) s += '<g transform="translate(' + (q[0] + 14) + "," + (q[1] + 18) + ')">' + [0, 1, 2].map(function (j) { return '<ellipse cx="' + (j * 7 - 7) + '" cy="' + (j % 2) * 6 + '" rx="3.5" ry="6" fill="#e3263b"/>'; }).join("") + "</g>";
      });
      return frame(s);
    },
    "росянка": function () {
      var s = "";
      [-66, -33, 0, 33, 66, -96, 96].forEach(function (a, k) {
        var L = k > 4 ? 60 : 84, inner = '<line x1="0" y1="0" x2="0" y2="' + (-L + 22) + '" stroke="#6fae3e" stroke-width="3.5" stroke-linecap="round"/>' +
          '<circle cy="' + (-L + 10) + '" r="15" fill="#c43a3a" stroke="#8a1f1f" stroke-width="1.5"/><circle cy="' + (-L + 10) + '" r="9" fill="#e86a5a"/>';
        for (var j = 0; j < 12; j++) {
          var an = j / 12 * Math.PI * 2, x1 = Math.cos(an) * 13, y1 = -L + 10 + Math.sin(an) * 13, x2 = Math.cos(an) * 22, y2 = -L + 10 + Math.sin(an) * 22;
          inner += '<line x1="' + R(x1) + '" y1="' + R(y1) + '" x2="' + R(x2) + '" y2="' + R(y2) + '" stroke="#d2443f" stroke-width="1.4"/><circle cx="' + R(x2) + '" cy="' + R(y2) + '" r="2.4" fill="#dff3ff" stroke="#9cd3f5" stroke-width=".8"/>';
        }
        s += g(100, 172, a, inner);
      });
      return frame(s);
    }
  };
  // виктория амазонская: огромный круглый лист с бортиком; ребёнок — для масштаба
  MODS["виктория"] = function () {
    var w = nid("v"), l = nid("v"), s = "<defs>" + lin(w, "#8fd3ff", "#2f86c9") + radial(l, "#9fe36b", "#3d8f2a") + "</defs>";
    s += '<rect x="4" y="92" width="192" height="104" rx="22" fill="url(#' + w + ')"/>';
    s += '<path d="M10,122 q12,-5 24,0 M150,186 q12,-5 24,0 M18,184 q10,-4 20,0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>';
    s += '<ellipse cx="100" cy="150" rx="94" ry="34" fill="#8a2f3a"/>';
    s += '<ellipse cx="100" cy="146" rx="88" ry="29" fill="url(#' + l + ')" stroke="#2f6b22" stroke-width="2"/>';
    for (var i = 0; i < 16; i++) { var a = i / 16 * Math.PI * 2; s += '<line x1="100" y1="146" x2="' + R(100 + Math.cos(a) * 84) + '" y2="' + R(146 + Math.sin(a) * 27) + '" stroke="#2f7a22" stroke-width="1.4" opacity=".55"/>'; }
    s += '<g transform="translate(100,124)"><rect x="-8" y="0" width="16" height="20" rx="5" fill="#ff5a5a"/><rect x="-7" y="18" width="5" height="10" rx="2" fill="#3b5bdb"/><rect x="2" y="18" width="5" height="10" rx="2" fill="#3b5bdb"/>' +
      '<circle cy="-8" r="9" fill="#ffd2a8"/><path d="M-9,-10 Q0,-22 9,-10 Q4,-15 -9,-10Z" fill="#7a4a22"/><circle cx="-3" cy="-8" r="1.3" fill="#333"/><circle cx="3" cy="-8" r="1.3" fill="#333"/>' +
      '<path d="M-8,4 L-16,-6 M8,4 L16,-6" stroke="#ffd2a8" stroke-width="4" stroke-linecap="round"/></g>';
    s += '<g transform="translate(170,112)">' + [0, 60, 120, 180, 240, 300].map(function (r) { return '<ellipse rx="5" ry="11" cy="-8" fill="#fff" stroke="#f3b6cf" stroke-width="1" transform="rotate(' + r + ')"/>'; }).join("") + '<circle r="5" fill="#ffd23f"/></g>';
    return frame(s);
  };
  // осень: хлорофилл разрушился — лист из зелёного становится жёлтым
  MODS["осенний лист"] = function () {
    var yel = ["#fff08a", "#f5a623", "#b5651d", "#c4731f"];
    var s = leaf(48, 156, 64, 0, -10, "palmate", { lobes: "maple", col: C.maple }) + leaf(152, 156, 64, 0, 10, "palmate", { lobes: "maple", col: yel });
    s += '<path d="M89,120 L107,120" stroke="#8a6a3a" stroke-width="5" stroke-linecap="round"/><path d="M104,112 L114,120 L104,128Z" fill="#8a6a3a"/>';
    return frame(s);
  };
  // листопад: дерево сбрасывает листья на зиму
  MODS["листопад"] = function () {
    var s = '<path d="M60,196 Q130,186 196,196Z" fill="#e8b04a" opacity=".55"/>';
    s += '<path d="M96,196 L98,120 Q99,100 92,80 M98,128 Q118,110 140,96 M97,104 Q78,90 60,78 M96,90 Q104,62 122,44 M93,84 Q86,60 70,46 M128,104 Q144,82 152,64" stroke="#7a4a22" stroke-width="5" fill="none" stroke-linecap="round"/>';
    s += '<path d="M96,196 L100,196 L102,120" stroke="#7a4a22" stroke-width="9" fill="none"/>';
    [[140, 96, 20, "#f5a623"], [152, 64, -30, "#e8592e"], [70, 46, 40, "#f5c518"], [122, 44, -10, "#f5a623"]].forEach(function (q) {
      s += leaf(q[0], q[1], 16, 6, q[2], "pinnate", { shape: "ovate", col: ["#ffe27a", q[3], "#a0581a", "#a0581a"], flat: true });
    });
    [[40, 120, 160, "#f5a623"], [160, 132, 220, "#e8592e"], [56, 164, 80, "#f5c518"], [150, 176, 300, "#f5a623"], [30, 70, 30, "#e8592e"], [176, 92, 120, "#f5c518"]].forEach(function (q) {
      s += leaf(q[0], q[1], 18, 7, q[2], "pinnate", { shape: "ovate", col: ["#ffe27a", q[3], "#a0581a", "#a0581a"], flat: true });
      s += '<path d="M' + (q[0] - 10) + "," + (q[1] - 18) + " q6,6 2,12" + '" stroke="#bbb" stroke-width="1" fill="none" stroke-dasharray="2 2"/>';
    });
    s += '<g transform="translate(26,22)" stroke="#8cc8ee" stroke-width="2" stroke-linecap="round"><path d="M-9,0 L9,0 M-4.5,-7.8 L4.5,7.8 M-4.5,7.8 L4.5,-7.8"/></g>';
    return frame(s);
  };
  MODS["вика"] = MODS["чина"];
  function plant(name) {
    var n = String(name || "").toLowerCase();
    for (var k in MODS) if (n.indexOf(k) === 0) return MODS[k]();
    return "";
  }

  // ---------- картинка-герой для главной: солнце, лист, капли ----------
  function hero() {
    var sg = nid("h"), s = '<svg viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg"><defs>' + radial(sg, "#fff7b0", "#ffb703") + "</defs>";
    s += '<g transform="translate(150,40)">';
    for (var i = 0; i < 12; i++) s += '<rect x="-3" y="-40" width="6" height="14" rx="3" fill="#ffc93c" transform="rotate(' + i * 30 + ')"/>';
    s += '<circle r="24" fill="url(#' + sg + ')"/></g>';
    s += leaf(78, 160, 150, 52, 28, "pinnate", { shape: "ovate", teeth: 0, col: ["#b6f27a", "#2fa53a", "#1b6a1f", "#1f6a1f"], petiole: 14 });
    s += '<path d="M40,52 q7,12 0,16 q-7,-4 0,-16Z" fill="#6cc7ff" stroke="#2f8fd6" stroke-width="1"/><path d="M24,92 q5,9 0,12 q-5,-3 0,-12Z" fill="#6cc7ff"/>';
    s += '<g font-family="system-ui,sans-serif" font-weight="800" font-size="11"><circle cx="168" cy="110" r="15" fill="#e9f6ff" stroke="#9cc9ee"/><text x="168" y="114" text-anchor="middle" fill="#2a6fb0">O₂</text>' +
      '<circle cx="140" cy="140" r="16" fill="#fff" stroke="#c9c9c9"/><text x="140" y="144" text-anchor="middle" fill="#666">CO₂</text></g>';
    return s + "</svg>";
  }

  // ---------- внешнее строение листа ----------
  function outer() {
    var sh = nid("osh");
    var s = '<defs><linearGradient id="o-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf7ff"/><stop offset=".7" stop-color="#f4fbe9"/><stop offset="1" stop-color="#e6f5d2"/></linearGradient>' +
      '<linearGradient id="o-blade" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3fa52e"/><stop offset=".55" stop-color="#7fd955"/><stop offset="1" stop-color="#b4f07a"/></linearGradient>' +
      '<linearGradient id="o-stem" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4f8f2e"/><stop offset=".45" stop-color="#a6dc72"/><stop offset="1" stop-color="#4f8f2e"/></linearGradient>' +
      '<radialGradient id="o-bud" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#f6c26a"/><stop offset="1" stop-color="#a5651f"/></radialGradient>' +
      '<radialGradient id="o-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff7b0"/><stop offset=".6" stop-color="#ffd23f"/><stop offset="1" stop-color="#ffb703"/></radialGradient>' +
      '<filter id="' + sh + '" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="4" dy="6" stdDeviation="5" flood-color="#1b4d12" flood-opacity=".22"/></filter></defs>';
    s += '<rect width="420" height="520" fill="url(#o-bg)"/>';
    // декор (не кликается)
    s += '<g pointer-events="none"><g transform="translate(150,64)">';
    for (var r = 0; r < 10; r++) s += '<rect x="-2.5" y="-36" width="5" height="11" rx="2.5" fill="#ffd23f" opacity=".8" transform="rotate(' + r * 36 + ')"/>';
    s += '<circle r="21" fill="url(#o-sun)"/></g>' +
      '<path d="M0,500 Q110,470 220,492 T420,486 L420,520 L0,520Z" fill="#c9eba4" opacity=".7"/></g>';
    // стебель
    s += '<g data-part="stem"><rect x="58" y="0" width="22" height="520" rx="8" fill="url(#o-stem)" stroke="#3f7428" stroke-width="2"/>' +
      '<ellipse cx="69" cy="420" rx="14" ry="6" fill="#5e9a3a"/></g>';
    // прилистники
    s += '<g data-part="stipules">' + leaf(86, 424, 44, 13, 112, "pinnate", { col: C.g }) + leaf(84, 426, 40, 12, 168, "pinnate", { col: C.g }) +
      '<circle cx="118" cy="455" r="26" fill="transparent"/></g>';
    // пазушная почка
    s += '<g data-part="bud"><path d="M80,404 C86,388 96,380 104,378 C104,390 96,402 80,408Z" fill="url(#o-bud)" stroke="#6e430f" stroke-width="2"/>' +
      '<path d="M84,400 C90,390 96,386 100,384" stroke="#ffe2a8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8" pointer-events="none"/>' +
      '<circle cx="93" cy="393" r="16" fill="transparent"/></g>';
    // черешок
    s += '<g data-part="petiole"><path d="M84,418 C120,400 160,370 196,330" fill="none" stroke="transparent" stroke-width="26"/>' +
      '<path d="M84,418 C120,400 160,370 196,330" fill="none" stroke="#3f8a24" stroke-width="10" stroke-linecap="round"/>' +
      '<path d="M86,414 C120,397 158,368 193,330" fill="none" stroke="#a6e07a" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>';
    // основание листа
    s += '<g data-part="base"><ellipse cx="86" cy="418" rx="12" ry="9" fill="#4f8a32" stroke="#2f5d1c" stroke-width="2"/>' +
      '<circle cx="86" cy="418" r="15" fill="transparent"/></g>';
    // пластинка с жилками
    var len = 300, w = 100;
    var blade = '<path d="' + bladeD(len, w) + '" fill="url(#o-blade)" stroke="' + STROKE + '" stroke-width="3"/>' +
      '<path d="M0,0 C' + w + "," + R(-len * 0.22) + " " + R(w * 0.95) + "," + R(-len * 0.72) + " 0," + (-len) + 'Z" fill="#fff" opacity=".13" pointer-events="none"/>' +
      '<g pointer-events="none"><path d="M-40,-150 q6,11 0,15 q-6,-4 0,-15Z" fill="#dff4ff" stroke="#8cc8ee" stroke-width="1.2" opacity=".9"/>' +
      '<path d="M44,-92 q5,9 0,12 q-5,-3 0,-12Z" fill="#dff4ff" stroke="#8cc8ee" stroke-width="1.2" opacity=".9"/></g>';
    var side = "";
    for (var j = 1; j <= 6; j++) {
      var yy = -len * (0.06 + j * 0.12), ww = w * (0.9 - Math.abs(j - 2.8) * 0.12);
      var d = "M0," + R(yy) + " Q" + R(ww * 0.5) + "," + R(yy - 12) + " " + R(ww * 0.85) + "," + R(yy - 40) +
        " M0," + R(yy) + " Q" + R(-ww * 0.5) + "," + R(yy - 12) + " " + R(-ww * 0.85) + "," + R(yy - 40);
      side += '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="14"/><path d="' + d + '" fill="none" stroke="' + VEIN + '" stroke-width="3" stroke-linecap="round" opacity=".85"/>';
    }
    var mid = '<line x1="0" y1="0" x2="0" y2="' + (-len + 8) + '" stroke="transparent" stroke-width="18"/>' +
      '<line x1="0" y1="0" x2="0" y2="' + (-len + 8) + '" stroke="' + VEIN + '" stroke-width="6" stroke-linecap="round"/>' +
      '<line x1="-1.2" y1="-4" x2="-1.2" y2="' + (-len + 14) + '" stroke="#bdf08f" stroke-width="1.6" stroke-linecap="round" opacity=".7" pointer-events="none"/>';
    var edge = '<path d="' + bladeD(len, w) + '" fill="none" stroke="transparent" stroke-width="16"/>' +
      '<path d="' + bladeD(len, w) + '" fill="none" stroke="' + STROKE + '" stroke-width="3"/>';   // видимый контур: при подсветке «края» светится весь край
    var tip = '<circle cx="0" cy="' + (-len) + '" r="18" fill="transparent"/><circle cx="0" cy="' + (-len) + '" r="5" fill="#2f6b22"/>';
    s += '<defs><clipPath id="bladeclip"><path d="' + bladeD(len, w) + '"/></clipPath></defs>';
    side = '<g clip-path="url(#bladeclip)">' + side + "</g>";
    s += g(196, 330, 32, '<g data-part="blade">' + blade + '<g data-part="edge">' + edge + "</g>" + '<g data-part="veins">' + side + "</g>" +
      '<g data-part="midrib">' + mid + "</g>" + '<g data-part="tip">' + tip + "</g></g>", ' filter="url(#' + sh + ')"');
    return '<svg viewBox="0 0 420 520" xmlns="http://www.w3.org/2000/svg">' + s + '<g class="labels"></g></svg>';
  }

  // ---------- поперечный срез листа ----------
  function cross() {
    var P = nid("x"), pal_ = P + "p", chl = P + "c", spg = P + "s", epi = P + "e", air = P + "a", grd = P + "g", bun = P + "b";
    var s = "<defs>" +
      '<linearGradient id="' + pal_ + '" x1="0" x2="1"><stop offset="0" stop-color="#7fcf55"/><stop offset=".45" stop-color="#b9f28e"/><stop offset="1" stop-color="#86d45c"/></linearGradient>' +
      radial(chl, "#5fd35f", "#127a28") + radial(spg, "#ecfccf", "#b6e486") + lin(epi, "#f8fcff", "#d2e8fb") +
      lin(air, "#fff8dc", "#ffe9a8") + radial(grd, "#d2f7ae", "#7fcb55") + radial(bun, "#fbf1d8", "#e2c890") + "</defs>";
    s += '<rect width="640" height="372" fill="#f4faff"/>';
    s += '<g pointer-events="none"><text x="22" y="11" font-size="11" fill="#2f6f9a" font-weight="800">☀ верхняя сторона листа (свет)</text>';
    for (var r = 0; r < 6; r++) s += '<path d="M' + (300 + r * 50) + ",0 l-6,10" + '" stroke="#ffc93c" stroke-width="2.5" stroke-linecap="round"/>';
    s += '<text x="22" y="366" font-size="11" fill="#2f6f9a" font-weight="800">нижняя сторона листа</text></g>';
    // межклетники — воздух МЕЖДУ клетками: прямоугольник с маской-дырками под клетки губчатой ткани и жилку,
    // чтобы при подсветке светились именно промежутки, а не сплошная плашка (маска дописывается после губчатой ткани)
    s += '<rect data-part="air" x="20" y="166" width="600" height="138" fill="url(#' + air + ')" mask="url(#' + P + 'm)"/>';
    s += '<g data-part="cuticle"><rect x="20" y="2" width="600" height="22" fill="transparent"/><rect x="20" y="14" width="600" height="10" rx="4" fill="#ffd43b" stroke="#d1a10f"/>' +
      '<rect x="24" y="15.5" width="592" height="2.5" rx="1.2" fill="#fff6c0" opacity=".8" pointer-events="none"/></g>';
    var i, x, k;
    var up = '<g data-part="epi_up">';
    for (i = 0; i < 12; i++) up += '<rect x="' + (20 + i * 50) + '" y="24" width="50" height="34" rx="3" fill="url(#' + epi + ')" stroke="#7fb0d8" stroke-width="1.5"/>';
    s += up + "</g>";
    var pal = '<g data-part="palisade">';
    for (i = 0; i < 20; i++) {
      x = 21 + i * 30;
      pal += '<rect x="' + x + '" y="60" width="28" height="104" rx="11" fill="url(#' + pal_ + ')" stroke="#3f9a2c" stroke-width="1.5"/>';
      for (k = 0; k < 6; k++) pal += '<ellipse cx="' + (x + 8 + (k % 2) * 12) + '" cy="' + (73 + k * 16) + '" rx="4.8" ry="3.3" fill="url(#' + chl + ')"/>';
    }
    s += pal + "</g>";
    var sp = '<g data-part="spongy">', row = 0, y, holes = "";
    for (y = 186; y <= 290; y += 34, row++) {
      for (x = 40 + (row % 2) * 24; x < 610; x += 50) {
        var dx = x - 320, dy = y - 234;
        if (dx * dx + dy * dy < 66 * 66) continue;
        if (y > 280 && x > 410 && x < 530) continue;
        var rx = 17 + ((x * 7 + y) % 5), ry = 12 + ((x + y * 3) % 4);
        holes += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (rx + 1) + '" ry="' + (ry + 1) + '" fill="#000"/>';
        sp += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + spg + ')" stroke="#5aa83e" stroke-width="1.5"/>' +
          '<ellipse cx="' + (x - 6) + '" cy="' + (y - 2) + '" rx="4" ry="2.8" fill="url(#' + chl + ')"/><ellipse cx="' + (x + 7) + '" cy="' + (y + 3) + '" rx="4" ry="2.8" fill="url(#' + chl + ')"/>';
      }
    }
    s += sp + "</g>";
    s += '<mask id="' + P + 'm" maskUnits="userSpaceOnUse" x="20" y="166" width="600" height="138"><rect x="20" y="166" width="600" height="138" fill="#fff"/>' +
      holes + '<circle cx="320" cy="234" r="55" fill="#000"/></mask>';
    // жилка
    var v = '<g data-part="vein"><circle cx="320" cy="234" r="54" fill="url(#' + bun + ')" stroke="#a9874f" stroke-width="2.5"/>' +
      '<g data-part="fibers"><circle cx="320" cy="234" r="50" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/><circle cx="320" cy="234" r="49" fill="none" stroke="#dcbf82" stroke-width="9"/>' +
      '<circle cx="320" cy="234" r="49" fill="none" stroke="#a9874f" stroke-width="1" stroke-dasharray="3 4"/></g>';
    v += '<g data-part="xylem"><rect x="276" y="194" width="88" height="40" rx="12" fill="#d3e6fa"/>';
    [[294, 210, 9], [318, 206, 10], [342, 210, 9], [304, 226, 6.5], [330, 226, 6.5]].forEach(function (c) {
      v += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#f4fbff" stroke="#2f6eb5" stroke-width="4"/><circle cx="' + (c[0] - c[2] * 0.3) + '" cy="' + (c[1] - c[2] * 0.3) + '" r="' + R(c[2] * 0.3) + '" fill="#9fd0ff" opacity=".7"/>';
    });
    v += '</g><g data-part="phloem"><rect x="282" y="238" width="76" height="36" rx="12" fill="#fbd6aa"/>';
    [[295, 249], [309, 247], [323, 249], [337, 247], [349, 251], [302, 263], [316, 263], [330, 263], [344, 263]].forEach(function (c) {
      v += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="5.5" fill="#f5b674" stroke="#b5732f" stroke-width="1.5"/>';
    });
    s += v + "</g></g>";
    var lo = '<g data-part="epi_low">';
    for (i = 0; i < 12; i++) { if (i === 8 || i === 9) continue; lo += '<rect x="' + (20 + i * 50) + '" y="304" width="50" height="30" rx="3" fill="url(#' + epi + ')" stroke="#7fb0d8" stroke-width="1.5"/>'; }
    lo += '<rect x="420" y="304" width="5" height="30" fill="#e3f0fc"/><rect x="515" y="304" width="5" height="30" fill="#e3f0fc"/>';
    s += lo + "</g>";
    var st = '<g data-part="stoma"><rect x="460" y="300" width="20" height="40" fill="transparent"/><rect x="466" y="300" width="8" height="40" fill="#5a4a2a"/>';
    st += '<g data-part="guard"><ellipse cx="446" cy="319" rx="21" ry="14" fill="url(#' + grd + ')" stroke="#3f8a2e" stroke-width="2.5"/>' +
      '<ellipse cx="494" cy="319" rx="21" ry="14" fill="url(#' + grd + ')" stroke="#3f8a2e" stroke-width="2.5"/>' +
      '<ellipse cx="440" cy="316" rx="3.6" ry="2.6" fill="url(#' + chl + ')"/><ellipse cx="451" cy="322" rx="3.6" ry="2.6" fill="url(#' + chl + ')"/>' +
      '<ellipse cx="489" cy="316" rx="3.6" ry="2.6" fill="url(#' + chl + ')"/><ellipse cx="500" cy="322" rx="3.6" ry="2.6" fill="url(#' + chl + ')"/></g>';
    s += st + "</g>";
    s += '<g data-part="cuticle"><rect x="20" y="334" width="600" height="20" fill="transparent"/><rect x="20" y="334" width="446" height="8" rx="4" fill="#ffd43b" stroke="#d1a10f"/>' +
      '<rect x="474" y="334" width="146" height="8" rx="4" fill="#ffd43b" stroke="#d1a10f"/></g>';   // у устьичной щели кутикулы нет — щель открыта наружу
    return '<svg viewBox="0 0 640 372" xmlns="http://www.w3.org/2000/svg">' + s + '<g class="labels"></g></svg>';
  }

  // ---------- схемы процессов и опыта Лаб. №6 (уроки breath / photo / lab) ----------
  // Ключи регистрируются в ICONS → в уроке show: { icon: "lab6-result" }. Класс lsx — крупный показ (leaf/style.css).
  var PALE = ["#fffbe6", "#efe4a8", "#b9a660", "#cdbd78"],      // лист без хлорофилла (после спирта)
    IOD = ["#f6e2a6", "#e2c370", "#9d7c2e", "#b8954a"],         // лист, политый йодом, где крахмала нет
    STARCH = ["#6f7fe0", "#2c3aa0", "#1b2568", "#24308a"];      // крахмал + йод = синий
  function bigFrame(inner) { return '<svg class="lsx" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,Segoe UI,sans-serif" font-weight="800">' + inner + "</svg>"; }
  function arrowL(x1, y1, x2, y2, col, w) {
    w = w || 4;
    var a = Math.atan2(y2 - y1, x2 - x1), h = w * 2.6, bx = x2 - Math.cos(a) * h, by = y2 - Math.sin(a) * h, nx = -Math.sin(a) * h * 0.6, ny = Math.cos(a) * h * 0.6;
    return '<path d="M' + R(x1) + "," + R(y1) + " L" + R(bx) + "," + R(by) + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<path d="M' + R(x2) + "," + R(y2) + " L" + R(bx + nx) + "," + R(by + ny) + " L" + R(bx - nx) + "," + R(by - ny) + 'Z" fill="' + col + '" stroke="' + col + '" stroke-width="1.5" stroke-linejoin="round"/>';
  }
  function tx(x, y, t, size, col, anchor) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 12) + '" fill="' + (col || "#24425a") + '" text-anchor="' + (anchor || "middle") + '" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">' + t + "</text>";
  }
  function badge(x, y, n, col) {
    return '<circle cx="' + x + '" cy="' + y + '" r="9" fill="' + (col || "#24425a") + '" stroke="#fff" stroke-width="2"/><text x="' + x + '" y="' + (y + 4.2) + '" font-size="12" fill="#fff" text-anchor="middle">' + n + "</text>";
  }
  function sun(x, y, r) {
    var s = '<g transform="translate(' + x + "," + y + ')">';
    for (var i = 0; i < 10; i++) s += '<rect x="-2" y="' + (-r - 9) + '" width="4" height="7" rx="2" fill="#ffc93c" transform="rotate(' + i * 36 + ')"/>';
    return s + '<circle r="' + r + '" fill="#ffd43b" stroke="#f2a516" stroke-width="2"/></g>';
  }
  function moon(x, y, r) {
    return '<path d="M' + x + "," + (y - r) + " A" + r + "," + r + " 0 1,0 " + (x + r * 0.9) + "," + (y + r * 0.45) + " A" + (r * 0.8) + "," + (r * 0.8) + " 0 1,1 " + x + "," + (y - r) + 'Z" fill="#ffe9a0" stroke="#d9b54a" stroke-width="1.5"/>';
  }
  function pot(x, y) {
    return '<path d="M' + (x - 24) + "," + y + " L" + (x + 24) + "," + y + " L" + (x + 18) + "," + (y + 26) + " L" + (x - 18) + "," + (y + 26) + 'Z" fill="#d9774a" stroke="#9c4a26" stroke-width="2"/>' +
      '<rect x="' + (x - 27) + '" y="' + (y - 6) + '" width="54" height="8" rx="3" fill="#e88a5c" stroke="#9c4a26" stroke-width="2"/>';
  }
  // лист опыта: основание (100,165), длина 135 — одинаковый на всех шагах, чтобы ребёнок узнавал его
  var LX = 100, LY = 165, LL = 135, LW = 50;
  var STRIP = { y: 66, h: 44 }, RHOMB = [[100, 72], [113, 88], [100, 104], [87, 88]];
  function rhombPts() { return RHOMB.map(function (p) { return p.join(","); }).join(" "); }
  function expLeaf(col) { return leaf(LX, LY, LL, LW, 0, "pinnate", { shape: "ovate", col: col, petiole: 22, flat: 1 }); }

  var EXTRA = {
    // шаг 1: растение в тёмном шкафу
    "lab6-dark": function () {
      var s = '<rect x="28" y="14" width="144" height="176" rx="8" fill="#7a5532" stroke="#4a3018" stroke-width="3"/>' +
        '<rect x="38" y="24" width="124" height="156" rx="4" fill="#1d2138"/>' +
        '<path d="M172,16 L194,26 L194,184 L172,190Z" fill="#9b6d3f" stroke="#4a3018" stroke-width="2.5"/><circle cx="186" cy="104" r="3" fill="#e5c07b"/>';
      s += moon(62, 50, 12);
      for (var i = 0; i < 6; i++) s += '<circle cx="' + (96 + i * 11) + '" cy="' + (36 + (i % 3) * 9) + '" r="1.3" fill="#fff" opacity=".7"/>';
      s += '<g opacity=".72">' + stemLine(100, 152, 100, 84, 4, "#3f7a2a") +
        leaf(100, 132, 46, 18, -58, "pinnate", { shape: "ovate", col: C.dark, flat: 1 }) + leaf(100, 116, 46, 18, 58, "pinnate", { shape: "ovate", col: C.dark, flat: 1 }) +
        leaf(100, 92, 40, 16, -8, "pinnate", { shape: "ovate", col: C.dark, flat: 1 }) + "</g>" + pot(100, 152);
      s += tx(100, 176, "темно", 13, "#fff").replace('stroke="#fff"', 'stroke="#1d2138"');
      return bigFrame(s);
    },
    // шаг 2: лист с чёрной бумагой, в верхнем кусочке вырезан ромбик; растение на солнце
    "lab6-cover": function () {
      var s = sun(30, 30, 15) + tx(34, 182, "8–10 часов", 12, "#b26a00");
      s += expLeaf(C.g);
      s += '<path fill-rule="evenodd" d="M46,' + STRIP.y + " h108 v" + STRIP.h + " h-108Z M" + RHOMB.map(function (p) { return p.join(","); }).join(" L") + 'Z" fill="#1c1c1c" stroke="#000" stroke-width="1.5"/>' +
        '<rect x="40" y="' + (STRIP.y + 14) + '" width="8" height="16" rx="2" fill="#c0c6cc" stroke="#7d868f"/><rect x="152" y="' + (STRIP.y + 14) + '" width="8" height="16" rx="2" fill="#c0c6cc" stroke="#7d868f"/>';
      [[44, 40, 86, 80], [54, 28, 96, 70], [40, 52, 64, 120]].forEach(function (a) { s += '<path d="M' + a[0] + "," + a[1] + " L" + a[2] + "," + a[3] + '" stroke="#ffc93c" stroke-width="3" stroke-dasharray="6 5" stroke-linecap="round"/>'; });
      s += tx(160, 132, "чёрная", 11, "#222", "middle") + tx(160, 145, "бумага", 11, "#222", "middle");
      return bigFrame(s);
    },
    // шаг 3: лист в спирте на водяной бане — лист бледнеет, спирт зеленеет
    "lab6-alcohol": function () {
      var s = "";
      [[50, 52], [150, 52], [100, 40]].forEach(function (p) { s += '<path d="M' + p[0] + "," + (p[1] + 40) + " q-7,-10 0,-20 q7,-10 0,-20" + '" stroke="#b7c7d6" stroke-width="3" fill="none" stroke-linecap="round"/>'; });
      s += '<rect x="18" y="112" width="164" height="62" rx="8" fill="#d9efff" stroke="#5f8fb8" stroke-width="2.5"/><rect x="18" y="112" width="164" height="10" rx="5" fill="#bfe2ff"/>';
      s += '<rect x="68" y="56" width="64" height="114" rx="6" fill="#f3fbff" stroke="#6f8fa8" stroke-width="2.5"/>' +
        '<rect x="71" y="86" width="58" height="81" rx="4" fill="#5cc45c" opacity=".75"/>';
      s += leaf(100, 160, 64, 20, 6, "pinnate", { shape: "ovate", col: PALE, flat: 1 });
      s += tx(100, 78, "спирт", 12, "#2c6a2c");
      [70, 100, 130].forEach(function (x) { s += '<path d="M' + x + ",192 q-7,-9 0,-15 q7,6 0,15Z" + '" fill="#ff9a3c" stroke="#e0601a" stroke-width="1.2"/>'; });
      return bigFrame(s);
    },
    // шаг 4: бледный лист в чашке Петри, сверху капают йод
    "lab6-iodine": function () {
      var s = '<ellipse cx="100" cy="140" rx="88" ry="50" fill="#eef7ff" stroke="#8fb4d4" stroke-width="3"/><ellipse cx="100" cy="140" rx="80" ry="43" fill="none" stroke="#cfe3f5" stroke-width="2"/>';
      s += leaf(34, 140, 132, 30, 90, "pinnate", { shape: "ovate", col: PALE, flat: 1 });
      s += '<g transform="rotate(18 150 40)"><rect x="143" y="4" width="16" height="26" rx="8" fill="#e04848" stroke="#9c2020" stroke-width="2"/>' +
        '<path d="M145,30 h12 v40 l-6,10 l-6,-10Z" fill="#f4fbff" stroke="#6f8fa8" stroke-width="2"/><path d="M147,48 h8 v22 l-4,7 l-4,-7Z" fill="#a8541c"/></g>';
      s += '<path d="M128,96 q-5,8 0,11 q5,-3 0,-11Z" fill="#a8541c"/><path d="M124,112 q-4,7 0,9 q4,-2 0,-9Z" fill="#a8541c"/>';
      [[118, 132, 9], [96, 142, 7], [140, 146, 6]].forEach(function (c) { s += '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="' + R(c[2] * 0.6) + '" fill="#b8742c" opacity=".55"/>'; });
      s += tx(176, 64, "йод", 13, "#8a3a10");
      return bigFrame(s);
    },
    // результат: открытая часть и ромбик синие (крахмал), под бумагой — светлый (крахмала нет)
    "lab6-result": function () {
      var cp = nid("lr");
      var s = '<defs><clipPath id="' + cp + '"><path transform="translate(' + LX + "," + LY + ')" d="' + shapeD(LL, LW, "ovate") + '"/></clipPath></defs>';
      s += expLeaf(STARCH);
      s += '<g clip-path="url(#' + cp + ')"><rect x="40" y="' + STRIP.y + '" width="120" height="' + STRIP.h + '" fill="#f3dc98"/>' +
        '<polygon points="' + rhombPts() + '" fill="#2c3aa0" stroke="#1b2568" stroke-width="1.5"/></g>';
      s += '<rect x="46" y="' + STRIP.y + '" width="108" height="' + STRIP.h + '" fill="none" stroke="#6b6b6b" stroke-width="1.5" stroke-dasharray="4 3"/>';
      s += sun(178, 20, 9);
      s += '<rect x="6" y="164" width="14" height="12" rx="2" fill="#2c3aa0"/>' + tx(24, 174, "был свет:", 10.5, "#1b2568", "start") + tx(6, 190, "крахмал есть", 10.5, "#1b2568", "start") +
        '<rect x="124" y="164" width="14" height="12" rx="2" fill="#f3dc98" stroke="#b8954a"/>' + tx(142, 174, "темно:", 10.5, "#7a5a14", "start") + tx(124, 190, "крахмала нет", 10.5, "#7a5a14", "start");
      return bigFrame(s);
    },
    // рис. с. 124: стрелки 3 — свет, 4 — CO₂ из воздуха, 5 — вода из почвы к корням, 2 — O₂ от листьев
    "photo-plant": function () {
      var s = '<rect x="6" y="150" width="188" height="44" rx="8" fill="#c99a62"/><rect x="6" y="150" width="188" height="6" rx="3" fill="#a57a45"/>';
      s += '<path d="M100,152 L100,182 M100,160 L84,178 M100,160 L118,180 M100,170 L90,188 M100,170 L110,190" stroke="#f4e3c0" stroke-width="3" stroke-linecap="round" fill="none"/>';
      s += stemLine(100, 152, 100, 56, 5, "#3f8a2a") +
        leaf(100, 128, 58, 20, -62, "pinnate", { shape: "ovate", col: C.g }) + leaf(100, 108, 58, 20, 62, "pinnate", { shape: "ovate", col: C.g }) +
        leaf(100, 84, 46, 17, -40, "pinnate", { shape: "ovate", col: C.g }) + leaf(100, 60, 40, 15, 12, "pinnate", { shape: "ovate", col: C.g });
      s += sun(24, 24, 13) + arrowL(40, 40, 72, 84, "#f2a516", 4) + badge(48, 66, 3, "#e08a00");
      s += arrowL(192, 120, 150, 112, "#7c8a96", 4) + tx(176, 106, "CO₂", 12, "#4b5862") + badge(186, 134, 4, "#5f6d78");
      s += arrowL(128, 74, 160, 30, "#2fa3e0", 4) + tx(176, 34, "O₂", 12, "#1f78b0") + badge(164, 54, 2, "#1f78b0");
      s += arrowL(178, 182, 124, 172, "#2f6fd6", 4) + tx(164, 168, "вода", 11, "#1d4fa8") + badge(186, 182, 5, "#1d4fa8");
      return bigFrame(s);
    },
    // газообмен днём (на свету): CO₂ входит через устьица, O₂ и водяной пар выходят
    "gas-day": function () {
      var s = sun(26, 26, 13) + leaf(100, 186, 160, 54, 0, "pinnate", { shape: "ovate", col: C.g, petiole: 0 });
      s += arrowL(6, 120, 50, 120, "#7c8a96", 5) + tx(26, 108, "CO₂", 13, "#4b5862") + tx(26, 140, "входит", 10, "#4b5862");
      s += arrowL(150, 92, 194, 78, "#2fa3e0", 5) + tx(176, 66, "O₂", 13, "#1f78b0");
      s += arrowL(150, 132, 194, 146, "#5bb7f0", 5) + tx(176, 168, "пар", 13, "#1f78b0");
      [[164, 122], [182, 128]].forEach(function (p) { s += '<path d="M' + p[0] + "," + (p[1] - 6) + " q-4,6 0,8 q4,-2 0,-8Z" + '" fill="#8fd0ff"/>'; });
      s += tx(176, 182, "выходят", 10, "#1f78b0");
      return bigFrame(s);
    },
    // дыхание: круглые сутки — O₂ входит, CO₂ выходит
    "breath-24h": function () {
      var s = sun(24, 24, 12) + moon(176, 24, 13) + tx(100, 22, "день и ночь", 12, "#5b3fd9");
      s += leaf(100, 188, 150, 52, 0, "pinnate", { shape: "ovate", col: C.g, petiole: 0 });
      s += arrowL(6, 116, 50, 116, "#2fa3e0", 5) + tx(26, 104, "O₂", 13, "#1f78b0") + tx(26, 136, "входит", 10, "#1f78b0");
      s += arrowL(150, 116, 194, 116, "#7c8a96", 5) + tx(174, 104, "CO₂", 13, "#4b5862") + tx(174, 136, "выходит", 10, "#4b5862");
      return bigFrame(s);
    },
    // транспирация: вода по стеблю вверх от корня, из листьев уходит пар
    "transp": function () {
      var s = '<rect x="6" y="158" width="188" height="36" rx="8" fill="#c99a62"/>' +
        '<path d="M100,160 L100,186 M100,166 L86,182 M100,166 L114,184" stroke="#f4e3c0" stroke-width="3" stroke-linecap="round" fill="none"/>';
      s += stemLine(100, 160, 100, 60, 6, "#3f8a2a") + leaf(100, 118, 64, 22, -60, "pinnate", { shape: "ovate", col: C.g }) + leaf(100, 92, 64, 22, 60, "pinnate", { shape: "ovate", col: C.g }) +
        leaf(100, 64, 44, 16, 0, "pinnate", { shape: "ovate", col: C.g });
      s += arrowL(112, 150, 112, 96, "#2f6fd6", 4) + tx(132, 140, "вода", 11, "#1d4fa8", "start");
      [[40, 70], [156, 48], [150, 84]].forEach(function (p) { s += '<path d="M' + p[0] + "," + p[1] + " q-6,-7 0,-14 q6,-7 0,-14" + '" stroke="#5bb7f0" stroke-width="3" fill="none" stroke-linecap="round"/>'; });
      s += tx(56, 40, "пар", 12, "#1f78b0") + tx(176, 26, "пар", 12, "#1f78b0") + sun(22, 22, 11);   // одно солнце, вверху слева
      return bigFrame(s);
    },
    // кувшинка: лист лежит на воде, устьица на верхней стороне
    "lily": function () {
      var s = '<rect x="4" y="96" width="192" height="96" rx="10" fill="#8fd3ff"/>';
      [[30, 170], [120, 182], [160, 160]].forEach(function (p) { s += '<path d="M' + (p[0] - 14) + "," + p[1] + " q7,-5 14,0 q7,5 14,0" + '" stroke="#e8f7ff" stroke-width="2" fill="none"/>'; });
      s += '<path d="M100,124 L176,112 A78,30 0 1,1 172,104 Z" fill="#4fb44a" stroke="#2c7a20" stroke-width="2.5"/>' +
        '<path d="M100,124 L30,118 M100,124 L60,100 M100,124 L104,96 M100,124 L146,100 M100,124 L144,146 M100,124 L60,148" stroke="#2c7a20" stroke-width="1.5" opacity=".6"/>';
      [[58, 116], [86, 106], [126, 108], [76, 138], [122, 140], [150, 126]].forEach(function (p) {
        s += '<ellipse cx="' + (p[0] - 3) + '" cy="' + p[1] + '" rx="3.2" ry="5" fill="#c8f29a" stroke="#2c7a20"/><ellipse cx="' + (p[0] + 3) + '" cy="' + p[1] + '" rx="3.2" ry="5" fill="#c8f29a" stroke="#2c7a20"/>';
      });
      s += arrowL(86, 98, 86, 52, "#7c8a96", 3) + arrowL(126, 100, 126, 54, "#7c8a96", 3) + arrowL(58, 108, 58, 70, "#7c8a96", 3);
      s += tx(100, 36, "устьица — сверху", 13, "#1f5a16") + tx(100, 182, "снизу — вода", 12, "#1d4fa8");
      return bigFrame(s);
    }
  };
  for (var ek in EXTRA) ICONS[ek] = EXTRA[ek];

  window.LeafSVG = {
    icon: function (k, name) { return ICONS[k] ? ICONS[k](name) : ""; },
    plant: plant, hero: hero, leaf: leaf, outer: outer, cross: cross
  };
})();
