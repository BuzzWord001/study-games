// Фон игры «лист»: сказочная долина с огромным древним деревом. Небо — по времени суток устройства.
// Если положить растровые картинки leaf/img/bg_wide.webp (16:9, ПК) и leaf/img/bg_tall.webp (9:16, телефон) —
// они будут использованы вместо SVG автоматически.
(function () {
  "use strict";
  var R = function (v) { return Math.round(v * 10) / 10; };
  var seed = 7;
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }

  function skyFor(h) {
    if (h >= 6 && h < 11) return { name: "morning", top: "#a9dcff", mid: "#d8efff", hor: "#ffe2b0", sun: "#fff1b8", tint: "#ffe9c0", mount: "#b6c9e6" };
    if (h >= 11 && h < 17) return { name: "day", top: "#6cc6ff", mid: "#b5e4ff", hor: "#eefaff", sun: "#fff7c8", tint: "#ffffff", mount: "#a9c6e6" };
    if (h >= 17 && h < 21) return { name: "evening", top: "#8fa2ff", mid: "#d6a8d8", hor: "#ffb88a", sun: "#ffd08a", tint: "#ffcf9e", mount: "#a79bc9" };
    return { name: "night", top: "#16214a", mid: "#26356c", hor: "#3b4f8f", sun: "#f4f1d0", tint: "#9fb0ff", mount: "#33416e" };
  }

  function crown(cx, cy, rx, ry, n, cols, rmin, rmax) {
    var s = "";
    for (var i = 0; i < n; i++) {
      var a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
      var x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d * 0.9;
      var r = rmin + rnd() * (rmax - rmin);
      s += '<circle cx="' + R(x) + '" cy="' + R(y) + '" r="' + R(r) + '" fill="' + cols[i % cols.length] + '"/>';
    }
    return s;
  }
  function bigTree(x, groundY, h, trunkW, crw, crh, pal, id) {
    var s = "", top = groundY - h;
    // корни и ствол
    s += '<path d="M' + R(x - trunkW * 1.6) + "," + groundY + " C" + R(x - trunkW * 0.7) + "," + R(groundY - 20) + " " + R(x - trunkW * 0.5) + "," + R(groundY - h * 0.25) + " " + R(x - trunkW * 0.42) + "," + R(groundY - h * 0.55) +
      " L" + R(x - trunkW * 0.25) + "," + R(top + crh * 0.3) + " L" + R(x + trunkW * 0.25) + "," + R(top + crh * 0.3) + " L" + R(x + trunkW * 0.42) + "," + R(groundY - h * 0.55) +
      " C" + R(x + trunkW * 0.5) + "," + R(groundY - h * 0.25) + " " + R(x + trunkW * 0.7) + "," + R(groundY - 20) + " " + R(x + trunkW * 1.6) + "," + groundY + 'Z" fill="url(#' + id + 'bark)"/>';
    // ветви
    s += '<path d="M' + x + "," + R(top + crh * 0.6) + " C" + R(x - crw * 0.2) + "," + R(top + crh * 0.4) + " " + R(x - crw * 0.4) + "," + R(top + crh * 0.35) + " " + R(x - crw * 0.55) + "," + R(top + crh * 0.2) +
      " M" + x + "," + R(top + crh * 0.7) + " C" + R(x + crw * 0.2) + "," + R(top + crh * 0.5) + " " + R(x + crw * 0.4) + "," + R(top + crh * 0.42) + " " + R(x + crw * 0.58) + "," + R(top + crh * 0.25) +
      '" stroke="' + pal.bark2 + '" stroke-width="' + R(trunkW * 0.22) + '" fill="none" stroke-linecap="round"/>';
    // крона: тёмный, средний, светлый слои
    var cy = top + crh * 0.15;
    s += '<g class="sway">' + crown(x, cy, crw * 0.62, crh * 0.62, 26, pal.dark, crw * 0.12, crw * 0.22) +
      crown(x, cy - crh * 0.05, crw * 0.55, crh * 0.55, 30, pal.mid, crw * 0.09, crw * 0.17) +
      crown(x - crw * 0.08, cy - crh * 0.14, crw * 0.45, crh * 0.42, 26, pal.light, crw * 0.05, crw * 0.11) + "</g>";
    return s;
  }

  function valley(sky) {
    seed = 7;
    var night = sky.name === "night", W = 1600, H = 1000;
    var s = '<svg class="valley" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<linearGradient id="v-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky.top + '"/><stop offset=".45" stop-color="' + sky.mid + '"/><stop offset=".72" stop-color="' + sky.hor + '"/></linearGradient>' +
      '<radialGradient id="v-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".25" stop-color="' + sky.sun + '" stop-opacity=".95"/><stop offset="1" stop-color="' + sky.sun + '" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="v-meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (night ? "#3f7a4a" : "#b6ec7e") + '"/><stop offset=".5" stop-color="' + (night ? "#2f6a3c" : "#7fd05a") + '"/><stop offset="1" stop-color="' + (night ? "#1f4a2a" : "#4fae3a") + '"/></linearGradient>' +
      '<linearGradient id="v-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (night ? "#6a86c9" : "#d8f4ff") + '"/><stop offset="1" stop-color="' + (night ? "#2f4f9a" : "#43a6e6") + '"/></linearGradient>' +
      '<linearGradient id="gtbark" x1="0" x2="1"><stop offset="0" stop-color="#4a2c14"/><stop offset=".4" stop-color="#9a6436"/><stop offset=".6" stop-color="#7a4a24"/><stop offset="1" stop-color="#3e240f"/></linearGradient>' +
      '<linearGradient id="stbark" x1="0" x2="1"><stop offset="0" stop-color="#3b2a1e"/><stop offset=".5" stop-color="#6e4a2e"/><stop offset="1" stop-color="#3b2a1e"/></linearGradient>' +
      '<radialGradient id="v-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f6ffb0" stop-opacity=".75"/><stop offset="1" stop-color="#f6ffb0" stop-opacity="0"/></radialGradient>' +
      '<filter id="v-blur8" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>' +
      '<filter id="v-blur20" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="20"/></filter>' +
      '<filter id="v-blur3"><feGaussianBlur stdDeviation="2.5"/></filter></defs>';
    s += '<rect width="' + W + '" height="' + H + '" fill="url(#v-sky)"/>';
    if (night) {
      for (var i = 0; i < 90; i++) s += '<circle class="star" cx="' + R(rnd() * W) + '" cy="' + R(rnd() * 480) + '" r="' + R(0.8 + rnd() * 1.8) + '" fill="#fff" style="animation-delay:' + R(rnd() * 4) + 's"/>';
      s += '<circle cx="1020" cy="190" r="140" fill="url(#v-sun)" opacity=".5"/><circle cx="1020" cy="190" r="44" fill="#f8f4d8"/><circle cx="1036" cy="180" r="40" fill="' + sky.top + '"/>';
    } else {
      s += '<circle cx="1000" cy="230" r="330" fill="url(#v-sun)"/><circle cx="1000" cy="230" r="62" fill="#fffbe0"/>';
      // солнечные лучи сквозь листву
      s += '<g class="rays" filter="url(#v-blur8)" opacity=".5">';
      [[-160, 70], [-128, 50], [-104, 80], [-80, 46], [-58, 64], [-34, 40]].forEach(function (r) {
        var a1 = (r[0] - 4) * Math.PI / 180, a2 = (r[0] + 4) * Math.PI / 180, L = 1400;
        s += '<path d="M1000,230 L' + R(1000 + Math.cos(a1) * L) + "," + R(230 - Math.sin(a1) * L) + " L" + R(1000 + Math.cos(a2) * L) + "," + R(230 - Math.sin(a2) * L) + 'Z" fill="#fff6c8" opacity=".' + r[1] + '"/>';
      });
      s += "</g>";
      // облака
      [[260, 150, 1], [620, 90, 0.8], [1350, 120, 1.1]].forEach(function (c) {
        s += '<g class="cloud-v" opacity=".85" transform="translate(' + c[0] + "," + c[1] + ") scale(" + c[2] + ')"><ellipse rx="90" ry="26" fill="#fff"/><circle cx="-30" cy="-18" r="34" fill="#fff"/><circle cx="20" cy="-24" r="40" fill="#fff"/><circle cx="58" cy="-8" r="26" fill="#fff"/></g>';
      });
    }
    // дальние горы и дымка
    s += '<path d="M0,560 L120,470 L230,530 L380,430 L520,520 L640,455 L760,520 L900,440 L1040,520 L1180,450 L1320,515 L1460,460 L1600,520 L1600,700 L0,700Z" fill="' + sky.mount + '" opacity=".75"/>';
    s += '<ellipse cx="800" cy="600" rx="1000" ry="70" fill="' + sky.tint + '" opacity=".6" filter="url(#v-blur20)"/>';
    // дальний лес
    var far = night ? ["#2b4f4a", "#335a52"] : ["#7fb59a", "#8cc2a2", "#9ccdb0"];
    for (var x = -40; x < W + 40; x += 46) s += '<circle cx="' + R(x + rnd() * 20) + '" cy="' + R(625 + rnd() * 20) + '" r="' + R(30 + rnd() * 22) + '" fill="' + far[Math.floor(rnd() * far.length)] + '"/>';
    s += '<rect x="0" y="620" width="' + W + '" height="60" fill="' + sky.tint + '" opacity=".35" filter="url(#v-blur20)"/>';
    // луг
    s += '<path d="M0,690 C300,660 560,680 800,672 C1060,664 1300,650 1600,676 L1600,1000 L0,1000Z" fill="url(#v-meadow)"/>';
    // боковые большие деревья (средний план)
    var palL = { dark: night ? ["#1f4a2e"] : ["#2f7d3a", "#2a7234"], mid: night ? ["#2e6a3e"] : ["#46a447", "#3f9a40"], light: night ? ["#4a8a5a"] : ["#7fd05a", "#9be36a"], bark2: "#5a3a20" };
    s += '<g opacity=".95">' + bigTree(250, 760, 470, 70, 520, 330, palL, "st") + bigTree(1380, 750, 440, 64, 480, 300, palL, "st") + "</g>";
    s += '<ellipse cx="800" cy="720" rx="900" ry="40" fill="' + sky.tint + '" opacity=".4" filter="url(#v-blur20)"/>';
    // река
    s += '<path d="M770,690 C800,700 760,720 740,740 C700,780 820,820 780,870 C740,920 600,950 520,1000 L1080,1000 C960,950 900,910 900,860 C900,810 820,770 830,740 C840,715 812,700 800,690Z" fill="url(#v-river)"/>';
    s += '<path d="M790,710 C780,730 760,750 770,770 M820,830 C800,860 760,890 720,930 M880,900 C900,930 940,960 980,990" stroke="#fff" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round" class="ripple"/>';
    // огромное древнее дерево в центре со светящейся кроной
    var palG = { dark: night ? ["#1d4a2c", "#23563a"] : ["#2b8a3e", "#24793a"], mid: night ? ["#2f6e42", "#3a7e4c"] : ["#4fb64a", "#43a845"], light: night ? ["#6aa86a", "#7fbf7a"] : ["#a6ec6e", "#c4f58a", "#8fde5e"], bark2: "#6e4526" };
    s += '<ellipse cx="800" cy="310" rx="470" ry="290" fill="url(#v-glow)" class="glowpulse"/>';
    s += bigTree(800, 700, 620, 130, 760, 460, palG, "gt");
    s += '<ellipse cx="760" cy="250" rx="300" ry="170" fill="url(#v-glow)" opacity=".55" class="glowpulse"/>';
    // искорки в кроне
    for (i = 0; i < 46; i++) {
      var sx = 800 + (rnd() - 0.5) * 820, sy = 120 + rnd() * 460;
      s += '<circle class="spark" cx="' + R(sx) + '" cy="' + R(sy) + '" r="' + R(2 + rnd() * 3.5) + '" fill="' + (night ? "#d8ff9a" : "#fffbd0") + '" style="animation-delay:' + R(rnd() * 5) + 's;animation-duration:' + R(2.5 + rnd() * 3) + 's"/>';
    }
    // цветы на лугу
    var fc = ["#ff8fc0", "#ffd23f", "#ffffff", "#c79bff", "#ff9a6a"];
    for (i = 0; i < 140; i++) {
      var fy = 700 + Math.pow(rnd(), 0.7) * 300, fx = rnd() * W;
      var riverX = 800 + (fy - 690) * 0.15 * Math.sin(fy / 60) , rw = 30 + (fy - 690) * 0.9;
      if (Math.abs(fx - riverX) < rw) continue;
      var fr = 2 + (fy - 690) / 60;
      s += '<circle cx="' + R(fx) + '" cy="' + R(fy) + '" r="' + R(fr) + '" fill="' + fc[i % fc.length] + '"' + (night ? ' opacity=".6"' : "") + "/>";
    }
    // передний план: трава
    var gp = "";
    for (x = 0; x < W; x += 14) { var gh = 30 + rnd() * 50; gp += "M" + x + ",1000 Q" + R(x + 6) + "," + R(1000 - gh * 0.6) + " " + R(x + 10 + rnd() * 12) + "," + R(1000 - gh) + " "; }
    s += '<path d="' + gp + '" stroke="' + (night ? "#1f4a2a" : "#3f9a30") + '" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>';
    s += '<ellipse cx="800" cy="820" rx="700" ry="50" fill="#fff" opacity=".18" filter="url(#v-blur20)" class="fog"/>';
    if (night) s += '<rect width="' + W + '" height="' + H + '" fill="#0b1435" opacity=".22"/>';
    return s + "</svg>";
  }

  function probe(src, ok) { var im = new Image(); im.onload = function () { ok(src); }; im.src = src; }

  window.LeafScene = function (el) {
    var sky = skyFor(new Date().getHours());
    el.className = "scene leafscene sky-" + sky.name;
    el.innerHTML = valley(sky);
    var meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute("content", sky.top);
    // растровый фон, если файлы есть
    var tall = window.matchMedia("(max-aspect-ratio: 1/1)").matches;
    probe(tall ? "img/bg_tall.webp" : "img/bg_wide.webp", function (src) {
      el.style.backgroundImage = "url(" + src + ")";
      el.classList.add("raster");
    });
  };
})();
