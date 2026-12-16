// Рисунки игры: всё SVG рисуется кодом, без картинок из учебника.
(function () {
  "use strict";
  var R = function (v) { return Math.round(v * 10) / 10; };

  // путь листовой пластинки: основание в (0,0), верхушка в (0,-len)
  function bladeD(len, w) {
    return "M0,0 C" + R(w) + "," + R(-len * 0.22) + " " + R(w * 0.95) + "," + R(-len * 0.72) + " 0," + R(-len) +
      " C" + R(-w * 0.95) + "," + R(-len * 0.72) + " " + R(-w) + "," + R(-len * 0.22) + " 0,0Z";
  }
  function g(x, y, ang, inner, attrs) {
    return '<g transform="translate(' + R(x) + "," + R(y) + ") rotate(" + R(ang) + ')"' + (attrs || "") + ">" + inner + "</g>";
  }
  var FILL = "#8fd16a", STROKE = "#3e7d2c", VEIN = "#2f6b22";

  // лист с жилкованием (pinnate | palmate | parallel | arcuate)
  function leaf(x, y, len, w, ang, ven, opts) {
    opts = opts || {};
    var s = "";
    if (ven === "palmate") {
      // лопастной лист (клён): 5 лопастей из одной точки, общий контур
      var lobes = [[-95, 0.55], [-48, 0.78], [0, 0.95], [48, 0.78], [95, 0.55]], c = -len * 0.1;
      var outline = "", fillp = "", vv = "";
      lobes.forEach(function (lb) {
        var L = len * lb[1], d = bladeD(L, L * 0.36);
        outline += '<path transform="translate(0,' + R(c) + ') rotate(' + lb[0] + ')" d="' + d + '" fill="' + STROKE + '" stroke="' + STROKE + '" stroke-width="5" stroke-linejoin="round"/>';
        fillp += '<path transform="translate(0,' + R(c) + ') rotate(' + lb[0] + ')" d="' + d + '" fill="' + FILL + '"/>';
        vv += '<line transform="translate(0,' + R(c) + ') rotate(' + lb[0] + ')" x1="0" y1="0" x2="0" y2="' + R(-L * 0.9) + '" stroke="' + VEIN + '" stroke-width="2"/>';
      });
      s += outline + fillp + vv + '<line x1="0" y1="0" x2="0" y2="' + R(c) + '" stroke="' + STROKE + '" stroke-width="3"/>';
      return g(x, y, ang, s);
    }
    if (ven === "parallel") w = w * 0.6;
    if (ven === "arcuate") w = w * 1.15;
    s += '<path d="' + bladeD(len, w) + '" fill="' + FILL + '" stroke="' + STROKE + '" stroke-width="2"/>';
    if (ven === "pinnate") {
      s += '<line x1="0" y1="0" x2="0" y2="' + R(-len * 0.97) + '" stroke="' + VEIN + '" stroke-width="2.4"/>';
      for (var j = 1; j <= 5; j++) {
        var yy = -len * (0.12 + j * 0.13), ww = w * (0.85 - Math.abs(j - 2.5) * 0.12);
        s += '<path d="M0,' + R(yy) + " Q" + R(ww * 0.5) + "," + R(yy - len * 0.04) + " " + R(ww * 0.85) + "," + R(yy - len * 0.12) +
          " M0," + R(yy) + " Q" + R(-ww * 0.5) + "," + R(yy - len * 0.04) + " " + R(-ww * 0.85) + "," + R(yy - len * 0.12) +
          '" fill="none" stroke="' + VEIN + '" stroke-width="1.4"/>';
        // сеточка
        s += '<path d="M' + R(ww * 0.35) + "," + R(yy - len * 0.03) + " L" + R(ww * 0.42) + "," + R(yy - len * 0.11) +
          " M" + R(-ww * 0.35) + "," + R(yy - len * 0.03) + " L" + R(-ww * 0.42) + "," + R(yy - len * 0.11) +
          '" stroke="' + VEIN + '" stroke-width="0.8" opacity=".7"/>';
      }
    } else if (ven === "parallel" || ven === "arcuate") {
      var lines = ven === "parallel" ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.75, -0.4, 0, 0.4, 0.75];
      var bend = ven === "parallel" ? 1.0 : 2.0;
      lines.forEach(function (f) {
        s += '<path d="M' + R(f * w * 0.25) + ",0 Q" + R(f * w * bend * 0.9) + "," + R(-len * 0.5) + " 0," + R(-len * 0.97) +
          '" fill="none" stroke="' + VEIN + '" stroke-width="1.5"/>';
      });
    }
    if (opts.petiole) s = '<line x1="0" y1="' + R(opts.petiole) + '" x2="0" y2="0" stroke="' + STROKE + '" stroke-width="3"/>' + s;
    return g(x, y, ang, s);
  }

  function frame(inner, vb) {
    return '<svg viewBox="' + (vb || "0 0 200 200") + '" xmlns="http://www.w3.org/2000/svg">' + inner + "</svg>";
  }
  var STEM = "#5b8f3a";

  var ICONS = {
    "simple-pinnate": function () { return frame(leaf(100, 175, 150, 52, 0, "pinnate", { petiole: 20 })); },
    "simple-palmate": function () { return frame(leaf(100, 188, 150, 0, 0, "palmate")); },
    "simple-parallel": function () { return frame(leaf(100, 192, 182, 40, 0, "parallel")); },
    "simple-arcuate": function () { return frame(leaf(100, 180, 150, 52, 0, "arcuate", { petiole: 16 })); },
    "cmp-pinnate": function () {
      var s = '<line x1="100" y1="195" x2="100" y2="40" stroke="' + STROKE + '" stroke-width="3"/>';
      [165, 130, 95, 62].forEach(function (y) { s += leaf(100, y, 46, 14, 62, "pinnate") + leaf(100, y, 46, 14, -62, "pinnate"); });
      s += leaf(100, 42, 40, 13, 0, "pinnate");
      return frame(s);
    },
    "cmp-paripinnate": function () {
      var s = '<line x1="100" y1="195" x2="100" y2="40" stroke="' + STROKE + '" stroke-width="3"/>';
      [160, 122, 84, 48].forEach(function (y) { s += leaf(100, y, 44, 16, 62, "pinnate") + leaf(100, y, 44, 16, -62, "pinnate"); });
      return frame(s);
    },
    "cmp-palmate": function () {
      var s = '<line x1="100" y1="195" x2="100" y2="112" stroke="' + STROKE + '" stroke-width="3"/>';
      [-72, -36, 0, 36, 72].forEach(function (a) { s += leaf(100, 112, a === 0 ? 92 : 78, 22, a, "pinnate"); });
      return frame(s);
    },
    "cmp-ternate": function () {
      var s = '<line x1="100" y1="195" x2="100" y2="110" stroke="' + STROKE + '" stroke-width="3"/>';
      [-50, 0, 50].forEach(function (a) { s += leaf(100, 110, 74, 32, a, "pinnate"); });
      return frame(s);
    },
    "arr-alt": function () {
      var s = '<line x1="100" y1="198" x2="100" y2="4" stroke="' + STEM + '" stroke-width="5"/>';
      [[168, 55], [128, -55], [88, 55], [48, -55]].forEach(function (p) { s += leaf(100, p[0], 52, 16, p[1], "pinnate", { petiole: 6 }); });
      return frame(s);
    },
    "arr-opp": function () {
      var s = '<line x1="100" y1="198" x2="100" y2="4" stroke="' + STEM + '" stroke-width="5"/>';
      [160, 106, 52].forEach(function (y) { s += leaf(100, y, 52, 16, 60, "pinnate") + leaf(100, y, 52, 16, -60, "pinnate"); });
      return frame(s);
    },
    "arr-whorl": function () {
      var s = '<line x1="100" y1="198" x2="100" y2="4" stroke="' + STEM + '" stroke-width="5"/>';
      [150, 70].forEach(function (y) {
        [-100, -50, 50, 100].forEach(function (a) { s += leaf(100, y, 50, 13, a, "pinnate"); });
        s += '<ellipse cx="100" cy="' + y + '" rx="9" ry="4" fill="' + STEM + '"/>';
      });
      return frame(s);
    }
  };

  // ---------- внешнее строение листа ----------
  function outer() {
    var s = '<rect width="420" height="520" fill="#fbfdf8"/>';
    // стебель
    s += '<g data-part="stem"><rect x="58" y="0" width="22" height="520" rx="8" fill="#7fb35a" stroke="#4d7f31" stroke-width="2"/>' +
      '<ellipse cx="69" cy="420" rx="14" ry="6" fill="#6aa349"/></g>';
    // прилистники
    s += '<g data-part="stipules">' + leaf(86, 424, 46, 13, 128, "pinnate") + leaf(86, 424, 40, 12, 165, "pinnate") +
      '<circle cx="118" cy="455" r="26" fill="transparent"/></g>';
    // пазушная почка
    s += '<g data-part="bud"><path d="M80,404 C86,388 96,380 104,378 C104,390 96,402 80,408Z" fill="#c98b3c" stroke="#7a4e17" stroke-width="2"/>' +
      '<circle cx="93" cy="393" r="16" fill="transparent"/></g>';
    // черешок
    s += '<g data-part="petiole"><path d="M84,418 C120,400 160,370 196,330" fill="none" stroke="transparent" stroke-width="26"/>' +
      '<path d="M84,418 C120,400 160,370 196,330" fill="none" stroke="#5f9a3e" stroke-width="9" stroke-linecap="round"/></g>';
    // основание листа
    s += '<g data-part="base"><ellipse cx="86" cy="418" rx="12" ry="9" fill="#4f8a32" stroke="#2f5d1c" stroke-width="2"/>' +
      '<circle cx="86" cy="418" r="15" fill="transparent"/></g>';
    // пластинка с жилками
    var len = 300, w = 100;
    var blade = '<path d="' + bladeD(len, w) + '" fill="' + FILL + '" stroke="' + STROKE + '" stroke-width="3"/>';
    var side = "";
    for (var j = 1; j <= 6; j++) {
      var yy = -len * (0.06 + j * 0.12), ww = w * (0.9 - Math.abs(j - 2.8) * 0.12);
      var d = "M0," + R(yy) + " Q" + R(ww * 0.5) + "," + R(yy - 12) + " " + R(ww * 0.85) + "," + R(yy - 40) +
        " M0," + R(yy) + " Q" + R(-ww * 0.5) + "," + R(yy - 12) + " " + R(-ww * 0.85) + "," + R(yy - 40);
      side += '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="14"/><path d="' + d + '" fill="none" stroke="' + VEIN + '" stroke-width="3"/>';
    }
    var mid = '<line x1="0" y1="0" x2="0" y2="' + (-len + 8) + '" stroke="transparent" stroke-width="18"/>' +
      '<line x1="0" y1="0" x2="0" y2="' + (-len + 8) + '" stroke="' + VEIN + '" stroke-width="6" stroke-linecap="round"/>';
    var edge = '<path d="' + bladeD(len, w) + '" fill="none" stroke="transparent" stroke-width="16"/>' +
      '<path d="' + bladeD(len, w) + '" fill="none" stroke="#2f6b22" stroke-width="3" stroke-dasharray="2 5" opacity=".0"/>';
    var tip = '<circle cx="0" cy="' + (-len) + '" r="18" fill="transparent"/><circle cx="0" cy="' + (-len) + '" r="5" fill="#2f6b22"/>';
    s += '<defs><clipPath id="bladeclip"><path d="' + bladeD(len, w) + '"/></clipPath></defs>';
    side = '<g clip-path="url(#bladeclip)">' + side + "</g>";
    s += g(196, 330, 32, '<g data-part="blade">' + blade + '<g data-part="edge">' + edge + "</g>" + '<g data-part="veins">' + side + "</g>" +
      '<g data-part="midrib">' + mid + "</g>" + '<g data-part="tip">' + tip + "</g></g>");
    return '<svg viewBox="0 0 420 520" xmlns="http://www.w3.org/2000/svg">' + s + '<g class="labels"></g></svg>';
  }

  // ---------- поперечный срез листа ----------
  function cross() {
    var s = '<rect width="640" height="372" fill="#fbfdf8"/>';
    s += '<text x="22" y="11" font-size="11" fill="#7a8a70">верхняя сторона листа (свет)</text>';
    s += '<text x="22" y="366" font-size="11" fill="#7a8a70">нижняя сторона листа</text>';
    s += '<rect data-part="air" x="20" y="166" width="600" height="138" fill="#fff1cc"/>';
    s += '<g data-part="cuticle"><rect x="20" y="2" width="600" height="22" fill="transparent"/><rect x="20" y="14" width="600" height="10" rx="4" fill="#f0d86a" stroke="#c9ad37"/></g>';
    var i, x, k;
    var up = '<g data-part="epi_up">';
    for (i = 0; i < 12; i++) up += '<rect x="' + (20 + i * 50) + '" y="24" width="50" height="34" fill="#e8f3ff" stroke="#8fb3cf" stroke-width="1.5"/>';
    s += up + "</g>";
    var pal = '<g data-part="palisade">';
    for (i = 0; i < 20; i++) {
      x = 21 + i * 30;
      pal += '<rect x="' + x + '" y="60" width="28" height="104" rx="11" fill="#a3dc7c" stroke="#4f9a3a" stroke-width="1.5"/>';
      for (k = 0; k < 6; k++) pal += '<ellipse cx="' + (x + 8 + (k % 2) * 12) + '" cy="' + (73 + k * 16) + '" rx="4.6" ry="3.2" fill="#2e7d32"/>';
    }
    s += pal + "</g>";
    var sp = '<g data-part="spongy">', row = 0, y;
    for (y = 186; y <= 290; y += 34, row++) {
      for (x = 40 + (row % 2) * 24; x < 610; x += 50) {
        var dx = x - 320, dy = y - 234;
        if (dx * dx + dy * dy < 66 * 66) continue;
        if (y > 280 && x > 410 && x < 530) continue;
        var rx = 17 + ((x * 7 + y) % 5), ry = 12 + ((x + y * 3) % 4);
        sp += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="#c7e8a4" stroke="#6aa84f" stroke-width="1.5"/>' +
          '<ellipse cx="' + (x - 6) + '" cy="' + (y - 2) + '" rx="4" ry="2.8" fill="#3d8b37"/><ellipse cx="' + (x + 7) + '" cy="' + (y + 3) + '" rx="4" ry="2.8" fill="#3d8b37"/>';
      }
    }
    s += sp + "</g>";
    // жилка
    var v = '<g data-part="vein"><circle cx="320" cy="234" r="54" fill="#efe0bd" stroke="#a9874f" stroke-width="2.5"/>' +
      '<g data-part="fibers"><circle cx="320" cy="234" r="50" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/><circle cx="320" cy="234" r="49" fill="none" stroke="#d9bd84" stroke-width="9"/>' +
      '<circle cx="320" cy="234" r="49" fill="none" stroke="#a9874f" stroke-width="1" stroke-dasharray="3 4"/></g>';
    v += '<g data-part="xylem"><rect x="276" y="194" width="88" height="40" rx="12" fill="#dbe8f6"/>';
    [[294, 210, 9], [318, 206, 10], [342, 210, 9], [304, 226, 6.5], [330, 226, 6.5]].forEach(function (c) {
      v += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#fff" stroke="#3b6ea5" stroke-width="4"/>';
    });
    v += '</g><g data-part="phloem"><rect x="282" y="238" width="76" height="36" rx="12" fill="#f8d8b2"/>';
    [[295, 249], [309, 247], [323, 249], [337, 247], [349, 251], [302, 263], [316, 263], [330, 263], [344, 263]].forEach(function (c) {
      v += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="5.5" fill="#f1bd85" stroke="#b5732f" stroke-width="1.5"/>';
    });
    s += v + "</g></g>";
    var lo = '<g data-part="epi_low">';
    for (i = 0; i < 12; i++) { if (i === 8 || i === 9) continue; lo += '<rect x="' + (20 + i * 50) + '" y="304" width="50" height="30" fill="#e8f3ff" stroke="#8fb3cf" stroke-width="1.5"/>'; }
    lo += '<rect x="420" y="304" width="5" height="30" fill="#e8f3ff"/><rect x="515" y="304" width="5" height="30" fill="#e8f3ff"/>';
    s += lo + "</g>";
    var st = '<g data-part="stoma"><rect x="466" y="300" width="8" height="40" fill="#5a4a2a"/>';
    st += '<g data-part="guard"><ellipse cx="446" cy="319" rx="21" ry="14" fill="#a9dc84" stroke="#3f8a2e" stroke-width="2.5"/>' +
      '<ellipse cx="494" cy="319" rx="21" ry="14" fill="#a9dc84" stroke="#3f8a2e" stroke-width="2.5"/>' +
      '<ellipse cx="440" cy="316" rx="3.6" ry="2.6" fill="#2e7d32"/><ellipse cx="451" cy="322" rx="3.6" ry="2.6" fill="#2e7d32"/>' +
      '<ellipse cx="489" cy="316" rx="3.6" ry="2.6" fill="#2e7d32"/><ellipse cx="500" cy="322" rx="3.6" ry="2.6" fill="#2e7d32"/></g>';
    s += st + "</g>";
    s += '<g data-part="cuticle"><rect x="20" y="334" width="600" height="20" fill="transparent"/><rect x="20" y="334" width="600" height="8" rx="4" fill="#f0d86a" stroke="#c9ad37"/></g>';
    return '<svg viewBox="0 0 640 372" xmlns="http://www.w3.org/2000/svg">' + s + '<g class="labels"></g></svg>';
  }

  window.LeafSVG = { icon: function (k) { return ICONS[k] ? ICONS[k]() : ""; }, outer: outer, cross: cross };
})();
