/* Общий движок учебных мини-игр (study-games).
 * Подключается ПОСЛЕ файла с конфигом игры: window.GAME = { ... } (формат — см. games/README.md и games/_template/).
 * Экраны: home (главная с «деревом уровней»), explore (изучи схему), run (шаги), result, cards (билеты), cheat (шпаргалка).
 * Типы шагов: find, mcq, tf, fill, match, sort, eq — реестр Engine.steps, можно добавлять свои.
 */
(function () {
  "use strict";
  var G = window.GAME;
  if (!G) { document.body.innerHTML = "<p style='padding:20px'>Нет конфигурации игры (window.GAME).</p>"; return; }

  var app = document.getElementById("app");
  if (!app) { app = document.createElement("div"); app.id = "app"; app.className = "wrap"; document.body.appendChild(app); }
  var KEY = G.storageKey || ("study_" + G.id + "_progress_v1");
  var LEVELS = G.levels || [];
  var ART = G.art || {};
  var STAGES = ART.stages || {};
  var P = load();
  var RM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Сокращение длинных уровней (можно переопределить в G.trim)
  var TR = G.trim || {};
  var SORT_MAX = TR.sortMax || 8, LIMIT = TR.limit || 20, QUIZ_MIN = TR.quizMin || 6, NO_TRIM = TR.noTrim || {};

  var DEF_THEME = [["#3ccf6e", "#0e9a55", "#fff"], ["#3aa7ff", "#1f5fe0", "#fff"], ["#ff8f45", "#ea4c1f", "#fff"], ["#9b7bff", "#5b3fd9", "#fff"],
    ["#ff6b9a", "#d42f69", "#fff"], ["#25c6a6", "#0b8f88", "#fff"], ["#ffd23f", "#ff9f1a", "#3a2400"], ["#34c9ec", "#127fc4", "#fff"]];
  var THEME = (G.theme && G.theme.levels) || {};
  var PAIRC = ["#ffe08a", "#b9e8ff", "#ffc9de", "#c9f2b0", "#e2d1ff", "#ffd5b0", "#b8f0e4"];
  var PRAISE = G.praise || ["Верно!", "Отлично!", "Супер!", "Точно!", "Так держать!", "Молодец!", "В точку!"];
  var LETTERS = ["А", "Б", "В", "Г", "Д", "Е"];

  // ---------------- утилиты ----------------
  function load() {
    var p; try { p = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!p || typeof p !== "object") p = {};
    if (!p.stars || typeof p.stars !== "object") p.stars = {};
    if (typeof p.xp !== "number") p.xp = 0;
    return p;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function lvlIndex(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return i; return -1; }
  function lvlById(id) { var i = lvlIndex(id); return i >= 0 ? LEVELS[i] : null; }
  function theme(l) { var i = lvlIndex(l.id); return l.theme || THEME[l.id] || DEF_THEME[(i < 0 ? 0 : i) % DEF_THEME.length]; }
  function themeStyle(l) { var t = theme(l); return "--c1:" + t[0] + ";--c2:" + t[1] + ";--tk:" + (t[2] || "#fff"); }
  function isPlay(l) { return !l.cards && !l.cheat; }
  function isDone(l) { if (l.cheat) return true; if (l.cards) return !!P.cardsDone; return (P.stars[l.id] || 0) > 0; }
  function starsHTML(n, cls) { var s = ""; for (var i = 1; i <= 3; i++) s += '<span class="' + (i <= n ? "on" : "off") + '">★</span>'; return '<span class="stars ' + (cls || "") + '">' + s + "</span>"; }
  // иконка уровня: G.art.levelImg = "img/ico_{id}.webp" или function(l) → путь. Нет файла → эмодзи l.ico
  var icoBad = {};
  function icoSrc(l) { var f = ART.levelImg; if (!f || !l || icoBad[l.id]) return null; return typeof f === "function" ? f(l) : String(f).replace("{id}", l.id); }
  function ico(l) {
    var s = icoSrc(l); if (!s) return l.ico || "";
    return '<img class="lvimg" src="' + esc(s) + '" alt="" data-id="' + esc(l.id) + '" data-e="' + esc(l.ico || "") + '" onerror="Engine._icoFail(this)">';
  }
  function icoFail(img) { icoBad[img.dataset.id] = 1; var t = document.createTextNode(img.dataset.e || ""); if (img.parentNode) img.parentNode.replaceChild(t, img); }
  function stage(key) { return STAGES[key] || null; }
  function partsOf(key) { var s = stage(key); return (s && s.parts) || {}; }

  // ---------------- таймеры, слушатели, панель ответа ----------------
  var Engine = {};
  var timers = [], offs = [], cur = null, pushed = false, sheetNext = null;
  function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function listen(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); offs.push(function () { el.removeEventListener(ev, fn, opt); }); }
  function reset() { timers.forEach(clearTimeout); timers = []; offs.forEach(function (f) { f(); }); offs = []; hideSheet(); sheetNext = null; }
  function screen(html, cls) {
    reset();
    app.className = "wrap " + (cls || "");
    document.body.setAttribute("data-screen", cls || "");
    app.style.paddingBottom = "";
    app.innerHTML = html;
    window.scrollTo(0, 0);
    var b = document.getElementById("back"); if (b) b.onclick = toMenu;
  }
  function pill(txt, bad) {
    var el = document.getElementById("pill");
    if (!el) { el = document.createElement("div"); el.id = "pill"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.className = "pill show " + (bad ? "bad" : "good"); el.innerHTML = txt;
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("show"); }, 1900);
  }
  function sheetEl() {
    var el = document.getElementById("sheet");
    if (!el) { el = document.createElement("div"); el.id = "sheet"; el.className = "sheet"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.appendChild(el); }
    return el;
  }
  function hideSheet() { var el = document.getElementById("sheet"); if (el) { el.className = "sheet"; el.innerHTML = ""; } var p = document.getElementById("pill"); if (p) p.classList.remove("show"); }
  function revealAbove(target, el) {
    if (!target) return;
    var r = target.getBoundingClientRect(), limit = window.innerHeight - (el ? el.offsetHeight : 0) - 12;
    if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit + 8, behavior: RM ? "auto" : "smooth" });
    else if (r.top < 60) window.scrollBy({ top: r.top - 70, behavior: RM ? "auto" : "smooth" });
  }

  // ---------------- маршрутизация: системная «Назад» возвращает в меню ----------------
  function toMenu() {
    if (pushed && location.hash) { history.back(); return; }
    try { history.replaceState(null, "", location.href.split("#")[0]); } catch (e) {}
    home();
  }
  var wasWide = window.innerWidth >= 900;
  var fitT = 0;
  window.addEventListener("resize", function () { var w = window.innerWidth >= 900; if (w !== wasWide) { wasWide = w; if (cur === null) home(); return; } clearTimeout(fitT); fitT = setTimeout(function () { if (cur === null && app.querySelector(".homedock")) fitHome(); }, 120); });
  window.addEventListener("hashchange", function () {
    var h = decodeURIComponent(location.hash.replace("#", ""));
    if (!h) { if (cur !== null) home(); }
    else if (h !== cur && lvlById(h)) open(h);
  });
  function goLevel(id) { pushed = true; if (location.hash === "#" + id) open(id); else location.hash = id; }

  // ---------------- фон-сцена ----------------
  function initScene() {
    var sc = document.querySelector(".scene");
    if (!sc) { sc = document.createElement("div"); sc.className = "scene"; sc.setAttribute("aria-hidden", "true"); document.body.insertBefore(sc, document.body.firstChild); }
    if (typeof G.scene === "function") { try { G.scene(sc); return; } catch (e) { if (window.console) console.error(e); } }
    if (!sc.innerHTML.trim()) {
      sc.innerHTML = '<div class="sun"></div><div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div>' +
        '<svg class="hills" viewBox="0 0 1440 260" preserveAspectRatio="none"><path d="M0,120 C220,40 420,60 640,110 C860,160 1080,70 1440,90 L1440,260 L0,260Z" fill="#a8e57a"/>' +
        '<path d="M0,170 C260,110 520,190 780,160 C1040,130 1240,150 1440,130 L1440,260 L0,260Z" fill="#7fd05a"/><path d="M0,215 C300,185 640,230 960,205 C1180,190 1320,205 1440,195 L1440,260 L0,260Z" fill="#5dbb45"/></svg>';
    }
  }

  // ---------------- главная ----------------
  function nextToPlay() {
    for (var i = 0; i < LEVELS.length; i++) if (!isDone(LEVELS[i])) return LEVELS[i];
    for (i = 0; i < LEVELS.length; i++) { var l = LEVELS[i]; if (isPlay(l) && (P.stars[l.id] || 0) < 3) return l; }
    return null;
  }
  function shortTitle(t) { t = String(t || ""); return t.length > 30 ? t.slice(0, 28).replace(/\s+\S*$/, "") + "…" : t; }

  // «Древо уровней»: каждый уровень — лист на ветке. Состояния: почка → ★ бледный лист → ★★ лист цвета уровня → ★★★ лист с цветком.
  // Уровни-справочники (cards/cheat) — таблички у корней.
  function leafState(l, nx) {
    var st = P.stars[l.id] || 0;
    if (nx && nx.id === l.id && !st) return "now";
    if (l.cards) return P.cardsDone ? "s2" : (nx && nx.id === l.id ? "now" : "bud");
    return st >= 3 ? "s3" : st === 2 ? "s2" : st === 1 ? "s1" : "bud";
  }
  function treeHTML(nx) {
    var tree = LEVELS.filter(function (l) { return !l.cheat && !l.cards; });
    var roots = LEVELS.filter(function (l) { return l.cheat || l.cards; });
    var wide = window.innerWidth >= 900;
    var N = tree.length, W = wide ? 900 : 400, cx = W / 2, rowH = wide ? 132 : 112, gap = wide ? 170 : 124;
    // ряды купола снизу вверх (на телефоне не больше 3 в ряду)
    var caps = [], pat = (wide ? G.treeRowsWide : G.treeRows) || (wide ? [4, 4, 3, 1] : [3, 3, 3, 2, 1]), left = N, k = 0;
    while (left > 0) { var c = k < pat.length ? pat[k] : (wide ? 4 : 3); c = Math.min(c, left); caps.push(c); left -= c; k++; }
    var H = caps.length * rowH + 80, nodes = [];
    caps.forEach(function (cap, r) {
      for (var j = 0; j < cap; j++) {
        var off = j - (cap - 1) / 2, x = cx + off * gap, arc = cap > 1 ? 1 - Math.abs(off) / ((cap - 1) / 2 + 1) : 1;
        var y = H - 110 - r * rowH - arc * 14;
        nodes.push([x, y, r, arc]);
      }
    });
    var svg = ""; // ствол рисует fitHome() по фактическим позициям
    var h = '<div class="tree" data-rows="' + caps.length + '" style="aspect-ratio:' + W + "/" + H + '">' + svg;
    nodes.forEach(function (n, k) {
      var l = tree[k], st = P.stars[l.id] || 0, s = leafState(l, nx), side = n[0] < cx - 4 ? "L" : n[0] > cx + 4 ? "R" : "C";
      h += '<button type="button" class="tnode st-' + s + " side-" + side + (l.boss ? " boss" : "") + '" data-id="' + esc(l.id) + '" data-r="' + n[2] + '" data-arc="' + n[3].toFixed(2) + '" style="left:' + (n[0] / W * 100).toFixed(2) + "%;top:" + (n[1] / H * 100).toFixed(2) + "%;" + themeStyle(l) + ";--d:" + (k * 0.37).toFixed(2) + 's" aria-label="' + esc(l.title) + '">' +
        '<span class="tn-leaf"><span class="tn-ico">' + ico(l) + "</span>" + (s === "s3" ? '<span class="tn-flower"></span>' : "") + "</span>" +
        '<span class="tn-name' + (/[^\s\u00ad]{13,}/.test(label(l)) ? " long" : "") + '">' + esc(label(l)) + "</span>" + (st ? '<span class="tn-stars">' + starsHTML(st) + "</span>" : "") + "</button>";
    });
    h += "</div>";
    if (roots.length) {
      h += '<div class="roots">' + roots.map(function (l) {
        return '<button type="button" class="sign" data-id="' + esc(l.id) + '" style="' + themeStyle(l) + '"><span>' + ico(l) + "</span>" + esc((G.labels && G.labels[l.id]) || l.title) + (l.cards && P.cardsDone ? " ✓" : "") + "</button>";
      }).join("") + "</div>";
    }
    return h;
  }
  // подпись листа: короткая, слова не рвём; длинные слова (≥12 букв) получают мягкий перенос (U+00AD) после гласной у середины
  function label(l) {
    var t = (G.labels && G.labels[l.id]) || shortTitle(l.title);
    if (t.indexOf("\u00ad") >= 0) return t;
    return t.replace(/[А-Яа-яЁёA-Za-z]{12,}/g, function (w) {
      if (w.indexOf("\u00ad") >= 0) return w;
      var best = -1, mid = w.length / 2;
      for (var i = 4; i <= w.length - 4; i++) if (/[аеёиоуыэюяaeiou]/i.test(w[i - 1]) && !/[аеёиоуыэюяaeiouьъй]/i.test(w[i])) { if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i; }
      return best > 0 ? w.slice(0, best) + "\u00ad" + w.slice(best) : w;
    });
  }
  function R1(v) { return Math.round(v * 10) / 10; }

  // гид-персонаж (G.guide = { name, svg(), tips:[...] }) — подсказка зависит от ситуации
  var tipN = 0;
  function guideTip(nx, any) {
    var gd = G.guide || {};
    if (!any && gd.first) return gd.first;
    var tips = (gd.tips || []).slice();
    if (nx) tips.unshift("Дальше: «" + nx.title + "». Жми «Продолжить»!");
    return tips.length ? tips[tipN++ % tips.length] : "";
  }
  // картинка гида: G.guide.img (растровая, с прозрачностью); если не загрузилась — G.guide.svg()
  // pose: "happy" | "think" | "sad" → G.guide.poses[pose]; нет файла → G.guide.img → G.guide.svg()
  function guidePic(pose) {
    var gd = G.guide || {}, fb = gd.svg ? gd.svg() : "🙂";
    var src = (pose && gd.poses && gd.poses[pose]) || gd.img;
    if (!src) return fb;
    var alt = gd.img && src !== gd.img ? ' data-fb="' + esc(gd.img) + '"' : "";
    return '<img class="guide-img" src="' + esc(src) + '" alt=""' + alt + ' onerror="Engine._guideFail(this)"><template>' + fb + "</template>";
  }
  function guideFail(img) {
    if (img.dataset.fb) { var f = img.dataset.fb; img.removeAttribute("data-fb"); img.src = f; return; }
    var t = img.nextElementSibling; img.outerHTML = t ? t.innerHTML : "";
  }
  function guideHTML(nx, any) {
    var gd = G.guide; if (!gd) return "";
    return '<div class="guide" id="guide"><button type="button" class="guide-pic" id="guideBtn" aria-label="' + esc(gd.name || "Гид") + '">' + guidePic(any ? null : "happy") + "</button>" +
      '<div class="bubble" id="bubble"><b>' + esc(gd.name || "") + ":</b> <span>" + esc(guideTip(nx, any)) + "</span></div></div>";
  }

  // шторка уровня (тап по листу). Повторный тап по тому же листу — сразу «Играть».
  var peek = null;
  function levelSheet(l) {
    var el = sheetEl(), st = P.stars[l.id] || 0;
    if (peek === l.id && el.classList.contains("show")) { goLevel(l.id); return; }
    peek = l.id;
    el.className = "sheet show lvlsheet";
    el.innerHTML = '<div class="sh-in" style="' + themeStyle(l) + '"><button type="button" class="sh-close" id="shClose" aria-label="Закрыть">✕</button>' +
      '<div class="sh-head"><span class="sh-big">' + ico(l) + "</span><span>" + esc(l.title) + "</span></div>" +
      '<div class="sh-info">' + esc(l.sub || "") + (isPlay(l) ? "<br>" + starsHTML(st, "mid") : "") + "</div>" +
      '<button class="btn primary xl" id="playLvl" type="button">' + (st ? "Играть ещё раз ▶" : "Играть ▶") + "</button></div>";
    document.getElementById("playLvl").onclick = function () { goLevel(l.id); };
    document.getElementById("shClose").onclick = function () { peek = null; hideSheet(); };
  }

  function home() {
    cur = null; pushed = false; peek = null;
    var total = 0, got = 0, any = false, doneCount = 0, playable = 0;
    LEVELS.forEach(function (l) {
      if (!isPlay(l)) return; playable++;
      total += 3; got += Math.min(3, P.stars[l.id] || 0);
      if (P.stars[l.id]) { any = true; doneCount++; }
    });
    any = any || !!P.cardsDone;
    var nx = nextToPlay(), pct = total ? got / total : 0, C = 2 * Math.PI * 30;
    var h = '<div class="homebar glass">' + (G.portal ? '<a class="tolobby" href="' + esc(G.portal) + '">← Все игры</a>' : "<span></span>") +
      '<span class="badge">⭐ ' + got + "/" + total + '</span><span class="badge xpb">⚡ ' + P.xp + " XP</span></div>";
    h += '<header class="hero glass">' +
      '<div class="hero-txt"><div class="kicker">' + esc(G.subject || "") + "</div><h1>" + esc(G.title || "") + "</h1>" +
      (G.subtitle ? '<div class="subt">' + esc(G.subtitle) + "</div>" : "") +
      '<p class="hello">' + (any ? "Пройдено уровней: <b>" + doneCount + " из " + playable + "</b>" : esc(G.hello || "Проходи уровни по порядку — дерево будет расти.")) + "</p></div>" +
      '<div class="ring" title="Общий прогресс"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" class="ring-bg"/>' +
      '<circle cx="36" cy="36" r="30" class="ring-fg" stroke-dasharray="' + (C * pct).toFixed(1) + " " + C.toFixed(1) + '"/></svg><b>' + Math.round(pct * 100) + "%</b></div></header>";
    h += '<section class="treebox">' + treeHTML(nx) + "</section>";
    var hx = G.homeExtras || Engine.homeExtras; if (hx) h += hx(); // точка расширения: режимы (Блиц, Ошибки, СОЧ...)
    h += '<details class="lvlist glass" id="lvlist"><summary>📋 Все уровни списком</summary><div class="levels">';
    LEVELS.forEach(function (l) {
      var st = P.stars[l.id] || 0, done = isDone(l) && !l.cheat;
      var right = isPlay(l) ? starsHTML(st) : (l.cards ? (P.cardsDone ? '<span class="tick">✓</span>' : "") : "");
      h += '<button type="button" class="lvl' + (l.boss ? " boss" : "") + (nx && nx.id === l.id ? " now" : "") + (done ? " done" : "") + '" data-id="' + esc(l.id) + '" style="' + themeStyle(l) + '">' +
        '<span class="ico">' + ico(l) + '</span><span class="ltxt"><b>' + esc(l.title) + "</b><small>" + esc(l.sub || "") + "</small></span>" +
        '<span class="lright">' + right + "</span></button>";
    });
    h += "</div></details>";
    h += '<footer class="glass">Прогресс сохраняется в этом браузере. <button class="linkbtn" id="reset" type="button">Сбросить прогресс</button></footer>';
    h += '<div class="homedock"><div class="dock-in">' + guideHTML(nx, any) +
      (nx ? '<button class="btn primary xl cont" id="cont" type="button" style="' + themeStyle(nx) + '"><span class="cont-ico">' + ico(nx) + '</span><span class="cont-txt"><b>' +
        (any ? "Продолжить ▶" : "Начать ▶") + "</b><small>" + esc(nx.title) + "</small></span></button>"
        : '<div class="allclear glass">🏆 Все уровни пройдены на три звезды! Дерево в полном цвету.</div>') + "</div></div>";
    screen(h, "home");
    if (location.hash) { try { history.replaceState(null, "", location.href.split("#")[0]); } catch (e) {} }
    app.querySelectorAll(".lvl, .sign").forEach(function (b) { b.onclick = function () { goLevel(b.dataset.id); }; });
    app.querySelectorAll(".tnode").forEach(function (b) { b.onclick = function () { levelSheet(lvlById(b.dataset.id)); }; });
    var c = document.getElementById("cont"); if (c) c.onclick = function () { goLevel(nx.id); };
    var gb = document.getElementById("guideBtn");
    if (gb) gb.onclick = function () { var b = document.querySelector("#bubble span"); b.textContent = guideTip(nx, true); gb.innerHTML = guidePic("think"); flash(gb, "popin", 400); fitHome(); };
    document.getElementById("reset").onclick = function () { if (confirm("Сбросить все звёзды и XP?")) { P = { stars: {}, xp: 0 }; save(); home(); } };
    fitHome();
    app.querySelectorAll("img").forEach(function (im) { if (!im.complete) im.addEventListener("load", fitHome, { once: true }); });
  }

  // Подгонка главной под экран: дерево занимает место между шапкой и нижней панелью,
  // ряды сжимаются в разумных пределах; подписи не вылезают за края; снизу запас = высота панели + 16px.
  function fitHome() {
    if (cur !== null) return;
    var tr = app.querySelector(".tree"), dock = app.querySelector(".homedock");
    var dh = dock ? dock.offsetHeight : 0;
    app.style.paddingBottom = (dh + 16) + "px";
    if (!tr) return;
    var nodes = tr.querySelectorAll(".tnode"); if (!nodes.length) return;
    var rows = +tr.dataset.rows || 1, wide = window.innerWidth >= 900;
    var nodeH = 0; nodes.forEach(function (n) { nodeH = Math.max(nodeH, n.offsetHeight); });
    var minRow = wide ? 96 : window.innerHeight < 780 ? 80 : 84, maxRow = wide ? 150 : 118, arcPx = wide ? 16 : 12, topPad = 14;
    var roots = app.querySelector(".roots"), rh = roots && getComputedStyle(roots).position !== "absolute" ? roots.offsetHeight + 8 : 0;
    // таблички в углах: если верхний (центральный) лист не помещается между ними — опускаем дерево под них
    if (roots && !rh) {
      var sg = roots.querySelectorAll(".sign"), gapW = sg.length > 1 ? sg[sg.length - 1].getBoundingClientRect().left - sg[0].getBoundingClientRect().right : 0;
      var tn = nodes[nodes.length - 1].querySelector(".tn-name"), needW = Math.max(tn ? tn.offsetWidth : 0, 64) + 8;
      if (sg.length && gapW < needW) topPad += roots.offsetHeight + 2;
    }
    var top = tr.getBoundingClientRect().top + window.scrollY;
    var avail = window.innerHeight - top - rh - dh - 12;
    var rowPx = rows > 1 ? (avail - topPad - nodeH - arcPx) / (rows - 1) : 0;
    rowPx = Math.max(minRow, Math.min(maxRow, rowPx));
    var H = Math.round(topPad + arcPx + (rows - 1) * rowPx + nodeH + 4);
    tr.style.aspectRatio = "auto"; tr.style.height = H + "px";
    var W = tr.clientWidth, vw = document.documentElement.clientWidth, tl = tr.getBoundingClientRect().left;
    nodes.forEach(function (n) {
      var r = +n.dataset.r, arc = +n.dataset.arc;
      n.style.top = Math.round(H - 4 - nodeH - r * rowPx - arc * arcPx) + "px";
      // не даём подписи вылезти за край экрана
      n.style.marginLeft = "0px";
      var b = n.getBoundingClientRect(), dx = 0;
      if (b.left < 4) dx = 4 - b.left; else if (b.right > vw - 4) dx = vw - 4 - b.right;
      if (dx) n.style.marginLeft = Math.round(dx) + "px";
    });
    // ствол и ветки (если игра не рисует своё дерево на фоне) — по фактическим позициям листьев
    var old = tr.querySelector(".tree-svg"); if (old) old.remove();
    if (G.treeTrunk !== false) {
      var cx = W / 2, pts = [];
      // offset*-координаты не зависят от анимаций появления/покачивания (translate:-50% → центр узла = offsetLeft)
      nodes.forEach(function (n) { var lf = n.querySelector(".tn-leaf"); pts.push([n.offsetLeft, n.offsetTop + lf.offsetTop + lf.offsetHeight / 2]); });
      var topY = pts[pts.length - 1][1];
      var svg = '<svg class="tree-svg" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><defs><linearGradient id="tr-bark" x1="0" x2="1"><stop offset="0" stop-color="#5e3a1c"/><stop offset=".42" stop-color="#a8703f"/><stop offset="1" stop-color="#5e3a1c"/></linearGradient></defs>' +
        '<path d="M' + (cx - 20) + "," + H + " C" + (cx - 11) + "," + (H * 0.6) + " " + (cx - 5) + "," + (topY + 30) + " " + cx + "," + topY + " C" + (cx + 5) + "," + (topY + 30) + " " + (cx + 11) + "," + (H * 0.6) + " " + (cx + 20) + "," + H + 'Z" fill="url(#tr-bark)"/>';
      pts.forEach(function (q) { if (Math.abs(q[0] - cx) > 6) svg += '<path d="M' + cx + "," + (q[1] + 30) + " Q" + R1((cx + q[0]) / 2) + "," + (q[1] + 24) + " " + R1(q[0]) + "," + R1(q[1]) + '" stroke="#7b4a22" stroke-width="5" fill="none" stroke-linecap="round"/>'; });
      tr.insertAdjacentHTML("afterbegin", svg + "</svg>");
    }
  }

  // ---------------- открыть уровень ----------------
  function open(id) {
    var l = lvlById(id); if (!l) return home();
    cur = id;
    if (l.cheat) return cheat(l);
    if (l.cards) return cards(l);
    var steps;
    if (l.boss) {
      var pool = G.bank || [], n = l.count || 20, nm = l.matchCount != null ? l.matchCount : 2;
      steps = shuffle(pool.filter(function (q) { return q.t !== "match"; })).slice(0, n - nm).concat(shuffle(pool.filter(function (q) { return q.t === "match"; })).slice(0, nm));
      steps = shuffle(steps);
    } else {
      steps = trim(l, (typeof l.steps === "function" ? l.steps() : l.steps) || []);
    }
    steps = steps.filter(Boolean).map(prep);
    if (!steps.length) return home();
    if (l.explore && stage(l.explore) && !exploredBefore(l)) explore(l, function () { run(l, steps); });
    else run(l, steps);
  }
  // уровень, использующий ту же схему, что и один из предыдущих уровней, — без экрана «Изучи»
  function exploredBefore(l) {
    if (l.skipExplore != null) return !!l.skipExplore;
    var i = lvlIndex(l.id);
    for (var k = 0; k < i; k++) if (LEVELS[k].explore === l.explore) return true;
    return false;
  }
  function trim(l, steps) {
    if (NO_TRIM[l.id] || l.noTrim) return steps;
    var out = [], k = 0;
    while (k < steps.length) {
      var s = steps[k];
      if (s && s.t === "sort") {
        var key = JSON.stringify(s.bins), run = [];
        while (k < steps.length && steps[k] && steps[k].t === "sort" && JSON.stringify(steps[k].bins) === key) run.push(steps[k++]);
        if (run.length > SORT_MAX) {
          var withWhy = shuffle(run.filter(function (x) { return x.item && x.item.why; })).slice(0, Math.floor(SORT_MAX / 2));
          var rest = shuffle(run.filter(function (x) { return withWhy.indexOf(x) < 0; })).slice(0, SORT_MAX - withWhy.length);
          run = withWhy.concat(rest);
        }
        out = out.concat(shuffle(run));
      } else { out.push(s); k++; }
    }
    var QUIZ = { mcq: 1, tf: 1, fill: 1 };
    if (out.length > LIMIT) {
      var fixed = out.filter(function (s) { return !QUIZ[s.t]; }).length;
      var quota = Math.max(QUIZ_MIN, LIMIT - fixed);
      var idx = []; out.forEach(function (s, i) { if (QUIZ[s.t]) idx.push(i); });
      if (idx.length > quota) {
        var keep = {}; shuffle(idx).slice(0, quota).forEach(function (i) { keep[i] = 1; });
        out = out.filter(function (s, i) { return !QUIZ[s.t] || keep[i]; });
      }
    }
    return out;
  }
  function prep(s) {
    s = JSON.parse(JSON.stringify(s));
    if (s.t === "mcq" && s.opts && !s.keepOrder) {
      var right = s.opts[s.a], o = shuffle(s.opts);
      s.opts = o; s.a = o.indexOf(right);
    }
    return s;
  }

  // ---------------- шапка уровня ----------------
  function topbar(l, i, n) {
    var h = '<div class="topbar" style="' + themeStyle(l) + '"><button class="back" id="back" type="button" aria-label="В меню">← Меню</button>' +
      '<div class="tb-title"><span class="tb-ico">' + ico(l) + '</span><span class="tb-name">' + esc(l.title) + "</span></div>" +
      (n ? '<div class="tb-count"><span id="streak" class="streak"></span>' + (i + 1) + "/" + n + "</div>" : "") + "</div>";
    if (n) h += '<div class="progress" style="' + themeStyle(l) + '"><i id="prog"></i></div>';
    return h;
  }

  // ---------------- схемы (для find / explore / cheat) ----------------
  function stageHTML(key) {
    var s = stage(key); if (!s) return "";
    return '<div class="stagewrap stagewrap-' + esc(key) + (s.zoom ? " can-zoom" : "") + '"><div class="stage stage-' + esc(key) + (s.tall ? " stage-tall" : "") + '">' + s.svg() + "</div>" +
      (s.zoom ? '<button class="zoom" type="button" aria-label="Увеличить рисунок">🔍 Крупнее</button>' : "") + "</div>";
  }
  function bindZoom(root) {
    root.querySelectorAll(".stagewrap").forEach(function (w) {
      var z = w.querySelector(".zoom"), st = w.querySelector(".stage"); if (!z) return;
      z.onclick = function (e) {
        e.stopPropagation();
        var on = w.classList.toggle("zoomed");
        z.textContent = on ? "↔ Обычный размер" : "🔍 Крупнее";
        if (on) st.scrollLeft = (st.scrollWidth - st.clientWidth) / 2;
      };
    });
  }
  function labels(svg, parts, keys) {
    var g = svg.querySelector(".labels"), s = ""; if (!g) return;
    keys.forEach(function (k) { var p = parts[k]; if (p && p.at) s += '<text class="svglabel" x="' + p.at[0] + '" y="' + p.at[1] + '" text-anchor="middle">' + esc(p.name) + "</text>"; });
    g.innerHTML = s;
  }
  function flash(el, cls, ms) { if (!el) return; el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, ms || 900); }
  function partEl(svg, k) { return svg.querySelector('[data-part="' + k + '"]'); }

  // ---------------- экран «Изучи схему» ----------------
  function explore(l, next) {
    var key = l.explore, parts = partsOf(key), keys = Object.keys(parts);
    var h = topbar(l) +
      '<div class="qcard intro"><div class="qkind">👀 Изучи схему</div><div class="prompt sm">Подписи уже на рисунке. Нажми на часть или на название — расскажу, что она делает.</div></div>' +
      stageHTML(key) +
      '<div class="infocard" id="info"><span class="muted">👆 Нажми на любую часть рисунка</span></div>' +
      '<div class="legend">' + keys.map(function (k) { return '<button type="button" class="lchip" data-k="' + esc(k) + '">' + esc(parts[k].name) + "</button>"; }).join("") + "</div>" +
      '<div class="actions sticky"><button class="btn primary xl" id="go" type="button" style="' + themeStyle(l) + '">Начать ▶</button></div>';
    screen(h, "inlvl");
    bindZoom(app);
    var svg = app.querySelector(".stage svg"), info = document.getElementById("info");
    labels(svg, parts, keys);
    function show(k, el) {
      var p = parts[k]; if (!p) return;
      el = el || partEl(svg, k);
      flash(el, "glow", 1400);
      info.innerHTML = "<b>" + esc(p.name) + "</b><span>" + esc(p.fn) + "</span>";
      info.classList.remove("pop"); void info.offsetWidth; info.classList.add("pop");
      app.querySelectorAll(".lchip").forEach(function (c) { c.classList.toggle("sel", c.dataset.k === k); });
    }
    svg.addEventListener("click", function (e) { var el = e.target.closest("[data-part]"); if (el) show(el.getAttribute("data-part"), el); });
    app.querySelectorAll(".lchip").forEach(function (c) {
      c.onclick = function () { show(c.dataset.k); var r = svg.getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top - 70, behavior: RM ? "auto" : "smooth" }); };
    });
    document.getElementById("go").onclick = next;
  }

  // ---------------- прохождение шагов ----------------
  function run(l, steps) {
    var i = 0, firstTry = 0, mistakes = [], streak = 0, lastPct = 0;
    function step() {
      if (i >= steps.length) return finish();
      var st = steps[i];
      screen(topbar(l, i, steps.length) + '<main class="step enter" id="body"></main>', "inlvl");
      var prog = document.getElementById("prog"), pct = Math.round(i / steps.length * 100);
      prog.style.width = lastPct + "%";
      requestAnimationFrame(function () { requestAnimationFrame(function () { prog.style.width = Math.max(pct, 2) + "%"; }); });
      lastPct = pct;
      var sk = document.getElementById("streak"); if (streak >= 3) sk.textContent = "🔥" + streak + " ";
      var answered = false;
      var api = {
        body: document.getElementById("body"), level: l,
        done: function (ok, info, label, explain) {
          if (answered) return; answered = true;
          if (ok === true) { firstTry++; streak++; } else { streak = 0; mistakes.push(label || st.q || (st.item && st.item.name) || ""); }
          feedback(ok === true, info, explain);
        },
        hint: function (bad, txt) { pill(txt, bad); }
      };
      (STEPS[st.t] || STEPS.mcq)(st, api);
    }
    function feedback(ok, info, explain) {
      var el = sheetEl(), fired = false;
      function go() { if (fired) return; fired = true; i++; step(); }
      sheetNext = go;
      if (ok) {
        var ms = explain ? 2200 : 1200;
        el.className = "sheet show good";
        el.innerHTML = '<div class="sh-in"><div class="sh-head"><span class="sh-ico">✔</span>' + pick(PRAISE) + '<span class="sh-skip">дальше ▶</span></div>' +
          (info ? '<div class="sh-info">' + info + "</div>" : "") +
          '<div class="sh-timer"><i style="animation-duration:' + ms + 'ms"></i></div></div>';
        later(go, ms);
        later(function () {
          listen(document, "click", function (e) {
            if (e.target.closest && e.target.closest("#back, .zoom")) return;
            e.preventDefault(); e.stopPropagation(); go();
          }, true);
        }, 60);
        var b = app.querySelector("#body"); if (b) b.classList.add("win");
      } else {
        el.className = "sheet show bad";
        el.innerHTML = '<div class="sh-in"><div class="sh-head"><span class="sh-ico">✘</span>Запомни правильный ответ</div>' +
          (info ? '<div class="sh-info">' + info + "</div>" : "") +
          '<button class="btn primary xl" id="gotit" type="button">Понятно ▶</button></div>';
        var gbtn = document.getElementById("gotit"); gbtn.onclick = go;
        try { gbtn.focus({ preventScroll: true }); } catch (e) {}
        later(function () { revealAbove(app.querySelector(".ok, .hit-target, .slot.filled, #slot"), el); }, 80);
      }
      app.style.paddingBottom = (el.offsetHeight + 20) + "px";
    }
    function finish() {
      var ratio = firstTry / steps.length, n = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : 1;
      var gained = firstTry * 10;
      P.xp += gained; if ((P.stars[l.id] || 0) < n) P.stars[l.id] = n; save();
      result(l, {
        stars: n, emoji: n === 3 ? "🏆" : n === 2 ? "🥈" : "🌱",
        title: n === 3 ? "Отлично! Ты мастер!" : n === 2 ? "Хорошо! Ещё чуть-чуть" : "Есть над чем поработать",
        score: [[firstTry + "/" + steps.length, "с первой попытки"], ["+" + gained, "XP"]],
        mistakes: mistakes, again: function () { open(l.id); }, confetti: n === 3
      });
    }
    step();
  }

  // ---------------- экран результата ----------------
  function nextAfter(l) {
    var i = lvlIndex(l.id);
    for (var k = i + 1; k < LEVELS.length; k++) if (!LEVELS[k].cheat) return LEVELS[k];
    return null;
  }
  function result(l, r) {
    var nx = nextAfter(l);
    var gd = G.guide, gsay = gd ? (r.stars === 3 ? (gd.win || "Ура! Лист распустился и даже зацвёл!") : r.stars === 2 ? (gd.good || "Хорошо! Ещё раз — и будет цветок.") : r.stars === 1 ? (gd.try || "Лист проснулся! Повтори ошибки — и он станет ярче.") : (gd.done || "Молодец!")) : "";
    var h = topbar(l) + '<div class="result card"><div class="trophy">' + r.emoji + "</div>" + (r.stars != null ? starsHTML(r.stars, "big") : "") +
      "<h2>" + esc(r.title) + '</h2><div class="score">' + r.score.map(function (s) { return "<div><b>" + esc(s[0]) + "</b><small>" + esc(s[1]) + "</small></div>"; }).join("") + "</div></div>";
    var pose = r.stars === 3 ? "happy" : r.stars == null ? "happy" : r.stars <= 1 ? "sad" : (r.mistakes && r.mistakes.length ? "think" : "happy");
    if (gd) h += '<div class="guide small"><div class="guide-pic">' + guidePic(pose) + '</div><div class="bubble"><b>' + esc(gd.name || "") + ":</b> " + esc(gsay) + "</div></div>";
    if (r.mistakes && r.mistakes.length) h += '<div class="card mistakes"><h3>📌 Повтори</h3><ul>' + r.mistakes.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
    h += '<div class="actions sticky">' +
      (nx ? '<button class="btn primary xl" id="nextlvl" type="button" style="' + themeStyle(nx) + '"><span>Следующий уровень ▶</span><small>' + ico(nx) + " " + esc(nx.title) + "</small></button>" : "") +
      '<div class="row2"><button class="btn ghost" id="again" type="button">↻ Ещё раз</button><button class="btn ' + (nx ? "ghost" : "primary") + '" id="menu" type="button">☰ Меню</button></div></div>';
    screen(h, "inlvl");
    document.getElementById("again").onclick = r.again;
    document.getElementById("menu").onclick = toMenu;
    var b = document.getElementById("nextlvl");
    if (b) b.onclick = function () { if (pushed) location.replace("#" + nx.id); else open(nx.id); };
    app.querySelectorAll(".stars.big span").forEach(function (x, k) { x.style.animationDelay = (250 + k * 220) + "ms"; });
    if (r.confetti) confetti();
  }

  // ---------------- типы шагов ----------------
  var STEPS = {};
  function qcard(kind, q, extra) { return '<div class="qcard"><div class="qkind">' + kind + '</div><div class="prompt">' + q + "</div>" + (extra || "") + "</div>"; }

  STEPS.find = function (st, api) {
    var parts = partsOf(st.svg), targets = st.target || [];
    api.body.innerHTML = qcard("🔎 Найди на рисунке", esc(st.q)) + stageHTML(st.svg);
    bindZoom(api.body);
    var svg = api.body.querySelector(".stage svg"), wrong = 0, over = false;
    if (!svg) { api.done(true, "", st.q, false); return; }
    svg.addEventListener("click", function (e) {
      if (over) return;
      var el = e.target.closest("[data-part]"); if (!el) return;
      var chain = [], x = el;
      while (x && x !== svg) { if (x.getAttribute && x.getAttribute("data-part")) chain.push(x.getAttribute("data-part")); x = x.parentNode; }
      var hit = targets.some(function (t) { return chain.indexOf(t) >= 0; });
      var k = chain[0], p = parts[k];
      if (hit) {
        over = true;
        var tk = targets[0], tp = parts[tk] || p || { name: "", fn: "" };
        var tel = partEl(svg, tk) || el;
        svg.querySelectorAll(".hint-glow").forEach(function (n) { n.classList.remove("hint-glow"); });
        tel.classList.add("hit-target"); flash(el, "hit-ok", 1200);
        labels(svg, parts, [tk]);
        api.done(!wrong, "<b>" + esc(tp.name) + "</b> — " + esc(tp.fn), tp.name + " — " + tp.fn, true);
      } else {
        wrong++; flash(el, "hit-bad", 500);
        if (wrong >= 2) {
          var t = partEl(svg, targets[0]); if (t) t.classList.add("hint-glow");
          api.hint(true, "Это — <b>" + esc(p ? p.name : "не то") + "</b>. Подсказка: нужная часть мигает ✨");
        } else api.hint(true, "Это — <b>" + esc(p ? p.name : "не то") + "</b>. Попробуй ещё раз!");
      }
    });
  };

  STEPS.mcq = function (st, api) {
    var h = qcard("❓ Выбери ответ", esc(st.q)) + '<div class="opts">';
    (st.opts || []).forEach(function (o, k) { h += '<button type="button" class="opt" data-k="' + k + '"><span class="let">' + (LETTERS[k] || k + 1) + "</span><span>" + esc(o) + "</span></button>"; });
    api.body.innerHTML = h + "</div>";
    var btns = api.body.querySelectorAll(".opt");
    btns.forEach(function (b) {
      b.onclick = function () {
        var k = +b.dataset.k, ok = k === st.a;
        btns.forEach(function (x) { x.disabled = true; });
        if (btns[st.a]) btns[st.a].classList.add("ok"); if (!ok) b.classList.add("no");
        var why = st.why ? esc(st.why) : "";
        api.done(ok, ok ? why : "<b>" + esc(st.opts[st.a]) + "</b>" + (why ? "<br>" + why : ""), st.q + " → " + st.opts[st.a], !!st.why);
      };
    });
  };

  STEPS.tf = function (st, api) {
    api.body.innerHTML = qcard("⚖️ Правда или ложь?", esc(st.q)) +
      '<div class="tf"><button type="button" class="opt tfbtn yes" data-v="1"><span class="big">✔</span>Правда</button><button type="button" class="opt tfbtn no-btn" data-v="0"><span class="big">✘</span>Ложь</button></div>';
    var btns = api.body.querySelectorAll(".opt");
    btns.forEach(function (b) {
      b.onclick = function () {
        var v = b.dataset.v === "1", ok = v === !!st.a;
        btns.forEach(function (x) { x.disabled = true; });
        btns[st.a ? 0 : 1].classList.add("ok"); if (!ok) b.classList.add("no");
        var why = st.why ? esc(st.why) : "";
        api.done(ok, ok ? why : "<b>" + (st.a ? "Это правда." : "Это ложь.") + "</b>" + (why ? " " + why : ""), st.q + " — " + (st.a ? "правда" : "ложь"), !!st.why);
      };
    });
  };

  STEPS.fill = function (st, api) {
    var parts = String(st.q).split("___");
    var bank = shuffle((st.bank || []).filter(function (w) { return w !== st.a; })).slice(0, 5).concat([st.a]);
    bank = shuffle(bank);
    var q = esc(parts[0]) + '<span class="slot inl" id="slot">?</span>' + esc(parts[1] || "");
    var h = qcard("✏️ Вставь пропущенное слово", q) + '<div class="chips">';
    bank.forEach(function (w) { h += '<button type="button" class="chip">' + esc(w) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var tried = false, done = false;
    api.body.querySelectorAll(".chip").forEach(function (c) {
      c.onclick = function () {
        if (done || c.classList.contains("used")) return;
        var slot = document.getElementById("slot"), w = c.textContent;
        slot.textContent = w;
        if (w === st.a) {
          done = true; slot.className = "slot inl filled"; c.classList.add("ok");
          api.done(!tried, tried ? esc(String(st.q).replace("___", st.a)) : (st.why ? esc(st.why) : ""), String(st.q).replace("___", st.a), !!st.why);
        } else {
          tried = true; slot.className = "slot inl no"; c.classList.add("used");
          flash(slot, "shake", 450);
          api.hint(true, "«" + esc(w) + "» не подходит. Подумай ещё!");
        }
      };
    });
  };

  STEPS.match = function (st, api) {
    var pairs = st.pairs || [];
    var left = pairs.map(function (p, k) { return { k: k, t: p[0] }; });
    var right = shuffle(pairs.map(function (p, k) { return { k: k, t: p[1] }; }));
    var h = qcard("🔗 Соедини пары", esc(st.q), '<div class="qsub">Нажми слева, потом справа.</div>') + '<div class="match"><div class="col">';
    left.forEach(function (x) { h += '<button type="button" class="mitem" data-side="L" data-k="' + x.k + '">' + esc(x.t) + "</button>"; });
    h += '</div><div class="col">';
    right.forEach(function (x) { h += '<button type="button" class="mitem" data-side="R" data-k="' + x.k + '">' + esc(x.t) + "</button>"; });
    api.body.innerHTML = h + "</div></div>";
    var sel = null, errors = 0, left_ = pairs.length, n = 0;
    api.body.querySelectorAll(".mitem").forEach(function (b) {
      b.onclick = function () {
        if (b.classList.contains("done")) return;
        if (!sel || sel.dataset.side === b.dataset.side) {
          if (sel) sel.classList.remove("sel");
          if (sel === b) { sel = null; return; }
          sel = b; b.classList.add("sel"); return;
        }
        if (sel.dataset.k === b.dataset.k) {
          var col = PAIRC[n++ % PAIRC.length];
          [sel, b].forEach(function (x) { x.classList.remove("sel"); x.classList.add("done"); x.style.background = col; flash(x, "popin", 400); });
          sel = null; left_--;
          if (!left_) api.done(errors === 0, errors ? "Ошибок: " + errors + ". Посмотри пары ещё раз:<br>" + pairs.map(function (p) { return "• " + esc(p[0] + " — " + p[1]); }).join("<br>") : "Все пары верные!", st.q, false);
          else api.hint(false, "Пара верная 👍");
        } else {
          errors++; var a = sel; a.classList.remove("sel"); sel = null;
          [a, b].forEach(function (x) { flash(x, "no", 450); });
          api.hint(true, "Не пара. Попробуй другую.");
        }
      };
    });
  };

  function itemPic(it) {
    if (typeof ART.item === "function") { var p = ART.item(it); if (p) return p; }
    if (it.emoji) return '<div class="emo">' + it.emoji + "</div>";
    return "";
  }
  STEPS.sort = function (st, api) {
    var it = st.item || {}, bins = st.bins || [];
    var h = '<div class="sortcard"><div class="qkind">🗂️ Куда отнести?</div><div class="pic">' + itemPic(it) + '</div><div class="name">' + esc(it.name) + '</div></div><div class="bins' + (bins.length === 3 ? " three" : "") + '">';
    bins.forEach(function (b, k) { h += '<button type="button" class="bin" data-k="' + k + '">' + esc(b) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var bb = api.body.querySelectorAll(".bin");
    bb.forEach(function (b) {
      b.onclick = function () {
        var ok = +b.dataset.k === it.bin;
        bb.forEach(function (x) { x.disabled = true; });
        if (bb[it.bin]) bb[it.bin].classList.add("ok"); if (!ok) b.classList.add("no");
        var why = it.why ? esc(it.why) : "";
        api.done(ok, ok ? why : "<b>" + esc(it.name) + " — " + esc(bins[it.bin]) + "</b>" + (why ? "<br>" + why : ""), it.name + " — " + bins[it.bin], !!it.why);
      };
    });
  };

  // «Собери уравнение/формулу»: левые и правые части. Данные — из шага или из G.eq.
  STEPS.eq = function (st, api) {
    var E = {}, k; var base = G.eq || {}; for (k in base) E[k] = base[k]; for (k in st) if (k !== "t") E[k] = st[k];
    var L = E.left || [], Rr = E.right || [];
    var chips = shuffle(L.concat(Rr, E.extra || []));
    var side = function (arr, s) { return '<div class="eqside">' + arr.map(function () { return '<div class="slot" data-s="' + s + '">?</div>'; }).join('<span class="plus">+</span>') + "</div>"; };
    var h = qcard("🧪 " + esc(E.title || "Собери уравнение"), esc(E.q || "Что слева → что справа?"), '<div class="qsub">Нажми на карточку, потом на пустое место.</div>') +
      '<div class="eq">' + side(L, "L") + '<div class="arrow"><small>' + esc(E.above || "") + "</small><span>⟶</span><small>" + esc(E.below || "") + "</small></div>" + side(Rr, "R") + '</div><div class="chips">';
    chips.forEach(function (c) { h += '<button type="button" class="chip">' + esc(c) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var sel = null, errors = 0, done = false, total = L.length + Rr.length;
    var slots = api.body.querySelectorAll(".slot"), cs = api.body.querySelectorAll(".chip");
    function clearWant() { slots.forEach(function (x) { x.classList.remove("want"); }); }
    function place(s) {
      var w = sel.textContent, need = s.dataset.s === "L" ? L : Rr;
      if (need.indexOf(w) >= 0) {
        s.textContent = w; s.classList.add("filled"); flash(s, "popin", 400); sel.classList.remove("sel"); sel.classList.add("used"); sel = null; clearWant();
        if (api.body.querySelectorAll(".slot.filled").length === total) {
          done = true;
          api.done(errors === 0, E.info || (L.join(" + ") + " → " + Rr.join(" + ")), E.label || E.title || "Уравнение", true);
        }
      } else {
        errors++; flash(s, "no", 500);
        var other = (s.dataset.s === "L" ? Rr : L).indexOf(w) >= 0;
        api.hint(true, other ? "«" + esc(w) + "» — не с той стороны стрелки!" : "«" + esc(w) + "» сюда не входит.");
        if (!other) { sel.classList.remove("sel"); sel.classList.add("used"); sel = null; clearWant(); }
      }
    }
    cs.forEach(function (c) {
      c.onclick = function () {
        if (done || c.classList.contains("used")) return;
        if (sel) sel.classList.remove("sel");
        if (sel === c) { sel = null; clearWant(); return; }
        sel = c; c.classList.add("sel");
        slots.forEach(function (x) { x.classList.toggle("want", !x.classList.contains("filled")); });
      };
    });
    slots.forEach(function (s) { s.onclick = function () { if (done || !sel || s.classList.contains("filled")) return; place(s); }; });
  };

  // ---------------- устные билеты (карточки) ----------------
  function cards(l) {
    var all = l.deck || G.cards || [];
    var deck = shuffle(all.map(function (c, k) { return k; })), pos = 0, known = 0, again = [], retry = false;
    function show() {
      if (pos >= deck.length) {
        if (again.length) { deck = shuffle(again); again = []; pos = 0; retry = true; pill("Повторяем те, что не знал", false); }
        else {
          var first = !P.cardsDone;
          if (first) { P.cardsDone = 1; P.xp += 50; save(); }
          result(l, { emoji: "🎓", title: "Все билеты пройдены!", score: [[known + "/" + all.length, "знал сразу"]].concat(first ? [["+50", "XP"]] : []),
            again: function () { cards(l); }, confetti: known === all.length });
          return;
        }
      }
      var c = all[deck[pos]], left = deck.length - pos + again.length, done = all.length - left;
      screen(topbar(l) +
        '<div class="progress" style="' + themeStyle(l) + '"><i style="width:' + Math.round(done / Math.max(1, all.length) * 100) + '%"></i></div>' +
        '<div class="qsub center">Ответь ВСЛУХ, потом переверни карточку. Осталось: <b>' + left + "</b>" + (retry ? " (повтор)" : "") + "</div>" +
        '<div class="flip" id="fc" role="button" tabindex="0" aria-label="Перевернуть карточку" style="' + themeStyle(l) + '"><div class="flip-in">' +
        '<div class="face ffront"><div class="fq">' + esc(c[0]) + '</div><div class="tap">👆 Нажми, чтобы увидеть ответ</div></div>' +
        '<div class="face fback"><div class="fq sm">' + esc(c[0]) + '</div><div class="fa">' + esc(c[1]) + "</div></div></div></div>" +
        '<div class="actions sticky judge" id="r2" hidden><button class="btn bad xl" id="no" type="button">😕 Не знал</button><button class="btn good xl" id="yes" type="button">😎 Знал</button></div>', "inlvl");
      var fc = document.getElementById("fc"), r2 = document.getElementById("r2");
      function flip() {
        if (fc.classList.contains("open")) return;
        fc.classList.add("open"); r2.hidden = false;
        later(function () { revealAbove(r2, null); }, 450);
      }
      fc.onclick = flip; fc.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } };
      document.getElementById("yes").onclick = function () { if (!retry) known++; pos++; show(); };
      document.getElementById("no").onclick = function () { again.push(deck[pos]); pos++; show(); };
    }
    show();
  }

  // ---------------- шпаргалка ----------------
  function cheat(l) {
    var h = topbar(l) + '<div class="cheat">';
    (l.sheet || G.cheat || []).forEach(function (b, k) {
      h += '<section class="card csec" style="--d:' + (k * 50) + 'ms"><h3>' + esc(b.h) + "</h3>";
      if (b.eq) h += '<div class="eqbig">' + esc(b.eq) + "</div>";
      h += "<dl>" + (b.dl || []).map(function (d) { return "<dt>" + esc(d[0]) + "</dt><dd>" + esc(d[1]) + "</dd>"; }).join("") + "</dl></section>";
    });
    var keys = ART.cheatStages || Object.keys(STAGES);
    keys.forEach(function (key) { var s = stage(key); if (s) h += '<section class="card csec"><h3>' + esc(s.title || "Схема") + "</h3>" + stageHTML(key) + "</section>"; });
    h += "</div>";
    screen(h, "inlvl");
    bindZoom(app);
    app.querySelectorAll(".stagewrap").forEach(function (w, k) {
      var key = keys[k], parts = partsOf(key), svg = w.querySelector("svg"); if (svg) labels(svg, parts, Object.keys(parts));
    });
  }

  function confetti() {
    if (RM) return;
    var cols = ["#ffd23f", "#3ccf6e", "#3aa7ff", "#ff6b9a", "#9b7bff", "#ff8f45"], em = G.confetti || ["🍃", "🌿", "⭐", "☀️"];
    for (var i = 0; i < 46; i++) {
      var d = document.createElement("div"), emoji = i % 3 === 0;
      if (emoji) d.textContent = em[i % em.length];
      d.className = "confetti";
      d.style.cssText = "left:" + Math.random() * 100 + "vw;" + (emoji ? "font-size:" + (18 + Math.random() * 16) + "px;" :
        "width:" + (7 + Math.random() * 6) + "px;height:" + (10 + Math.random() * 8) + "px;background:" + cols[i % cols.length] + ";border-radius:3px;") +
        "transition:transform " + (1.8 + Math.random() * 0.9) + "s cubic-bezier(.2,.6,.4,1),opacity 2.6s";
      document.body.appendChild(d);
      (function (d) {
        setTimeout(function () { d.style.transform = "translate(" + (Math.random() * 120 - 60) + "px," + (window.innerHeight + 80) + "px) rotate(" + (Math.random() * 900 - 450) + "deg)"; d.style.opacity = "0.3"; }, 30);
        setTimeout(function () { d.remove(); }, 2900);
      })(d);
    }
  }

  // клавиатура (для компьютера): Enter/пробел — дальше, 1–6 — варианты
  document.addEventListener("keydown", function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (sheetNext && (e.key === "Enter" || e.key === " ")) {
      if (e.target && e.target.id === "back") return;
      e.preventDefault(); var f = sheetNext; sheetNext = null; f(); return;
    }
    var d = parseInt(e.key, 10);
    if (d >= 1 && d <= 6 && !sheetNext) { var b = app.querySelectorAll(".opt:not(:disabled), .bin:not(:disabled)")[d - 1]; if (b) b.click(); }
  });

  // Публичный API — для расширения новыми режимами/типами шагов
  Engine = window.Engine = { _icoFail: icoFail, _guideFail: guideFail, guidePic: guidePic, ico: ico,
    steps: STEPS, screen: screen, topbar: topbar, result: result, home: home, open: open, toMenu: toMenu,
    progress: function () { return P; }, save: save, pill: pill, esc: esc, shuffle: shuffle, confetti: confetti
  };

  if (G.title) document.title = G.title + (G.subject ? " — " + G.subject : "");
  initScene();
  var start = decodeURIComponent(location.hash.replace("#", ""));
  if (start && lvlById(start)) open(start); else home();
})();
