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
    else if (h === "lessons") { if (cur !== "~lessons" && hasLessons()) lessonsList(); }   // ссылка «#lessons» — оглавление уроков (с портала)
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
    return shy(t);
  }
  // мягкий перенос (U+00AD) в длинных словах (≥12 букв) — после гласной у середины слова;
  // нужен там, где браузер не умеет русские переносы (Chrome на Windows рвал «Тройчатосложны / й»)
  function shy(t) {
    t = String(t == null ? "" : t);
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
      (lessonOf(l.id) ? '<div class="row2 sh-two"><button class="btn ghost xl" id="lsnLvl" type="button"><span>🎧 Урок' + (lstate(l.id).done ? " ✓" : "") + "</span><small>" + (lstate(l.id).done ? "переслушать" : "объяснение") + "</small></button>" +
        '<button class="btn primary xl" id="playLvl" type="button"><span>▶ Проверка</span><small>' + (st ? "ещё раз" : "игра") + "</small></button></div>"
        : '<button class="btn primary xl" id="playLvl" type="button">' + (st ? "Играть ещё раз ▶" : "Играть ▶") + "</button>") +
      (lessonOf(l.id) && l.explore && stage(l.explore) ? '<button class="linkbtn sh-explore" id="exLvl" type="button">🔍 Изучить схему самому</button>' : "") + "</div>";
    document.getElementById("playLvl").onclick = function () { want = "check"; goLevel(l.id); };
    var lb = document.getElementById("lsnLvl"); if (lb) lb.onclick = function () { want = "lesson"; goLevel(l.id); };
    var eb = document.getElementById("exLvl"); if (eb) eb.onclick = function () { want = "explore"; goLevel(l.id); };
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
    var h = '<div class="homebar glass">' + (G.portal ? '<a class="tolobby" href="' + esc(G.portal) + '">' + esc(G.portalLabel || "← Все игры") + "</a>" : "<span></span>") +
      (hasLessons() ? '<button type="button" class="badge lsbadge" id="lsAll">🎧 Уроки</button>' : "") +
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
    if (hasLessons()) h += '<button type="button" class="lvl lslink" id="lsAll2" style="' + themeStyle({ id: "~", theme: ["#ff8fb8", "#c2408a", "#fff"] }) + '"><span class="ico">🎧</span><span class="ltxt"><b>Уроки</b><small>Все объяснения ' + esc(narr().name ? narr().name.replace(/а$/, "ы") : "") + " по темам — послушать или повторить</small></span></button>";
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
    ["lsAll", "lsAll2"].forEach(function (id) { var b = document.getElementById(id); if (b) b.onclick = lessonsList; });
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
  // want: "lesson" | "check" | "explore" — с чего открыть уровень (ставится перед goLevel; по умолчанию — урок при первом входе)
  var want = null;
  function open(id) {
    var l = lvlById(id); if (!l) return home();
    cur = id;
    var w = want; want = null;
    if (l.cheat) return cheat(l);
    if (l.cards) return cards(l);
    if (w === "explore" && l.explore && stage(l.explore)) return explore(l, function () { startCheck(l); }, lessonOf(l.id) ? function () { lesson(l.id, { autoplay: true }); } : null);
    var wo = wantOpt; wantOpt = null;
    if (lessonOf(l.id) && (w === "lesson" || (w !== "check" && !lstate(l.id).seen))) return lesson(l.id, (w === "lesson" && wo) || {});
    startCheck(l, !lessonOf(l.id) && w !== "check");
  }
  // проверка знаний (шаги уровня). withExplore — показать «Изучи схему» перед первым прохождением (если у уровня нет урока)
  function startCheck(l, withExplore) {
    if (!l) return home();
    cur = l.id;
    var steps = buildSteps(l);
    if (!steps.length) return home();
    if (withExplore && l.explore && stage(l.explore) && !exploredBefore(l)) explore(l, function () { run(l, steps); });
    else run(l, steps);
  }
  function buildSteps(l) {
    var steps;
    if (l.boss) {
      var pool = G.bank || [], n = l.count || 20, nm = l.matchCount != null ? l.matchCount : 2;
      steps = shuffle(pool.filter(function (q) { return q.t !== "match"; })).slice(0, n - nm).concat(shuffle(pool.filter(function (q) { return q.t === "match"; })).slice(0, nm));
      steps = shuffle(steps);
    } else {
      steps = trim(l, (typeof l.steps === "function" ? l.steps() : l.steps) || []);
    }
    return (steps || []).filter(Boolean).map(prep);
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
  // ---------- подписи на рисунках ----------
  // Много подписей → нумерованные метки ПРЯМО НА частях (pt) + легенда с теми же номерами (как в учебнике).
  // Одна подпись (ответ в «найди») → метка на части + табличка с названием и линия-выноска к ней.
  var SVGNS = "http://www.w3.org/2000/svg";
  function ptOf(p) { return p.pt || p.at; }
  function labels(svg, parts, keys) {
    var g = svg.querySelector(".labels"); if (!g) return;
    g.innerHTML = "";
    var vb = svg.viewBox && svg.viewBox.baseVal, unit = vb && vb.width ? vb.width / 640 : 1;   // размер меток — от размера рисунка
    var R = Math.max(10, 12 * unit), FS = Math.round(R * 1.2), TFS = Math.max(17, Math.round(17 * unit));
    if (keys.length === 1) {
      var k = keys[0], p = parts[k]; if (!p) return;
      var pt = ptOf(p), at = p.at || pt, s = "";
      var lx = at[0], ly = at[1];
      if (Math.abs(lx - pt[0]) < 2 && Math.abs(ly - pt[1]) < 2) ly = pt[1] - R * 3;   // подпись не должна лечь на саму точку
      s += '<line class="lead" x1="' + lx + '" y1="' + ly + '" x2="' + pt[0] + '" y2="' + pt[1] + '"/>';
      s += '<circle class="mk-dot" cx="' + pt[0] + '" cy="' + pt[1] + '" r="' + R * 0.55 + '"/>';
      s += '<g class="tag"><rect rx="' + R * 0.7 + '"/><text x="' + lx + '" y="' + ly + '" text-anchor="middle" dominant-baseline="central" style="font-size:' + TFS + 'px">' + esc(p.name) + "</text></g>";
      g.innerHTML = s;
      var t = g.querySelector(".tag text"), rc = g.querySelector(".tag rect");
      fitInside(svg, t);
      var b; try { b = t.getBBox(); } catch (e) { b = null; }
      if (b) { var pad = R * 0.45; rc.setAttribute("x", b.x - pad); rc.setAttribute("y", b.y - pad * 0.6); rc.setAttribute("width", b.width + pad * 2); rc.setAttribute("height", b.height + pad * 1.2);
        g.querySelector(".lead").setAttribute("x1", b.x + b.width / 2); g.querySelector(".lead").setAttribute("y1", b.y + b.height / 2); }
      return;
    }
    var s2 = "";
    keys.forEach(function (k, i) {
      var p = parts[k]; if (!p) return; var pt = ptOf(p); if (!pt) return;
      s2 += '<g class="mk" data-mk="' + esc(k) + '"><circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="' + R + '"/><text x="' + pt[0] + '" y="' + pt[1] + '" text-anchor="middle" dominant-baseline="central" style="font-size:' + FS + 'px">' + (i + 1) + "</text></g>";
    });
    g.innerHTML = s2;
  }
  function fitInside(svg, t) {   // табличку у края рисунка сдвигаем внутрь viewBox
    var vb = svg.viewBox && svg.viewBox.baseVal; if (!vb || !vb.width) return;
    var b; try { b = t.getBBox(); } catch (e) { return; }
    if (!b || !b.width) return;
    var dx = 0, dy = 0, lo = vb.x + 8, hi = vb.x + vb.width - 8;
    if (b.x < lo) dx = lo - b.x; else if (b.x + b.width > hi) dx = hi - b.x - b.width;
    if (b.y < vb.y + 6) dy = vb.y + 6 - b.y; else if (b.y + b.height > vb.y + vb.height - 6) dy = vb.y + vb.height - 6 - b.y - b.height;
    if (dx) t.setAttribute("x", R1(+t.getAttribute("x") + dx));
    if (dy) t.setAttribute("y", R1(+t.getAttribute("y") + dy));
  }
  function legendHTML(parts, keys, interactive) {
    return '<div class="legend numbered">' + keys.map(function (k, i) {
      return (interactive ? '<button type="button" class="lchip" data-k="' + esc(k) + '">' : '<span class="lchip static">') +
        '<i class="num">' + (i + 1) + "</i>" + esc(parts[k].name) + (interactive ? "</button>" : "</span>");
    }).join("") + "</div>";
  }
  // ---------- подсветка выбранной части ----------
  // Всё остальное приглушается, выбранная часть «вынимается» поверх с яркой обводкой — сразу видно, что выделено.
  function focusPart(svg, k, kind) {
    unfocus(svg);
    var el = typeof k === "string" ? partEl(svg, k) : k; if (!el) return;
    var vb = svg.viewBox.baseVal, ov = document.createElementNS(SVGNS, "g");
    ov.setAttribute("class", "focus-ov " + (kind || "sel"));
    var col = kind === "bad" ? "#ff3b30" : kind === "ok" ? "#16c25a" : "#ffb000";
    ov.innerHTML = '<defs><filter id="fx-' + (kind || "sel") + '" x="-30%" y="-30%" width="160%" height="160%">' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="d"/><feFlood flood-color="' + col + '"/><feComposite in2="d" operator="in" result="o"/>' +
      '<feMorphology in="SourceAlpha" operator="dilate" radius="1.2" result="d2"/><feFlood flood-color="#ffffff"/><feComposite in2="d2" operator="in" result="w"/>' +
      '<feGaussianBlur in="o" stdDeviation="3" result="gl"/><feMerge><feMergeNode in="gl"/><feMergeNode in="o"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      '<rect class="dim" x="' + vb.x + '" y="' + vb.y + '" width="' + vb.width + '" height="' + vb.height + '"/>';
    var wrap = document.createElementNS(SVGNS, "g");
    var par = el.parentNode, m = null;
    try { var a = svg.getScreenCTM(), b = par.getScreenCTM(); if (a && b) m = a.inverse().multiply(b); } catch (e) {}
    if (m) wrap.setAttribute("transform", "matrix(" + [m.a, m.b, m.c, m.d, m.e, m.f].map(R1).join(",") + ")");
    var c = el.cloneNode(true);
    c.removeAttribute("data-part"); c.querySelectorAll("[data-part]").forEach(function (n) { n.removeAttribute("data-part"); });
    // невидимые зоны нажатия не обводим
    [c].concat([].slice.call(c.querySelectorAll("*"))).forEach(function (n) {
      var f = (n.getAttribute("fill") || "").toLowerCase(), st = (n.getAttribute("stroke") || "").toLowerCase();
      if ((f === "transparent" || f === "none") && (st === "transparent" || st === "" || st === "none") && n.tagName !== "g") n.parentNode && n !== c && n.parentNode.removeChild(n);
      else if (st === "transparent") n.setAttribute("stroke", "none");
    });
    wrap.appendChild(c); wrap.setAttribute("filter", "url(#fx-" + (kind || "sel") + ")");
    var inner = document.createElementNS(SVGNS, "g"); inner.setAttribute("class", "focus-part"); inner.appendChild(wrap);
    ov.appendChild(inner);
    var lab = svg.querySelector(".labels");
    svg.insertBefore(ov, lab || null);                  // метки/подписи остаются поверх
    svg.querySelectorAll(".mk").forEach(function (n) { n.classList.toggle("on", n.getAttribute("data-mk") === (typeof k === "string" ? k : el.getAttribute("data-part"))); });
  }
  function unfocus(svg) { svg.querySelectorAll(".focus-ov").forEach(function (n) { n.remove(); }); svg.querySelectorAll(".mk.on").forEach(function (n) { n.classList.remove("on"); }); }
  function flash(el, cls, ms) { if (!el) return; el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, ms || 900); }
  function partEl(svg, k) { return svg.querySelector('[data-part="' + k + '"]'); }
  function firstSentence(t) { t = String(t || ""); var m = t.match(/^[\s\S]*?[.!?](?=\s|$)/); return m ? m[0] : t; }
  function wrongWhy(st, key) { return st && st.wrong && key != null && Object.prototype.hasOwnProperty.call(st.wrong, key) ? st.wrong[key] : ""; }

  // ---------------- экран «Изучи схему» ----------------
  function explore(l, next, back) {
    var key = l.explore, parts = partsOf(key), keys = Object.keys(parts);
    var h = topbar(l) +
      '<div class="qcard intro"><div class="qkind">👀 Изучи схему</div><div class="prompt sm">Номера на рисунке — это части листа из списка ниже. Нажми на часть или на название — она подсветится, и я расскажу, что она делает.</div></div>' +
      stageHTML(key) +
      '<div class="infocard" id="info"><span class="muted">👆 Нажми на любую часть рисунка</span></div>' +
      legendHTML(parts, keys, true) +
      '<div class="actions sticky"><button class="btn primary xl" id="go" type="button" style="' + themeStyle(l) + '">' + (back ? "Начать проверку ▶" : "Начать ▶") + "</button>" +
      (back ? '<button class="btn ghost" id="exBack" type="button">🎧 Вернуться к уроку</button>' : "") + "</div>";
    screen(h, "inlvl");
    bindZoom(app);
    var svg = app.querySelector(".stage svg"), info = document.getElementById("info");
    labels(svg, parts, keys);
    function show(k, el) {
      var p = parts[k]; if (!p) return;
      el = el || partEl(svg, k);
      focusPart(svg, k);
      info.innerHTML = "<b>" + esc(p.name) + "</b><span>" + esc(p.fn) + "</span>";
      info.classList.remove("pop"); void info.offsetWidth; info.classList.add("pop");
      app.querySelectorAll(".lchip").forEach(function (c) { c.classList.toggle("sel", c.dataset.k === k); });
    }
    svg.addEventListener("click", function (e) { var el = e.target.closest("[data-part]"); if (el) show(el.getAttribute("data-part"), el); });
    app.querySelectorAll(".lchip").forEach(function (c) {
      c.onclick = function () { show(c.dataset.k); var r = svg.getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top - 70, behavior: RM ? "auto" : "smooth" }); };
    });
    document.getElementById("go").onclick = next;
    if (back) document.getElementById("exBack").onclick = back;
  }

  // ================= УРОКИ: рассказчица объясняет тему перед проверкой =================
  // Данные: window.LESSONS (или GAME.lessons) = { levelId: { title, slides: [{ say, cap, show, audio? }] } }
  //   show: { stage, part } | { stage, parts:[…] } | { icon, name? } | { icons:[…] } | { eq: true } | { img } | null
  //   cap: "ключевой термин" или ["термин", …] — выделяется в субтитрах
  // Аудио: GAME.audioBase ("audio/") + levelId + "_" + 01.. + ".mp3"; нет файла → текст + автопереход по таймеру (или голос браузера)
  var SPEEDS = [0.75, 1, 1.25];
  var HAS_TTS = !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
  var audioBad = {}, audioStat = {};
  function hasLessons() { var L = lessonsAll(); for (var k in L) if (lessonOf(k)) return true; return false; }
  function lessonsAll() { return G.lessons || window.LESSONS || {}; }
  function lessonOf(id) { var L = lessonsAll()[id]; return L && L.slides && L.slides.length ? L : null; }
  function lstate(id) {
    if (!P.lessons || typeof P.lessons !== "object") P.lessons = {};
    var s = P.lessons[id]; if (!s || typeof s !== "object") s = P.lessons[id] = { at: 0 };
    return s;
  }
  function lpref() {
    var d = { speed: 1, subs: 1, auto: 1, tts: 0, vol: 1, mute: 0 };
    if (!P.lp || typeof P.lp !== "object") P.lp = {};
    for (var k in d) if (P.lp[k] == null) P.lp[k] = d[k];
    var v = +P.lp.vol; P.lp.vol = isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
    return P.lp;
  }
  // громкость звука (0..1) с учётом «без звука» — для голоса урока, голоса браузера и любых звуков игры (Engine.volume())
  function sndVol() { var p = lpref(); return p.mute ? 0 : p.vol; }
  var quietUntil = 0;   // после выхода из урока старый звук ещё ~80 мс затухает — новый не стартует поверх
  // урок, к которому относится шаг проверки: урок уровня, иначе — урок темы вопроса (у босса вопросы с tag)
  // (GAME.tagLessons = { tag: levelId } — если теги вопросов не совпадают с id уровней; иначе урок подберётся по смыслу — "?")
  function lessonFor(l, st) {
    if (lessonOf(l.id)) return l.id;
    var t = st && st.tag, m = G.tagLessons && t && G.tagLessons[t];
    if (m && lessonOf(m)) return m;
    if (t && lessonOf(t)) return t;
    return hasLessons() ? "?" : null;
  }
  // метка версии из <script src="engine.js?v=..."> (ставит release.py) — чтобы браузер не играл старую озвучку из кэша
  var BUILD = (function () { var sc = document.currentScript || document.querySelector('script[src*="engine.js"]'); var m = sc && /[?&]v=(\d+)/.exec(sc.src); return m ? m[1] : ""; })();
  function audioSrc(id, n, sl) {
    if (sl && sl.audio) return sl.audio;
    var b = G.audioBase != null ? G.audioBase : "audio/";
    if (typeof b === "function") return b(id, n + 1);
    return b + id + "_" + (n < 9 ? "0" : "") + (n + 1) + ".mp3" + (BUILD ? "?v=" + BUILD : "");
  }
  function astat(id) { return audioStat[id] || (audioStat[id] = { ok: 0, fail: 0 }); }
  function audioMissing(id, src) { var a = astat(id); return !!audioBad[src] || (a.fail >= 2 && !a.ok); }
  function plain(t) { return String(t == null ? "" : t).replace(/<[^>]*>/g, ""); }
  function capList(sl) { var c = sl && sl.cap; if (!c) return []; return (Array.isArray(c) ? c : [c]).filter(Boolean).map(String); }
  // выделяем ключевые термины в тексте (с учётом падежей: «черешок» найдёт «черешка»)
  function markTerms(text, terms) {
    text = plain(text); var low = text.toLowerCase(), rs = [];
    terms.forEach(function (t) {
      t = String(t).trim().toLowerCase(); if (!t || t.length > 40) return;
      var p = low.indexOf(t), n = t.length;
      if (p < 0 && n > 5) { n = n - 2; p = low.indexOf(t.slice(0, n)); }
      if (p < 0) return;
      var e = p + n; while (e < text.length && /[а-яёa-z]/i.test(text[e])) e++;
      rs.push([p, e]);
    });
    rs.sort(function (a, b) { return a[0] - b[0]; });
    var out = "", at = 0;
    rs.forEach(function (r) { if (r[0] < at) return; out += esc(text.slice(at, r[0])) + "<mark>" + esc(text.slice(r[0], r[1])) + "</mark>"; at = r[1]; });
    return out + esc(text.slice(at));
  }
  // картинка-иконка: GAME.art.icon(key, name) → SVG; иначе art.item({icon}); путь к файлу → <img>; иначе — эмодзи/текст
  function iconHTML(key, name) {
    key = String(key || "");
    if (/\.(webp|png|jpe?g|svg|gif)$/i.test(key)) return '<img src="' + esc(key) + '" alt="' + esc(name || "") + '">';
    var s = "";
    try { if (typeof ART.icon === "function") s = ART.icon(key, name || ""); else if (typeof ART.item === "function") s = ART.item({ icon: key, name: name || "" }); } catch (e) { s = ""; }
    return s || '<span class="emo">' + esc(key) + "</span>";
  }
  function iconItem(x) {
    var it = Array.isArray(x) ? { icon: x[0], name: x[1] } : x && typeof x === "object" ? { icon: x.icon, name: x.name } : { icon: x, name: "" };
    if (!it.name && ART.iconNames) it.name = ART.iconNames[it.icon] || "";   // подписи иконок по умолчанию: GAME.art.iconNames
    return it;
  }
  function eqHTML(E) {
    E = E && E !== true ? E : (G.eq || {});
    var side = function (a) { return '<div class="eqside">' + (a || []).map(function (c) { return '<span class="slot filled">' + esc(c) + "</span>"; }).join('<span class="plus">+</span>') + "</div>"; };
    return '<div class="eq ls-eqv">' + side(E.left) + '<div class="arrow"><small>' + esc(E.above || "") + "</small><span>⟶</span><small>" + esc(E.below || "") + "</small></div>" + side(E.right) + "</div>";
  }
  // наглядность к слайду / к пояснению
  function showHTML(sh, l, small, title) {
    if (sh && sh.stage && stage(sh.stage)) return stageHTML(sh.stage);
    if (sh && sh.icons && sh.icons.length) return '<div class="ls-icons n' + Math.min(sh.icons.length, 6) + '">' + sh.icons.map(function (x) {
      var it = iconItem(x); return '<figure class="ls-ic"><div class="ls-icpic">' + iconHTML(it.icon, it.name) + "</div>" + (it.name ? "<figcaption>" + shy(esc(it.name)) + "</figcaption>" : "") + "</figure>";
    }).join("") + "</div>";
    if (sh && sh.icon) { var it1 = iconItem(sh); return '<figure class="ls-ic one"><div class="ls-icpic">' + iconHTML(it1.icon, it1.name) + "</div>" + (it1.name ? "<figcaption>" + shy(esc(it1.name)) + "</figcaption>" : "") + "</figure>"; }
    if (sh && sh.eq) return eqHTML(sh.eq);
    if (sh && sh.img) return '<img class="ls-img" src="' + esc(sh.img) + '" alt="">';
    if (small) return "";
    return '<div class="ls-title"><span class="ls-tico">' + (l ? ico(l) : "📘") + "</span>" + (title ? '<div class="ls-ttext">' + esc(title) + "</div>" : "") + "</div>";
  }
  // подсветка части на рисунке: всё приглушено, часть обведена + табличка с названием
  function decorateShow(box, sh, tagOn) {
    if (!box || !sh || !sh.stage) return;
    var svg = box.querySelector(".stage svg"), parts = partsOf(sh.stage); if (!svg) return;
    if (sh.part) { if (parts[sh.part]) { focusPart(svg, sh.part, "sel"); if (tagOn !== false) labels(svg, parts, [sh.part]); } }
    else if (sh.parts && sh.parts.length) labels(svg, parts, sh.parts.filter(function (k) { return parts[k]; }));
    else labels(svg, parts, Object.keys(parts));
  }
  function demoHTML(d) {
    var nm = d.stage && d.part && partsOf(d.stage)[d.part] ? partsOf(d.stage)[d.part].name : d.icon ? "" : (d.name || "");
    return '<figure class="fb-demo">' + showHTML(d, null, true) + (nm ? '<figcaption>👆 ' + esc(nm) + "</figcaption>" : "") + "</figure>";
  }
  function decorateDemo(box, d) { if (box && d && d.stage) { var svg = box.querySelector(".stage svg"); if (svg && d.part) focusPart(svg, d.part, "ok"); } }

  // слайд урока, где объясняется то же, что спрошено: совпадение части/иконки, затем ключевые слова
  var STOP = /^(как|какой|какая|какое|какие|который|которые|почему|через|много|больше|всего|этого|когда|нужно|можно|растени|листа|листе|листу|листом|листья|листьев|лист|это|этот|эта|только|тоже|также|потому)/;
  function findSlide(L, demo, texts) {
    if (!L) return 0;
    var words = [];
    (texts || []).forEach(function (t) {
      if (!t || !t[0]) return;
      (plain(t[0]).toLowerCase().match(/[а-яёa-z0-9₂₆]{4,}/g) || []).forEach(function (w) {
        if (STOP.test(w) && w.length < 9) return;
        words.push([w.length > 6 ? w.slice(0, w.length - 2) : w.length > 4 ? w.slice(0, w.length - 1) : w, t[1]]);
      });
    });
    var best = 0, bs = 0;
    L.slides.forEach(function (sl, k) {
      var sh = sl.show || {}, sc = 0;
      if (demo) {
        if (demo.part && sh.part === demo.part) sc += 20 + (sh.stage === demo.stage ? 2 : 0);
        if (demo.part && sh.parts && sh.parts.indexOf(demo.part) >= 0) sc += 6;
        if (demo.icon && (sh.icon === demo.icon || (sh.icons || []).some(function (x) { return iconItem(x).icon === demo.icon; }))) sc += 20;
        if (demo.stage && sh.stage === demo.stage) sc += 1;
      }
      var hay = (plain(sl.say) + " " + capList(sl).join(" ")).toLowerCase(), seen = {};
      words.forEach(function (w) { if (!seen[w[0]] && hay.indexOf(w[0]) >= 0) { seen[w[0]] = 1; sc += w[1]; } });
      if (sc > bs) { bs = sc; best = k; }
    });
    findSlide.score = bs;
    return bs >= 2 ? best : 0;
  }
  // лучший урок и слайд среди всех уроков (для вопросов босса без своего урока)
  function findAnywhere(demo, texts) {
    var A = lessonsAll(), bid = null, bk = 0, bs = -1;
    for (var id in A) { if (!lessonOf(id)) continue; var k = findSlide(A[id], demo, texts); if (findSlide.score > bs) { bs = findSlide.score; bid = id; bk = k; } }
    return [bid, bk];
  }

  // рассказчица: GAME.narrator = { name, poses: { wave, talk, point, happy } }
  function narr() { return G.narrator || {}; }
  function narrPose(k, N, sh) {
    if (k === 0) return "wave";
    if (k === N - 1) return "happy";
    if (sh && (sh.part || sh.icon || sh.icons || sh.parts)) return "point";
    return "talk";
  }
  function narrSrc(pose) { var n = narr(), ps = n.poses || {}; return ps[pose] || ps.talk || n.img || ""; }
  var ruVoice = null;
  function pickVoice() {
    if (!HAS_TTS) return null;
    if (ruVoice) return ruVoice;
    var vs = (speechSynthesis.getVoices() || []).filter(function (v) { return /^ru/i.test(v.lang); });
    var fem = /(irina|svetlana|milena|dariya|daria|ekaterina|elena|alena|alyona|anna|female|жен|ирина|светлана|милена|дарья|екатерина|алёна|алена|elizaveta|tatyana|natalia|polina|google русский)/i;
    ruVoice = vs.filter(function (v) { return fem.test(v.name); })[0] || vs[0] || null;
    return ruVoice;
  }
  if (HAS_TTS) { try { speechSynthesis.addEventListener("voiceschanged", function () { ruVoice = null; }); } catch (e) {} }
  function chunks(t) { // Chrome обрывает длинные фразы — читаем по предложениям
    var out = []; (plain(t).match(/[^.!?…]+[.!?…]*\s*/g) || []).forEach(function (s) { s = s.trim(); if (s) out.push(s); });
    return out.length ? out : [plain(t)];
  }
  var IC = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5.5 8.5 12l7 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.5 5.5 7 6.5-7 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.1-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6.5 2.8v4.6h4.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  // ---------------- оглавление курса: темы (уровни) и подтемы (слайды урока) ----------------
  // короткое имя слайда: подпись cap, иначе — начало текста
  function slName(sl) {
    var c = capList(sl);
    if (c.length) { var t = c.join(" · "); return t.length > 44 ? c[0] : t; }
    var s = plain(sl && sl.say).trim(); if (s.length <= 36) return s;
    s = s.slice(0, 36); return s.slice(0, Math.max(s.lastIndexOf(" "), 20)) + "…";
  }
  function slKind(sl) { var sh = sl && sl.show; return !sh ? "📘" : sh.part || sh.parts || sh.stage ? "🔍" : sh.icon || sh.icons ? "🍃" : sh.eq ? "⚗" : sh.img ? "🖼" : "📘"; }
  function navTopics() { return LEVELS.filter(function (l) { return lessonOf(l.id) || isPlay(l); }); }
  function topicState(l) {
    var s = (P.lessons && P.lessons[l.id]) || {}, st = P.stars[l.id] || 0, hasL = !!lessonOf(l.id);
    if (st > 0 && (!hasL || s.done)) return "done";
    if (st > 0 || (hasL && (s.done || s.at > 0 || (s.heard && Object.keys(s.heard).length)))) return "half";
    return "next";
  }
  var NAV_MARK = { done: "✓", half: "◐", cur: "●", next: "○" };
  var NAV_TXT = { done: "пройдена", half: "урок прослушан", cur: "сейчас", next: "впереди" };
  // curId — открытая тема (или null — страница «Уроки»), k — текущая подтема; page — оглавление как страница (не боковая панель)
  function navHTML(curId, k, page) {
    var T = navTopics(), nDone = 0;
    T.forEach(function (l) { if (topicState(l) === "done") nDone++; });
    var openId = curId;
    if (!openId) { for (var j = 0; j < T.length; j++) if (topicState(T[j]) !== "done") { openId = T[j].id; break; } }
    var h = '<nav class="cn' + (page ? " cn-page" : "") + '" id="cn" aria-label="Темы курса">' +
      (page ? "" : '<div class="cn-h"><div class="cn-title">' + esc(G.title || "Темы") + '</div><button class="cn-x" type="button" data-cn="close" aria-label="Скрыть список тем" title="Скрыть список тем"><span class="cn-xw">«</span><span class="cn-xm">✕</span></button></div>') +
      '<div class="cn-prog"><span>Пройдено <b>' + nDone + "</b> из " + T.length + " " + plural(T.length, "темы", "тем", "тем") + '</span><i><u style="width:' + Math.round(nDone / Math.max(1, T.length) * 100) + '%"></u></i></div>' +
      '<div class="cn-list" id="cnList">';
    T.forEach(function (l, n) {
      var L = lessonOf(l.id), s = (P.lessons && P.lessons[l.id]) || {}, heard = s.heard || {}, st = P.stars[l.id] || 0;
      var stt = l.id === curId ? "cur" : topicState(l), opn = l.id === openId;
      var sub = st ? '<span class="cn-stars" aria-label="' + st + ' из 3 звёзд">' + "★★★".slice(0, st) + '<s>' + "★★★".slice(st) + "</s></span>" : L ? L.slides.length + " " + plural(L.slides.length, "подтема", "подтемы", "подтем") : "проверка";
      h += '<section class="cn-t s-' + stt + (opn ? " open" : "") + '" data-id="' + esc(l.id) + '" style="' + themeStyle(l) + '">' +
        '<button class="cn-tb" type="button" data-cn="topic" aria-expanded="' + (opn ? "true" : "false") + '">' +
        '<span class="cn-ico">' + ico(l) + '</span><span class="cn-tt"><b>' + esc(l.title || (L && L.title) || l.id) + "</b><small>" + sub + "</small></span>" +
        '<span class="cn-st" title="' + NAV_TXT[stt] + '" aria-label="' + NAV_TXT[stt] + '">' + NAV_MARK[stt] + "</span></button>" +
        '<div class="cn-subs">';
      if (L) L.slides.forEach(function (sl, m) {
        var cu = l.id === curId && m === k;
        h += '<button class="cn-s' + (cu ? " cur" : "") + (heard[m] ? " heard" : "") + '" type="button" data-cn="slide" data-k="' + m + '"' + (cu ? ' aria-current="step"' : "") + ">" +
          '<span class="cn-sn">' + (m + 1) + '</span><span class="cn-stx">' + esc(slName(sl)) + '</span><span class="cn-sm" aria-hidden="true"><span class="cn-eq"><i></i><i></i><i></i></span><span class="cn-ok">✓</span></span></button>';
      });
      h += '<button class="cn-chk" type="button" data-cn="check">▶ Проверка' + (st ? " · ещё раз" : "") + "</button></div></section>";
    });
    return h + "</div></nav>";
  }
  var wantOpt = null;   // опции урока при переходе к другой теме из оглавления: { start, autoplay }
  // h: { jump(k) — подтема текущей темы, check() — проверка текущей темы, curId, close() }
  function bindNav(root, h) {
    h = h || {};
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cn]"); if (!b || !root.contains(b)) return;
      var act = b.getAttribute("data-cn"), t = b.closest(".cn-t"), id = t && t.getAttribute("data-id");
      if (act === "close") { if (h.close) h.close(); return; }
      if (act === "topic") {
        var on = !t.classList.contains("open"); t.classList.toggle("open", on); b.setAttribute("aria-expanded", on ? "true" : "false");
        if (on) later(function () { var r = t.getBoundingClientRect(), lr = t.parentNode.getBoundingClientRect(); if (r.bottom > lr.bottom) t.parentNode.scrollTop += Math.min(r.bottom - lr.bottom + 8, r.top - lr.top - 6); }, 30);
        return;
      }
      if (act === "slide") { var k = +b.getAttribute("data-k"); if (id === h.curId && h.jump) return h.jump(k); want = "lesson"; wantOpt = { start: k, autoplay: true }; goLevel(id); return; }
      if (act === "check") { if (id === h.curId && h.check) return h.check(); want = "check"; goLevel(id); }
    });
  }

  // opt: { start: номер слайда, autoplay: сразу говорить (вызывать из обработчика нажатия), back: функция «вернуться к вопросу» }
  function lesson(lid, opt) {
    opt = opt || {};
    var L = lessonOf(lid), l = lvlById(lid);
    if (!L) { if (opt.back) opt.back(); else startCheck(l); return; }
    if (!l) l = { id: lid, title: L.title || "" };
    var S = L.slides, N = S.length, ls = lstate(lid), pf = lpref(), nr = narr(), back = opt.back || null;
    var resumeAt = opt.start == null && !ls.done && ls.at > 0 && ls.at < N ? ls.at : 0;
    var i = opt.start != null ? Math.max(0, Math.min(N - 1, opt.start | 0)) : 0;
    ls.seen = 1; save();
    var canExplore = !back && l.explore && stage(l.explore);
    var au = new Audio(); au.preload = "auto";
    var pre = null, gen = 0, playing = false, started = false, ended = false, mode = "", curSrc = "", advT = 0, tick = 0, poseNow = "";
    var tm = { el: 0, dur: 1, last: 0 }, ts = { ch: [], k: 0 };
    // заранее грузим позы рассказчицы
    ["wave", "talk", "point", "happy"].forEach(function (p) { var s = narrSrc(p); if (s) { var im = new Image(); im.src = s; } });

    var segs = "";
    for (var k = 0; k < N; k++) segs += '<button type="button" class="ls-seg" data-k="' + k + '" aria-label="Слайд ' + (k + 1) + ": " + esc(slName(S[k])) + '"><i></i></button>';
    var startHTML = resumeAt
      ? '<button class="btn primary xl" id="lsGo" type="button"><span>▶ Продолжить урок</span><small>с места, где остановился: слайд ' + (resumeAt + 1) + " из " + N + '</small></button><button class="btn ghost" id="lsFrom0" type="button">↺ Слушать с начала</button>'
      : '<button class="btn primary xl" id="lsGo" type="button"><span>▶ Слушать урок</span><small>' + N + " " + plural(N, "слайд", "слайда", "слайдов") + " · можно ставить на паузу и переслушивать</small></button>";
    var h = '<div class="topbar ls-top" style="' + themeStyle(l) + '"><button class="back" id="back" type="button" aria-label="В меню">← Меню</button>' +
      '<button class="ls-navb" id="lsNavB" type="button" aria-label="Список тем" aria-expanded="false">☰<small>Темы</small></button>' +
      '<div class="tb-title"><span class="tb-ico">🎧</span><span class="tb-name">' + esc(L.title || l.title) + "</span></div>" +
      '<button class="ls-skip' + (back ? " is-back" : "") + '" id="lsSkip" type="button">' + (back ? "↩ К вопросу" : "К проверке ⏭") + "</button></div>" +
      '<div class="ls" id="ls" style="' + themeStyle(l) + '">' +
      '<section class="ls-vis" id="lsVis"></section>' +
      '<div class="ls-flora" id="lsFlora" aria-hidden="true">' + (narrSrc("wave") ? '<img id="lsFimg" src="' + esc(narrSrc(i === 0 ? "wave" : "talk")) + '" alt="" onerror="this.style.visibility=\'hidden\'">' : guidePic("happy")) + "</div>" +
      '<section class="ls-bub' + (pf.subs ? "" : " nosubs") + '" id="lsBub" aria-live="polite">' +
      '<div class="ls-who"><b>' + esc(nr.name || "Рассказчик") + '</b><span class="ls-eqz" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="ls-mode" id="lsMode"></span><span class="ls-num" id="lsNum"></span></div>' +
      '<div class="ls-cap" id="lsCap"></div><div class="ls-say" id="lsSay"></div><div class="ls-off">Субтитры выключены — слушай 🎧</div></section></div>' +
      '<div class="ls-dock" id="lsDock" style="' + themeStyle(l) + '"><div class="ls-dock-in">' +
      '<div class="ls-segs" id="lsSegs">' + segs + "</div>" +
      '<button class="ls-now" id="lsNow" type="button" aria-label="Открыть список тем"></button>' +
      '<div class="ls-start" id="lsStart">' + startHTML + "</div>" +
      '<div class="ls-final" id="lsFinal" hidden>' + (back ? '<button class="btn primary xl" id="lsDone" type="button">↩ Понятно, вернуться к вопросу</button>'
        : '<button class="btn primary xl" id="lsDone" type="button"><span>Всё понятно? Начинаем проверку ▶</span></button>') +
      '<button class="btn ghost" id="lsRestart" type="button">↺ Послушать урок сначала</button></div>' +
      '<div class="ls-main" id="lsMain" hidden>' +
      '<button class="lc" id="lsPrev" type="button" aria-label="Предыдущий слайд">' + IC.prev + "<small>Назад</small></button>" +
      '<button class="lc" id="lsRep" type="button" aria-label="Ещё раз — переслушать слайд">' + IC.again + "<small>Ещё раз</small></button>" +
      '<button class="lc big" id="lsPlay" type="button" aria-label="Пауза">' + IC.pause + "</button>" +
      '<button class="lc" id="lsNext" type="button" aria-label="Следующий слайд">' + IC.next + "<small>Дальше</small></button></div>" +
      '<div class="ls-opts">' +
      '<button class="lo" id="lsSpeed" type="button" aria-label="Скорость речи"></button>' +
      '<button class="lo" id="lsSubs" type="button" aria-pressed="' + (pf.subs ? "true" : "false") + '">💬 Текст</button>' +
      '<button class="lo" id="lsAuto" type="button" aria-pressed="' + (pf.auto ? "true" : "false") + '">⏩ Авто</button>' +
      (HAS_TTS ? '<button class="lo" id="lsTts" type="button" hidden title="Озвучки нет — пусть читает голос браузера" aria-pressed="' + (pf.tts ? "true" : "false") + '">🗣 Голос</button>' : "") +
      "</div>" +
      '<div class="ls-vol" id="lsVol" role="group" aria-label="Громкость">' +
      '<button class="lv-mute" id="lsMute" type="button" aria-label="Выключить звук" title="Звук вкл/выкл (клавиша M)"></button>' +
      '<input class="lv-rng" id="lsVolR" type="range" min="0" max="100" step="5" aria-label="Громкость" title="Громкость (клавиши ↑ ↓)">' +
      '<span class="lv-val" id="lsVolV"></span></div>' +
      "</div></div>" +
      '<div class="ls-tip" id="lsTip" hidden></div>' +
      '<div class="cn-bg" id="cnBg" hidden></div>' + navHTML(lid, i);
    screen(h, "lesson");
    var $ = function (id) { return document.getElementById(id); };
    var vis = $("lsVis"), bub = $("lsBub"), dock = $("lsDock"), fl = $("lsFlora"), fimg = $("lsFimg");
    var segEls = dock.querySelectorAll(".ls-seg");
    offs.push(function () {   // выход из урока: мягко гасим звук, голос браузера — сразу
      gen++; playing = false; clearTimeout(advT); clearInterval(tick); hideTip();
      if (HAS_TTS) { try { speechSynthesis.cancel(); } catch (e) {} }
      if (pre) { try { pre.removeAttribute("src"); pre.load(); } catch (e) {} pre = null; }
      quietUntil = Date.now() + 90;
      hush(function () { try { au.removeAttribute("src"); au.load(); } catch (e) {} }, 80);
    });

    // ---- громкость и плавные переходы: старый звук затухает (~120 мс) и встаёт на паузу ДО старта нового, новый входит за ~60 мс ----
    var FADE_OUT = 120, FADE_IN = 60, fadeIv = 0, quiet = null;
    function vol() { return pf.mute ? 0 : pf.vol; }
    function setV(v) { try { au.volume = Math.max(0, Math.min(1, v)); } catch (e) {} }
    function ramp(to, ms, done) {
      clearInterval(fadeIv); fadeIv = 0;
      var from = au.volume, t0 = Date.now();
      if (!(ms > 0) || Math.abs(to - from) < 0.01) { setV(to); if (done) done(); return; }
      fadeIv = setInterval(function () {
        var q = Math.min(1, (Date.now() - t0) / ms);
        setV(from + (to - from) * q);
        if (q >= 1) { clearInterval(fadeIv); fadeIv = 0; if (done) done(); }
      }, 12);
    }
    // заглушить: cb вызовется, когда звук остановлен (ms=0 — сразу, напр. при сворачивании)
    function hush(cb, ms) {
      if (!quiet && au.paused) {
        var w = quietUntil - Date.now();
        if (cb) { if (w > 0) later(cb, w); else cb(); }
        return;
      }
      if (!quiet) {
        var q = quiet = { cbs: [] };
        q.fin = function () { if (quiet !== q) return; clearInterval(fadeIv); fadeIv = 0; try { au.pause(); } catch (e) {} quiet = null; q.cbs.forEach(function (f) { f(); }); };
        ramp(0, ms == null ? FADE_OUT : ms, q.fin);
      }
      var q2 = quiet;
      if (!q2) { if (cb) cb(); return; }   // затухание уже закончилось (мгновенно)
      if (cb) q2.cbs.push(cb);
      if (ms === 0) q2.fin();
    }
    function playAu(g) {
      au.muted = !!pf.mute; setV(0);
      var p; try { p = au.play(); } catch (e) {}
      if (p && p.then) p.then(function () { if (g === gen && !quiet) ramp(vol(), FADE_IN); }, function (e) {
        if (g !== gen) return;
        if (e && e.name === "NotAllowedError") { playing = false; started = false; $("lsStart").hidden = false; $("lsMain").hidden = true; ui(); pad(); }
      });
      else ramp(vol(), FADE_IN);
    }
    function volUI() {
      var v = Math.round(pf.vol * 100), off = pf.mute || v === 0, m = $("lsMute"), r = $("lsVolR");
      m.textContent = off ? "🔇" : v < 40 ? "🔈" : v < 75 ? "🔉" : "🔊";
      m.setAttribute("aria-pressed", pf.mute ? "true" : "false");
      m.setAttribute("aria-label", pf.mute ? "Включить звук" : "Выключить звук");
      if (+r.value !== v) r.value = v;
      r.style.setProperty("--p", v + "%");
      r.setAttribute("aria-valuetext", pf.mute ? "без звука" : v + "%");
      $("lsVolV").textContent = pf.mute ? "выкл" : v + "%";
      $("lsVol").classList.toggle("muted", off);
    }
    // применить громкость к звучащему: <audio> — сразу; голос браузера — переговорить текущую фразу (громкость фразы задаётся при старте)
    function applyVol(ttsToo) {
      au.muted = !!pf.mute;
      if (!quiet) { clearInterval(fadeIv); fadeIv = 0; if (!au.paused) setV(vol()); }
      if (ttsToo && mode === "tts" && playing && HAS_TTS) { gen++; try { speechSynthesis.cancel(); } catch (e) {} ttsNext(gen); }
      volUI();
    }
    function setVol(v, save1) { pf.vol = Math.max(0, Math.min(1, Math.round(v * 20) / 20)); if (pf.vol > 0) pf.mute = 0; applyVol(save1); if (save1) save(); }
    function toggleMute() { if (pf.mute || pf.vol === 0) { pf.mute = 0; if (pf.vol === 0) pf.vol = 0.6; } else pf.mute = 1; save(); applyVol(true); }

    // ---- подписи слайдов: всплывашка над полоской, «Сейчас: …», «☰ План урока» ----
    var tip = $("lsTip"), tipK = -1, tipT = 0;
    function showTip(k) {
      var seg = segEls[k]; if (!seg) return;
      clearTimeout(tipT); tipK = k;
      var st = k === i ? "▶ сейчас" : ls.heard && ls.heard[k] ? "✓ прослушан" : "";
      tip.innerHTML = '<span class="lt-ic">' + slKind(S[k]) + '</span><span class="lt-t"><b>' + (k + 1) + "</b> · " + esc(slName(S[k])) + "</span>" + (st ? '<small class="lt-st">' + st + "</small>" : "");
      tip.hidden = false;
      var r = seg.getBoundingClientRect(), W = document.documentElement.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
      var cx = r.left + r.width / 2, x = Math.max(8, Math.min(W - tw - 8, cx - tw / 2)), y = r.top - th - 6;
      if (y < 6) y = r.bottom + 6;
      tip.style.left = x + "px"; tip.style.top = y + "px"; tip.style.setProperty("--ax", Math.max(14, Math.min(tw - 14, cx - x)) + "px");
      segEls.forEach(function (s, n) { s.classList.toggle("tipon", n === k); });
    }
    function hideTip(ms) {
      clearTimeout(tipT);
      var f = function () { if (!tip) return; tip.hidden = true; tipK = -1; segEls.forEach(function (s) { s.classList.remove("tipon"); }); };
      if (ms) tipT = setTimeout(f, ms); else f();
    }
    function nowUI() {
      $("lsNow").innerHTML = '<span class="ln-k">Сейчас: <b>' + (i + 1) + "</b> из " + N + '&nbsp;·&nbsp;</span><span class="ln-t">' + esc(slName(S[i])) + "</span>";
      $("lsNow").title = (i + 1) + " из " + N + " · " + slName(S[i]);
    }
    function jumpTo(k) { if (!started) { $("lsStart").hidden = true; $("lsMain").hidden = false; started = true; } go(k, true); }

    // ---- оглавление курса: на ПК (≥1000px) — колонка слева (можно свернуть «, запоминается), на телефоне — выезжающая панель ----
    var cn = $("cn"), cnBg = $("cnBg"), navOpen = false, navFrom = null;
    var wideMQ = window.matchMedia ? window.matchMedia("(min-width:1000px)") : { matches: false };
    function navPinned() { return wideMQ.matches && !pf.navOff; }
    function navLayout() {
      var pin = navPinned();
      document.body.classList.toggle("cn-pin", pin);
      document.body.classList.toggle("cn-wide", !!wideMQ.matches);
      if (pin && navOpen) { navOpen = false; cnBg.hidden = true; cn.classList.remove("open"); }
      $("lsNavB").setAttribute("aria-expanded", pin || navOpen ? "true" : "false");
      cn.setAttribute("aria-hidden", pin || navOpen ? "false" : "true");
      if (pin) cn.removeAttribute("inert"); else if (!navOpen) cn.setAttribute("inert", "");
      pad();
    }
    function navScroll(smooth) {
      var list = $("cnList"), c = cn.querySelector(".cn-s.cur") || cn.querySelector(".cn-t.s-cur"); if (!list || !c) return;
      var lr = list.getBoundingClientRect(), r = c.getBoundingClientRect();
      if (r.top < lr.top + 8 || r.bottom > lr.bottom - 8) {
        var to = list.scrollTop + (r.top - lr.top) - list.clientHeight / 2 + r.height / 2;
        try { list.scrollTo({ top: to, behavior: smooth && !RM ? "smooth" : "auto" }); } catch (e) { list.scrollTop = to; }
      }
    }
    function navSync() {
      var t = cn.querySelector('.cn-t[data-id="' + lid.replace(/"/g, "") + '"]'); if (!t) return;
      t.querySelectorAll(".cn-s").forEach(function (b, k) {
        var cu = k === i; b.classList.toggle("cur", cu); b.classList.toggle("heard", !!(ls.heard && ls.heard[k]));
        if (cu) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
      cn.classList.toggle("talking", playing && mode !== "timer");
      navScroll(true);
    }
    function openNav() {
      if (wideMQ.matches) { pf.navOff = 0; save(); navLayout(); later(function () { navScroll(false); }, 30); return; }
      hideTip(); navOpen = true; navFrom = document.activeElement;
      cnBg.hidden = false; cn.removeAttribute("inert");
      requestAnimationFrame(function () { cn.classList.add("open"); cnBg.classList.add("on"); });
      navLayout(); later(function () { navScroll(false); var c = cn.querySelector(".cn-s.cur"); if (c) try { c.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
    function closeNav() {
      if (wideMQ.matches && !navOpen) { pf.navOff = 1; save(); navLayout(); return; }
      if (!navOpen) return; navOpen = false;
      cn.classList.remove("open"); cnBg.classList.remove("on");
      later(function () { if (!navOpen) cnBg.hidden = true; }, 230);
      navLayout();
      if (navFrom && navFrom.focus) try { navFrom.focus({ preventScroll: true }); } catch (e) {}
    }
    bindNav(cn, { curId: lid, jump: function (k) { if (navOpen) closeNav(); jumpTo(k); }, check: function () { if (navOpen) closeNav(); toCheck(); }, close: closeNav });
    cnBg.onclick = closeNav;
    $("lsNavB").onclick = function () { if (navOpen || navPinned()) closeNav(); else openNav(); };
    $("lsNow").onclick = openNav;
    (function () {   // свайп влево по панели — закрыть
      var x0 = null, y0 = 0;
      listen(cn, "touchstart", function (e) { if (!navOpen) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      listen(cn, "touchend", function (e) { if (x0 == null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.4) closeNav(); }, { passive: true });
    })();
    var onMQ = function () { navLayout(); };
    if (wideMQ.addEventListener) wideMQ.addEventListener("change", onMQ); else if (wideMQ.addListener) wideMQ.addListener(onMQ);
    offs.push(function () {
      if (wideMQ.removeEventListener) wideMQ.removeEventListener("change", onMQ); else if (wideMQ.removeListener) wideMQ.removeListener(onMQ);
      document.body.classList.remove("cn-pin"); document.body.classList.remove("cn-wide");
    });

    // ---- полоска слайдов: наведение (ПК) / долгое нажатие (телефон) — подсказка; обычный тап — переход ----
    var lpT = 0, lpShown = false, lpX = 0, lpY = 0, eatClick = false;
    segEls.forEach(function (s, k) {
      s.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") showTip(k); });
      s.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") hideTip(); });
      s.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse") return;
        clearTimeout(lpT); lpShown = false; lpX = e.clientX; lpY = e.clientY;
        lpT = setTimeout(function () { lpShown = true; showTip(k); try { if (navigator.vibrate) navigator.vibrate(12); } catch (er) {} }, 420);
      });
      s.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse" && !lpShown && Math.abs(e.clientX - lpX) + Math.abs(e.clientY - lpY) > 12) clearTimeout(lpT); });
      s.addEventListener("pointerup", function (e) { if (e.pointerType === "mouse") return; clearTimeout(lpT); if (lpShown) { eatClick = true; hideTip(1600); } });
      s.addEventListener("pointercancel", function () { clearTimeout(lpT); if (lpShown) hideTip(1600); });
      s.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
    offs.push(function () { clearTimeout(lpT); clearTimeout(tipT); });

    // ---- громкость: ползунок, кнопка без звука ----
    var volR = $("lsVolR");
    volR.addEventListener("input", function () { setVol(+volR.value / 100, false); });
    volR.addEventListener("change", function () { setVol(+volR.value / 100, true); });
    volR.addEventListener("pointerup", function (e) { if (e.pointerType !== "keyboard") later(function () { volR.blur(); }, 0); });   // стрелки ← → снова листают слайды
    $("lsMute").onclick = toggleMute;
    // свернули вкладку / ушли со страницы — звук на паузу (сразу, без затухания: фоновые таймеры медленные)
    listen(document, "visibilitychange", function () { if (document.hidden && (playing || quiet)) { stop(0); ui(); } });
    listen(window, "pagehide", function () { if (playing || quiet) { stop(0); ui(); } });

    // урок вписан в экран: картинка видна целиком всегда (ужимается), длинный текст прокручивается внутри облачка.
    // Совсем низкий экран (< 330 px под урок) — обычная прокрутка страницы.
    var lsEl = $("ls"), fitOn = false;
    function pad() {
      var dh = dock.offsetHeight;
      lsEl.style.height = "";
      var top = lsEl.getBoundingClientRect().top + (window.pageYOffset || 0), H = Math.floor(window.innerHeight - top - dh - 12);
      fitOn = H >= 330;
      lsEl.classList.toggle("fit", fitOn);
      if (fitOn) {
        lsEl.style.height = H + "px"; lsEl.style.setProperty("--lsH", H + "px");
        app.style.paddingBottom = (dh + 12) + "px";
        var lg = vis.querySelector(".ls-lgd");
        lsEl.style.setProperty("--visH", Math.max(110, vis.clientHeight - 22 - (lg ? lg.offsetHeight + 4 : 0)) + "px");
      } else app.style.paddingBottom = (dh + 14) + "px";
    }
    var fitT = 0;
    listen(window, "resize", function () { clearTimeout(fitT); fitT = setTimeout(pad, 80); });
    // легенда: подсвечиваем часть, которую рассказчица только что назвала (по месту названия в тексте)
    var lgd = null;
    function lgdFollow(p) {
      if (!lgd) return;
      var best = -1, bp = -1;
      if (playing || ended) lgd.pos.forEach(function (x, n) { if (x >= 0 && x <= p + 0.02 && x > bp) { bp = x; best = n; } });
      if (best === lgd.cur) return; lgd.cur = best;
      lgd.chips.forEach(function (c, n) { c.classList.toggle("sel", n === best); });
      vis.querySelectorAll(".labels .mk").forEach(function (m) { m.classList.toggle("on", best >= 0 && m.getAttribute("data-mk") === lgd.keys[best]); });
    }
    // облачко с длинным текстом само прокручивается вслед за голосом
    function bubFollow(p) {
      if (!fitOn || !playing) return;
      var over = bub.scrollHeight - bub.clientHeight; if (over < 6) return;
      bub.scrollTop = over * Math.max(0, Math.min(1, (p - 0.2) / 0.65));
    }
    function setPose(p) { if (!fimg || p === poseNow) return; poseNow = p; var s = narrSrc(p); if (s && fimg.getAttribute("src") !== s) fimg.setAttribute("src", s); flash(fl, "ls-pop", 400); }
    function segFill(p) {
      p = Math.max(0, Math.min(1, p || 0));
      // прослушанные — зелёные, текущий — заполняется по ходу звука, остальные — серые
      segEls.forEach(function (s, k) { var f = s.firstChild, hd = !!(ls.heard && ls.heard[k]); s.classList.toggle("on", k === i); s.classList.toggle("done", hd); f.style.width = (k === i ? p * 100 : 0) + "%"; });
      bubFollow(p); lgdFollow(p);
    }
    function draw() {
      var sl = S[i] || {}, sh = sl.show || null, caps = capList(sl), capT = caps.join(" · ");
      vis.innerHTML = '<div class="ls-vin">' + showHTML(sh, l, false, capT) + "</div>" +
        (canExplore && sh && sh.stage ? '<button class="ls-xbtn" id="lsExplore" type="button">🔍 Изучить схему</button>' : "");
      if ($("lsExplore")) $("lsExplore").onclick = function () { var at = i; stop(); explore(l, function () { startCheck(l); }, function () { lesson(lid, { start: at, autoplay: true }); }); };
      vis.className = "ls-vis" + (sh && sh.stage ? " is-stage" : sh ? " is-pic" : " is-title");
      flash(vis.firstChild, "ls-in", 450);
      decorateShow(vis, sh);
      // несколько меток на рисунке — легенда «1 Листовая пластинка · 2 Черешок …»; подсвечивается то, о чём сейчас говорят
      lgd = null;
      if (sh && sh.stage && !sh.part && vis.querySelector(".stage svg")) {
        var lp = partsOf(sh.stage), lk = (sh.parts && sh.parts.length ? sh.parts : Object.keys(lp)).filter(function (k) { return lp[k]; });
        if (lk.length > 1) {
          vis.insertAdjacentHTML("beforeend", '<div class="ls-lgd">' + legendHTML(lp, lk, false) + "</div>");
          var low = plain(sl.say).toLowerCase();
          lgd = { keys: lk, cur: -2, chips: vis.querySelectorAll(".ls-lgd .lchip"), pos: lk.map(function (k) {
            var w = String(lp[k].name).toLowerCase().replace(/\(.*?\)/g, " ").trim().split(/\s+/)[0] || "";
            var stem = w.length > 5 ? w.slice(0, w.length - 2) : w, at = stem ? low.indexOf(stem) : -1;
            return at < 0 ? -1 : at / Math.max(1, low.length);
          }) };
        }
      }
      vis.classList.toggle("has-lgd", !!lgd);
      var svg = vis.querySelector(".stage svg");
      if (svg && sh && sh.stage) svg.addEventListener("click", function (e) {   // можно потрогать любую часть — она подсветится и подпишется
        var el = e.target.closest("[data-part]"); if (!el) return;
        var pk = el.getAttribute("data-part"), parts = partsOf(sh.stage); if (!parts[pk]) return;
        focusPart(svg, pk, "sel"); labels(svg, parts, [pk]);
      });
      // подпись слайда — заголовок в облачке (у слайда без картинки она крупно на титульной карточке); слова из неё подсвечены в тексте
      $("lsCap").innerHTML = capT && sh ? '<span class="ls-capt">' + esc(capT) + "</span>" : "";
      var terms = [];
      caps.forEach(function (c) { c.split(/[,;:—–·]|\s+и\s+|\s+или\s+/).forEach(function (t) { t = t.replace(/[!?.«»"()]/g, "").trim(); if (t.length >= 3) terms.push(t); }); });
      $("lsSay").innerHTML = markTerms(sl.say, terms);
      $("lsNum").textContent = (i + 1) + " / " + N;
      setPose(narrPose(i, N, sh));
      $("lsFinal").hidden = i !== N - 1;
      $("lsPrev").disabled = i === 0; $("lsNext").disabled = i === N - 1;
      bub.scrollTop = 0;
      segFill(0); nowUI(); ui(); navSync(); pad();
      if (tipK >= 0) showTip(tipK);
      later(function () { pad(); if (!fitOn) revealAbove(bub, dock); }, 60);   // без вписывания — облачко не должно прятаться под панелью   // облачко с текстом не должно прятаться под панелью
    }
    function markHeard() { if (!ls.heard || typeof ls.heard !== "object") ls.heard = {}; ls.heard[i] = 1; }
    function ui() {
      var pb = $("lsPlay"); pb.innerHTML = playing ? IC.pause : IC.play; pb.setAttribute("aria-label", playing ? "Пауза" : "Слушать");
      pb.classList.toggle("paused", !playing);
      fl.classList.toggle("talking", playing && mode !== "timer");
      bub.classList.toggle("speaking", playing && mode !== "timer");
      $("lsSpeed").textContent = (pf.speed < 1 ? "🐢 " : pf.speed > 1 ? "🐇 " : "⏱ ") + String(pf.speed).replace(".", ",") + "×";
      $("lsSpeed").title = "Скорость речи: 0,75× — медленнее, 1× — обычно, 1,25× — быстрее";
      var md = $("lsMode"), miss = mode === "timer" || mode === "tts";
      md.textContent = !started ? "" : mode === "audio" ? "🔊" : mode === "tts" ? "🗣 голос браузера" : mode === "timer" ? "📖 читай" : "";
      md.title = mode === "timer" ? "Озвучки пока нет: читай текст, слайды листаются сами" : "";
      var tb = $("lsTts"); if (tb) { tb.hidden = !miss; tb.setAttribute("aria-pressed", pf.tts ? "true" : "false"); }
      $("lsSubs").setAttribute("aria-pressed", pf.subs ? "true" : "false");
      $("lsAuto").setAttribute("aria-pressed", pf.auto ? "true" : "false");
      cn.classList.toggle("talking", playing && mode !== "timer");
      volUI();
    }
    // остановить всё текущее: таймеры и ожидания старого слайда отменяются (токен gen), голос браузера — cancel, <audio> — затухание и пауза
    function stop(ms) {
      gen++; clearTimeout(advT); clearInterval(tick); tick = 0;
      if (HAS_TTS) { try { speechSynthesis.cancel(); } catch (e) {} }
      playing = false;
      hush(null, ms);
    }
    function go(k, play) {
      stop(); i = Math.max(0, Math.min(N - 1, k)); mode = ""; ended = false;
      ls.at = i; save(); draw();
      if (play) speak(); else ui();
    }
    function readMs(sl) { return 1500 + plain(sl.say).length * 62; }
    function speak() {
      stop(); started = true; ended = false; playing = true;
      var g = gen, sl = S[i] || {}, src = audioSrc(lid, i, sl);
      segFill(0);
      mode = audioMissing(lid, src) ? "" : "audio";
      hush(function () {   // новый звук — только когда старый уже затих и стоит на паузе
        if (g !== gen) return;
        if (!audioMissing(lid, src)) {
          mode = "audio"; curSrc = src;
          if (au.getAttribute("src") !== src) au.setAttribute("src", src); else { try { au.currentTime = 0; } catch (e) {} }
          au.defaultPlaybackRate = au.playbackRate = pf.speed;
          playAu(g);
        } else fallback(g);
        ui();
      });
      ui();
    }
    function fallback(g) {
      if (g !== gen) return;
      if (pf.tts && HAS_TTS && pickVoice()) { mode = "tts"; ts.ch = chunks(S[i].say); ts.k = 0; ttsNext(g); }
      else { mode = "timer"; tm.el = 0; tm.dur = readMs(S[i] || {}); runTimer(g); }
      ui();
    }
    function runTimer(g) {
      clearInterval(tick); tm.last = Date.now();
      tick = setInterval(function () {
        if (g !== gen) { clearInterval(tick); return; }
        var n = Date.now(); tm.el += (n - tm.last) * pf.speed; tm.last = n;
        segFill(tm.el / tm.dur);
        if (tm.el >= tm.dur) { clearInterval(tick); tick = 0; slideEnd(g); }
      }, 100);
      timers.push(tick);
    }
    function ttsNext(g) {
      if (g !== gen) return;
      if (ts.k >= ts.ch.length) return slideEnd(g);
      var u = new SpeechSynthesisUtterance(ts.ch[ts.k]); u.lang = "ru-RU"; var v = pickVoice(); if (v) u.voice = v; u.rate = pf.speed; u.pitch = 1.08; u.volume = vol();
      u.onend = function () { if (g !== gen) return; ts.k++; segFill(ts.k / ts.ch.length); ttsNext(g); };
      u.onerror = function (e) { if (g !== gen || (e && /interrupt|cancel/.test(e.error))) return; mode = "timer"; tm.el = 0; tm.dur = readMs(S[i] || {}); runTimer(g); ui(); };
      try { speechSynthesis.speak(u); } catch (e) { u.onerror({}); }
    }
    function slideEnd(g) {
      if (g != null && g !== gen) return;
      playing = false; ended = true; markHeard(); segFill(1); ui(); navSync();
      if (i >= N - 1) { ls.done = 1; ls.at = 0; save(); setPose("happy"); flash($("lsFinal"), "popin", 500); }
      else { save(); if (pf.auto) advT = later(function () { go(i + 1, true); }, 600); }
    }
    function resume() {
      if (!started || ended || !mode) return speak();
      playing = true; var g = gen;
      if (mode === "audio") hush(function () { if (g !== gen || !playing) return; au.playbackRate = pf.speed; playAu(g); });
      else if (mode === "tts") ttsNext(g);
      else runTimer(g);
      ui();
    }
    function toggle() { if (!started) return begin(i); if (playing) { stop(); ui(); } else resume(); }
    function begin(k) { $("lsStart").hidden = true; $("lsMain").hidden = false; go(k, true); }
    function toCheck() { stop(); if (back) back(); else startCheck(l); }

    au.addEventListener("playing", function () { if (mode !== "audio") return; astat(lid).ok++; ui();
      if (i + 1 < N) { var ns = audioSrc(lid, i + 1, S[i + 1]); if (!audioBad[ns] && (!pre || pre._s !== ns)) { pre = new Audio(); pre._s = ns; pre.preload = "auto"; pre.onerror = function () { audioBad[ns] = 1; }; pre.src = ns; } }
    });
    au.addEventListener("timeupdate", function () { if (mode === "audio" && au.duration) segFill(au.currentTime / au.duration); });
    au.addEventListener("ended", function () { if (mode === "audio" && playing) slideEnd(gen); });
    au.addEventListener("error", function () {
      if (!curSrc || !au.getAttribute("src")) return;
      if (!audioBad[curSrc]) { audioBad[curSrc] = 1; astat(lid).fail++; }
      if (mode === "audio" && playing) fallback(gen);
    });

    $("lsGo").onclick = function () { begin(resumeAt || i); };
    if ($("lsFrom0")) $("lsFrom0").onclick = function () { begin(0); };
    $("lsPlay").onclick = toggle;
    $("lsRep").onclick = function () { if (!started) { $("lsStart").hidden = true; $("lsMain").hidden = false; } speak(); };
    $("lsPrev").onclick = function () { go(i - 1, started); };
    $("lsNext").onclick = function () { go(i + 1, started); };
    segEls.forEach(function (s) { s.onclick = function () { if (eatClick) { eatClick = false; return; } jumpTo(+s.dataset.k); }; });
    $("lsSkip").onclick = toCheck;
    $("lsDone").onclick = function () { if (i === N - 1) { ls.done = 1; save(); } toCheck(); };
    $("lsRestart").onclick = function () { $("lsStart").hidden = true; $("lsMain").hidden = false; go(0, true); };
    $("lsSpeed").onclick = function () { pf.speed = SPEEDS[(SPEEDS.indexOf(pf.speed) + 1) % SPEEDS.length] || 1; save(); if (mode === "audio") au.playbackRate = pf.speed; ui(); };
    $("lsSubs").onclick = function () { pf.subs = pf.subs ? 0 : 1; save(); bub.classList.toggle("nosubs", !pf.subs); ui(); };
    $("lsAuto").onclick = function () { pf.auto = pf.auto ? 0 : 1; save(); if (!pf.auto) clearTimeout(advT); else if (ended && i < N - 1) advT = later(function () { go(i + 1, true); }, 600); ui(); };
    if ($("lsTts")) $("lsTts").onclick = function () { pf.tts = pf.tts ? 0 : 1; save(); if (playing || ended) speak(); else ui(); };
    // клавиатура: пробел — пауза/play, ← → — слайды, ↑ ↓ — громкость, M — без звука, Esc — закрыть список тем
    listen(document, "keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      if (navOpen) { if (e.key === "Escape") { e.preventDefault(); closeNav(); } return; }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault(); var d = e.key === "ArrowUp" ? 0.1 : -0.1;
        if (pf.mute && d < 0) { pf.vol = Math.max(0, Math.round((pf.vol + d) * 20) / 20); save(); volUI(); } else setVol(pf.vol + d, true);
        return;
      }
      if (e.code === "KeyM" || /^[mMьЬ]$/.test(e.key)) { e.preventDefault(); if (!e.repeat) toggleMute(); return; }
      if (e.key === " " || e.key === "Spacebar") { e.preventDefault(); if (!e.repeat) toggle(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); if (!started) begin(i); else go(i + 1, true); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); if (started) go(i - 1, true); }
    });
    listen(document, "keyup", function (e) { if (e.key === " " || e.key === "Spacebar") e.preventDefault(); });   // пробел не «нажимает» кнопку в фокусе второй раз

    i = opt.start != null ? i : (resumeAt || 0);
    volUI(); navLayout();
    draw();
    later(function () { navScroll(false); }, 50);
    window.addEventListener("load", pad, { once: true });
    if (opt.autoplay) begin(i);
  }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; }

  // список всех уроков (кнопка «🎧 Уроки» на главной)
  function lessonsList() {
    cur = "~lessons";
    var h = '<div class="topbar"><button class="back" id="back" type="button" aria-label="В меню">← Меню</button><div class="tb-title"><span class="tb-ico">🎧</span><span class="tb-name">Уроки ' + esc(narr().name ? "с " + narr().name.replace(/а$/, "ой") : "") + "</span></div></div>" +
      '<p class="qsub center ls-listhint">Оглавление курса: нажми на тему — откроются её подтемы. Нажми на подтему — ' + esc(narr().name || "рассказчик") + " расскажет.</p>";
    h += navHTML(null, -1, true);
    screen(h, "inlvl cnpage");
    var nav = app.querySelector(".cn"); if (nav) bindNav(nav, {});
  }

  // ================= ГОЛОС ВОПРОСОВ: рассказчица (GAME.narrator) озвучивает вопрос проверки =================
  // Текст для уха: window.QVOICE (или GAME.qvoice) = { "<точный текст вопроса>": "фраза", __right: [...], __wrong: [...] }.
  //   Ключ шага (qvKey): st.voice || st.q; «Куда отнести?» — "Куда отнести: <имя> → <корзина> | <корзина> …"; «Собери уравнение» — его q (GAME.eq.q).
  //   Нет ключа в QVOICE — читается сам текст вопроса (очищенный).
  // Аудио: GAME.qaudioBase (по умолчанию audioBase + "q/") + fnv1a32(ключ) + ".mp3"; реакции — ключи "__right:N" / "__wrong:N".
  //   Нет файла → голос браузера (ru-RU); нет и его — только текст в облачке. Громкость/«без звука» — общие с уроком (P.lp.vol / P.lp.mute).
  function fnv1a(s) {
    s = String(s); var b;
    if (window.TextEncoder) b = new TextEncoder().encode(s);
    else { var u = unescape(encodeURIComponent(s)); b = []; for (var j = 0; j < u.length; j++) b.push(u.charCodeAt(j)); }
    var h = 0x811c9dc5;
    for (var i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }
  function qvDict() { return G.qvoice || window.QVOICE || {}; }
  function qvKey(st) {
    if (!st) return "";
    if (st.voice) return st.voice;
    if (st.t === "sort") return "Куда отнести: " + ((st.item && st.item.name) || "") + " → " + (st.bins || []).join(" | ");
    if (st.t === "eq") return st.q || (G.eq && G.eq.q) || "Собери уравнение";
    return st.q || "";
  }
  // текст для уха без словаря: без скобок, формул и пропусков
  function earText(t) {
    return plain(t).replace(/_{2,}/g, "пропуск").replace(/CO₂/g, "углекислый газ").replace(/O₂/g, "кислород").replace(/H₂O/g, "вода")
      .replace(/\([^)]*\)/g, "").replace(/→/g, ", ").replace(/\s+/g, " ").trim();
  }
  function qvText(key, st) {
    var d = qvDict(), v = d[key];
    if (typeof v === "string" && v) return v;
    if (st && st.t === "sort") return earText(((st.item && st.item.name) || "") + ". Куда отнести?");
    return earText(key);
  }
  function qvSrc(key) {
    var b = G.qaudioBase != null ? G.qaudioBase : (typeof G.audioBase === "string" ? G.audioBase : "audio/") + "q/";
    if (typeof b === "function") return b(key, fnv1a(key));
    return b + fnv1a(key) + ".mp3" + (BUILD ? "?v=" + BUILD : "");
  }
  // один общий <audio> на всю проверку: новый звук стартует, только когда старый затих (~120 мс)
  var QV = (function () {
    var au = null, gen = 0, fadeIv = 0, bad = {}, okN = 0, failN = 0, curSrc = "", failedG = -1, onTalk = null, talking = false;
    var touched = false;
    ["pointerdown", "keydown", "touchstart"].forEach(function (ev) { document.addEventListener(ev, function () { touched = true; }, true); });
    function canAuto() { var ua = navigator.userActivation; return touched || !!(ua && ua.hasBeenActive); }
    function setTalk(on) { talking = !!on; if (onTalk) try { onTalk(talking); } catch (e) {} }
    function setV(v) { try { au.volume = Math.max(0, Math.min(1, v)); } catch (e) {} }
    function ramp(to, ms, done) {
      clearInterval(fadeIv); fadeIv = 0;
      var from = au.volume, t0 = Date.now();
      if (!(ms > 0) || Math.abs(to - from) < 0.01) { setV(to); if (done) done(); return; }
      fadeIv = setInterval(function () {
        var q = Math.min(1, (Date.now() - t0) / ms); setV(from + (to - from) * q);
        if (q >= 1) { clearInterval(fadeIv); fadeIv = 0; if (done) done(); }
      }, 12);
    }
    function el() {
      if (au) return au;
      au = new Audio(); au.preload = "auto";
      au.addEventListener("playing", function () { if (au._g === gen) { okN++; setTalk(true); } });
      au.addEventListener("ended", function () { if (au._g === gen) setTalk(false); });
      au.addEventListener("error", function () { if (au._g === gen && au.getAttribute("src") === curSrc) fail(gen); });
      return au;
    }
    function missing(src) { return !!bad[src] || (failN >= 3 && !okN); }
    // заглушить текущее: <audio> — затухание и пауза, голос браузера — сразу; cb — когда тихо
    function hush(cb, ms) {
      if (HAS_TTS) { try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); } catch (e) {} }
      if (!au || au.paused) { if (cb) cb(); return; }
      ramp(0, ms == null ? 120 : ms, function () { try { au.pause(); } catch (e) {} if (cb) cb(); });
    }
    function stop(ms) { gen++; setTalk(false); hush(null, ms); }
    function fail(g) {
      if (g !== gen || failedG === g) return; failedG = g;
      if (curSrc && !bad[curSrc]) { bad[curSrc] = 1; failN++; }
      try { au.pause(); } catch (e) {}
      tts(g, au && au._t);
    }
    function tts(g, text) {
      if (g !== gen) return;
      var v = sndVol();
      if (!HAS_TTS || !text || !v) { setTalk(false); return; }
      var all = []; try { all = speechSynthesis.getVoices() || []; } catch (e) {}
      var voice = pickVoice();
      if (all.length && !voice) { setTalk(false); return; }   // русского голоса нет — только текст
      try { speechSynthesis.cancel(); } catch (e) {}
      var parts = chunks(text), k = 0;
      (function next() {
        if (g !== gen) return;
        if (k >= parts.length) { setTalk(false); return; }
        var u = new SpeechSynthesisUtterance(parts[k++]); u.lang = "ru-RU"; if (voice) try { u.voice = voice; } catch (e) {} u.rate = 1; u.pitch = 1.08; u.volume = sndVol();
        u.onend = function () { if (g === gen) next(); };
        u.onerror = function () { if (g === gen) setTalk(false); };
        setTalk(true);
        try { speechSynthesis.speak(u); } catch (e) { setTalk(false); }
      })();
    }
    // сказать фразу: key — ключ аудио, text — что читать голосом браузера, если файла нет
    function say(key, text) {
      stop();
      var g = gen;
      if (!sndVol()) return false;
      var src = qvSrc(key), a = el();
      hush(function () {
        if (g !== gen) return;
        if (missing(src)) return tts(g, text);
        curSrc = src; a._g = g; a._t = text;
        if (a.getAttribute("src") !== src) a.setAttribute("src", src); else { try { a.currentTime = 0; } catch (e) {} }
        a.muted = false; setV(0);
        var p; try { p = a.play(); } catch (e) { p = null; }
        if (p && p.then) p.then(function () { if (g === gen) ramp(sndVol(), 60); }, function (e) {
          if (g !== gen) return;
          if (e && e.name === "NotAllowedError") { setTalk(false); return; }   // браузер не дал играть без касания — ждём «Повторить»
          if (e && e.name === "AbortError") return;
          fail(g);
        });
        else ramp(sndVol(), 60);
      });
      return true;
    }
    function applyVol() {
      if (!au) return;
      if (!sndVol()) { stop(80); return; }
      if (!au.paused && !fadeIv) setV(sndVol());
    }
    document.addEventListener("visibilitychange", function () { if (document.hidden) stop(0); });
    window.addEventListener("pagehide", function () { stop(0); });
    return { say: say, stop: stop, canAuto: canAuto, applyVol: applyVol, talk: function (f) { onTalk = f; if (!f) talking = false; }, isTalking: function () { return talking; } };
  })();

  // громкость в шапке проверки: 🔊/🔇, по тапу — ползунок (те же настройки, что в уроке)
  function qvVolUI(bar) {
    if (!bar || bar.querySelector(".tb-snd")) return;
    var pf = lpref();
    var cnt = bar.querySelector(".tb-count");
    var b = document.createElement("button");
    b.type = "button"; b.className = "tb-snd"; b.id = "tbSnd"; b.setAttribute("aria-haspopup", "true"); b.setAttribute("aria-expanded", "false");
    bar.insertBefore(b, cnt || null);
    var pop = document.createElement("div");
    pop.className = "qv-pop"; pop.id = "qvPop"; pop.hidden = true;
    pop.innerHTML = '<div class="ls-vol" role="group" aria-label="Громкость голоса"><button class="lv-mute" type="button"></button>' +
      '<input class="lv-rng" type="range" min="0" max="100" step="5" aria-label="Громкость"><span class="lv-val"></span></div>';
    bar.appendChild(pop);
    var m = pop.querySelector(".lv-mute"), r = pop.querySelector(".lv-rng"), val = pop.querySelector(".lv-val"), box = pop.querySelector(".ls-vol");
    function ui() {
      var v = Math.round(pf.vol * 100), off = pf.mute || v === 0;
      var ic = off ? "🔇" : v < 40 ? "🔈" : v < 75 ? "🔉" : "🔊";
      b.textContent = ic; m.textContent = ic;
      b.setAttribute("aria-label", "Звук: " + (off ? "выключен" : v + "%") + ". Нажми, чтобы настроить");
      b.classList.toggle("off", off);
      m.setAttribute("aria-pressed", pf.mute ? "true" : "false"); m.setAttribute("aria-label", pf.mute ? "Включить звук" : "Выключить звук");
      if (+r.value !== v) r.value = v;
      r.style.setProperty("--p", v + "%"); r.setAttribute("aria-valuetext", pf.mute ? "без звука" : v + "%");
      val.textContent = pf.mute ? "выкл" : v + "%";
      box.classList.toggle("muted", off);
    }
    function setVol(v, keep) { pf.vol = Math.max(0, Math.min(1, Math.round(v * 20) / 20)); if (pf.vol > 0) pf.mute = 0; if (keep) save(); QV.applyVol(); ui(); }
    function openP(on) {
      pop.hidden = !on; b.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) try { r.focus({ preventScroll: true }); } catch (e) {}
    }
    b.onclick = function (e) { e.stopPropagation(); openP(pop.hidden); };
    m.onclick = function (e) {
      e.stopPropagation();
      var wasOff = pf.mute || pf.vol === 0;
      if (wasOff) { pf.mute = 0; if (pf.vol === 0) pf.vol = 0.6; } else pf.mute = 1;
      save(); QV.applyVol(); ui();
      if (wasOff && Engine._qvRepeat) Engine._qvRepeat();   // звук включили — сразу повторим вопрос
    };
    r.addEventListener("input", function () { setVol(+r.value / 100, false); });
    r.addEventListener("change", function () { setVol(+r.value / 100, true); });
    listen(document, "pointerdown", function (e) { if (!pop.hidden && !pop.contains(e.target) && e.target !== b) openP(false); }, true);
    listen(document, "keydown", function (e) { if (e.key === "Escape" && !pop.hidden) { openP(false); try { b.focus(); } catch (er) {} } });
    ui();
  }

  // рассказчица у вопроса: аватар + облачко (карточка вопроса) + «🔊 Повторить вопрос»
  function qvStep(st, body, l) {
    var card = body.querySelector(".qcard, .sortcard"); if (!card) return null;
    var key = qvKey(st), text = qvText(key, st);
    var hasNarr = !!narrSrc("talk");
    var pose0 = st.t === "find" ? "point" : "talk";
    var wrap = document.createElement("div");
    wrap.className = "qv" + (hasNarr ? "" : " no-fl");
    card.parentNode.insertBefore(wrap, card);
    if (hasNarr) wrap.insertAdjacentHTML("beforeend", '<button class="qv-fl" type="button" aria-label="' + esc((narr().name || "Рассказчица") + ": повторить вопрос") + '">' +
      '<img src="' + esc(narrSrc(pose0)) + '" alt="" draggable="false"></button>');
    wrap.appendChild(card);
    card.classList.add("qv-bub");
    var kind = card.querySelector(".qkind");
    var head = document.createElement("div"); head.className = "qv-head";
    if (kind) { card.insertBefore(head, kind); head.appendChild(kind); } else card.insertBefore(head, card.firstChild);
    head.insertAdjacentHTML("beforeend", '<button class="qv-rep" type="button" aria-label="Повторить вопрос"><span class="qv-ic" aria-hidden="true">🔊</span><span class="qv-l1">Повторить</span><span class="qv-l2"> вопрос</span></button>');
    card.setAttribute("aria-live", "off");
    var img = wrap.querySelector(".qv-fl img"), rep = head.querySelector(".qv-rep");
    function pose(p) { var s = narrSrc(p); if (img && s && img.getAttribute("src") !== s) img.setAttribute("src", s); }
    QV.talk(function (on) { wrap.classList.toggle("talking", on); rep.classList.toggle("on", on); });
    function play() { if (!sndVol()) { var tb = document.getElementById("tbSnd"); if (tb) flash(tb, "popin", 450); return; } QV.say(key, text); }
    rep.onclick = function (e) { e.stopPropagation(); play(); };
    var fl = wrap.querySelector(".qv-fl"); if (fl) fl.onclick = function (e) { e.stopPropagation(); play(); };
    Engine._qvRepeat = play;
    offs.push(function () { QV.talk(null); QV.stop(); Engine._qvRepeat = null; });   // переход к другому шагу/экрану — старый звук мягко глохнет
    if (QV.canAuto() && sndVol()) later(play, RM ? 60 : 280);
    return {
      // после ответа: поза и короткая реакция (не мешает панели пояснения — та живёт своим таймером)
      answer: function (ok) {
        pose(ok ? "happy" : "talk");
        if (!sndVol() || !QV.canAuto()) { QV.stop(); return; }
        var d = qvDict(), list = (ok ? d.__right : d.__wrong);
        if (!list || !list.length) list = ok ? PRAISE : ["Почти! Посмотри пояснение.", "Не совсем, давай разберём."];
        var n = Math.floor(Math.random() * list.length);
        QV.say((ok ? "__right:" : "__wrong:") + n, list[n]);
      }
    };
  }

  // ---------------- прохождение шагов ----------------
  function run(l, steps) {
    var i = 0, firstTry = 0, mistakes = [], streak = 0, lastPct = 0, retry = false;
    function step() {
      if (i >= steps.length) return finish();
      var st = steps[i];
      cur = l.id;
      screen(topbar(l, i, steps.length) + '<main class="step enter" id="body"></main>', "inlvl");
      var prog = document.getElementById("prog"), pct = Math.round(i / steps.length * 100);
      prog.style.width = lastPct + "%";
      requestAnimationFrame(function () { requestAnimationFrame(function () { prog.style.width = Math.max(pct, 2) + "%"; }); });
      lastPct = pct;
      var sk = document.getElementById("streak"); if (streak >= 3) sk.textContent = "🔥" + streak + " ";
      var answered = false, again = retry;
      retry = false;
      var api = {
        body: document.getElementById("body"), level: l,
        // ex (необяз.) — данные для пояснения: { chosen, chosenWhy, right, why, demo, verb }
        done: function (ok, info, label, explain, ex) {
          if (answered) return; answered = true;
          if (again) { if (ok === true) streak++; else streak = 0; }      // повтор после урока: не считаем ни «с первой попытки», ни новую ошибку
          else if (ok === true) { firstTry++; streak++; } else { streak = 0; mistakes.push(label || st.q || (st.item && st.item.name) || ""); }
          feedback(ok === true, info, explain, ex, st);
          if (qv) qv.answer(ok === true);
        },
        hint: function (bad, txt) { pill(txt, bad); }
      };
      if (again) pill("🎧 Урок прослушан — попробуй ещё раз!", false);
      var qv = null;
      qvVolUI(app.querySelector(".topbar"));
      (STEPS[st.t] || STEPS.mcq)(st, api);
      if (!answered) qv = qvStep(st, api.body, l);
    }
    function feedback(ok, info, explain, ex, st) {
      var el = sheetEl(), fired = false;
      function go() { if (fired) return; fired = true; i++; step(); }
      sheetNext = go;
      if (ok) {
        var why = ex && ex.why ? esc(ex.why) : "", body = why || info || "";
        var len = String(body).replace(/<[^>]*>/g, "").length;
        // время на чтение пояснения: ~60 мс на символ, от 3 до 9 с; без пояснения — 1.5 с
        // таймер ставится на паузу: кнопка ⏸, наведение мыши на панель, касание панели/экрана; «Дальше ▶» — переход. Автопереход можно выключить (запоминается)
        var ms = len ? Math.max(3000, Math.min(9000, len * 60)) : (explain ? 2200 : 1500), pf = lpref();
        if (pf.fbAuto == null) pf.fbAuto = 1;
        el.className = "sheet show good";
        el.innerHTML = '<div class="sh-in"><div class="sh-head"><span class="sh-ico">✔</span><span class="sh-ttl">' + (why ? "Верно!" : pick(PRAISE)) + "</span>" +
          '<button class="sh-auto" id="shAuto" type="button" title="Автопереход к следующему вопросу после верного ответа"></button></div>' +
          (body ? '<div class="sh-info">' + body + "</div>" : "") +
          '<div class="sh-ctl"><button class="sh-pp" id="shPP" type="button"></button>' +
          '<div class="sh-timer" aria-hidden="true"><i style="animation-duration:' + ms + 'ms"></i></div>' +
          '<button class="btn primary sh-next" id="shNext" type="button">Дальше ▶</button></div></div>';
        var rem = ms, t0 = 0, tmr = 0, runs = false, hard = false, soft = false;
        var pp = document.getElementById("shPP"), nb = document.getElementById("shNext"), ab = document.getElementById("shAuto");
        var tb = function () { return el.querySelector(".sh-timer i"); };
        var upd = function () {
          el.classList.toggle("paused", !runs); el.classList.toggle("noauto", !pf.fbAuto);
          // значок кнопки — только «ручная» пауза (наведение мыши лишь придерживает отсчёт)
          pp.textContent = hard ? "▶" : "⏸"; pp.setAttribute("aria-label", hard ? "Продолжить отсчёт" : "Пауза — не листать дальше");
          pp.hidden = !pf.fbAuto;
          ab.textContent = "⏩ Авто: " + (pf.fbAuto ? "вкл" : "выкл"); ab.setAttribute("aria-pressed", pf.fbAuto ? "true" : "false");
          var b2 = tb(); if (b2) b2.style.animationPlayState = runs ? "running" : "paused";
        };
        var startT = function () { if (!pf.fbAuto || fired || runs || hard || soft) return upd(); runs = true; t0 = Date.now(); clearTimeout(tmr); tmr = later(go, rem); upd(); };
        var pauseT = function (isHard) { if (isHard) hard = true; else soft = true; if (runs) { runs = false; clearTimeout(tmr); rem = Math.max(400, rem - (Date.now() - t0)); } upd(); };
        var resumeT = function (isHard) { if (isHard) hard = false; else soft = false; startT(); };
        var restartBar = function () { var o = tb(); if (!o) return; var n = o.cloneNode(true); n.style.animationDuration = ms + "ms"; o.parentNode.replaceChild(n, o); rem = ms; };
        pp.onclick = function (e) { e.stopPropagation(); if (!hard) pauseT(true); else resumeT(true); };
        nb.onclick = function (e) { e.stopPropagation(); go(); };
        ab.onclick = function (e) {
          e.stopPropagation(); pf.fbAuto = pf.fbAuto ? 0 : 1; save();
          if (pf.fbAuto) { hard = false; soft = false; restartBar(); startT(); } else { runs = false; clearTimeout(tmr); upd(); }
        };
        // мышь над панелью — отсчёт стоит, ушла — идёт дальше
        el.onpointerenter = function (e) { if (e.pointerType === "mouse") pauseT(false); };
        el.onpointerleave = function (e) { if (e.pointerType === "mouse") resumeT(false); };
        // касание панели (не кнопки) — пауза; по свободному месту НЕ листаем
        el.onpointerdown = function (e) { if (e.pointerType !== "mouse" && !(e.target.closest && e.target.closest("button"))) pauseT(true); };
        el.onclick = function (e) { if (!(e.target.closest && e.target.closest("button"))) pauseT(true); };
        // тап вне панели (по вопросу) — не жмёт варианты и тоже ставит на паузу
        later(function () {
          listen(document, "click", function (e) {
            if (fired || (e.target.closest && e.target.closest("#back, .zoom, #sheet, .tb-snd, .qv-pop"))) return;
            e.preventDefault(); e.stopPropagation(); pauseT(true);
          }, true);
        }, 60);
        offs.push(function () { clearTimeout(tmr); el.onpointerenter = el.onpointerleave = el.onpointerdown = el.onclick = null; });
        upd(); startT();
        try { if (!pf.fbAuto) nb.focus({ preventScroll: true }); } catch (e) {}
        var b = app.querySelector("#body"); if (b) b.classList.add("win");
        later(function () { revealAbove(app.querySelector(".ok, .hit-target, .slot.filled, #slot"), el); }, 80);
      } else {
        var lid = lessonFor(l, st), demo = ex && ex.demo, seekD = ex && (ex.seek || ex.demo);
        var lk = lid ? '<button class="linkbtn fb-lesson" id="fbLesson" type="button">🎧 Повторить это в уроке</button>' : "";
        if (ex && ex.right != null) {
          var rows = "";
          if (ex.chosen != null && ex.chosen !== "") rows += '<div class="fb-row no"><span class="fb-i">✘</span><div><small>' + esc(ex.verb || "Ты выбрал") + ":</small> <b>" + esc(ex.chosen) + "</b>" + (ex.chosenWhy ? " — " + esc(ex.chosenWhy) : "") + "</div></div>";
          rows += '<div class="fb-row yes"><span class="fb-i">✔</span><div><small>Правильно:</small> <b>' + esc(ex.right) + "</b>" + (ex.why ? " — " + esc(ex.why) : "") + "</div></div>";
          el.className = "sheet show bad";
          el.innerHTML = '<div class="sh-in"><div class="sh-head"><span class="sh-ico">✘</span>' + (ex.chosen ? "Не совсем так" : "Запомни правильный ответ") + "</div>" +
            '<div class="fb-body' + (demo ? " has-demo" : "") + '"><div class="fb-rows">' + rows + "</div>" + (demo ? demoHTML(demo) : "") + "</div>" +
            '<div class="fb-act"><button class="btn primary xl" id="gotit" type="button">Понятно ▶</button>' + lk + "</div></div>";
          if (demo) decorateDemo(el.querySelector(".fb-demo"), demo);
        } else {
          el.className = "sheet show bad";
          el.innerHTML = '<div class="sh-in"><div class="sh-head"><span class="sh-ico">✘</span>Запомни правильный ответ</div>' +
            (info ? '<div class="sh-info">' + info + "</div>" : "") +
            '<div class="fb-act"><button class="btn primary xl" id="gotit" type="button">Понятно ▶</button>' + lk + "</div></div>";
        }
        var gbtn = document.getElementById("gotit"); gbtn.onclick = go;
        var lb = document.getElementById("fbLesson");
        if (lb) lb.onclick = function () {
          var txt = [[ex && ex.right, 3], [seekD && seekD.part && partsOf(seekD.stage)[seekD.part] ? partsOf(seekD.stage)[seekD.part].name : "", 3], [st && (st.q || (st.item && st.item.name)), 1], [ex && ex.why, 1]];
          var at;
          if (lid === "?") { var fa = findAnywhere(seekD, txt); lid = fa[0]; at = fa[1]; } else at = findSlide(lessonOf(lid), seekD, txt);
          if (!lid) return;
          fired = true; sheetNext = null; hideSheet();
          lesson(lid, { start: at, autoplay: true, back: function () { retry = true; step(); } });
        };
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
        mistakes: mistakes, again: function () { want = "check"; open(l.id); }, confetti: n === 3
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
      '<div class="row2"><button class="btn ghost" id="again" type="button">↻ Ещё раз</button><button class="btn ' + (nx ? "ghost" : "primary") + '" id="menu" type="button">☰ Меню</button></div>' +
      (lessonOf(l.id) ? '<button class="btn ghost" id="relisten" type="button">🎧 Переслушать урок</button>' : "") + "</div>";
    screen(h, "inlvl");
    var rl = document.getElementById("relisten"); if (rl) rl.onclick = function () { lesson(l.id, { autoplay: true }); };
    document.getElementById("again").onclick = r.again;
    document.getElementById("menu").onclick = toMenu;
    var b = document.getElementById("nextlvl");
    // всегда меняем hash (replace — без новой записи в истории): иначе после прямой ссылки #уровень
    // в адресе оставался старый уровень и перезагрузка открывала не тот
    if (b) b.onclick = function () { if (location.hash === "#" + nx.id) open(nx.id); else location.replace("#" + nx.id); };
    app.querySelectorAll(".stars.big span").forEach(function (x, k) { x.style.animationDelay = (250 + k * 220) + "ms"; });
    if (r.confetti) confetti();
  }

  // ---------------- типы шагов ----------------
  var STEPS = {};
  function qcard(kind, q, extra) { return '<div class="qcard"><div class="qkind">' + kind + '</div><div class="prompt">' + q + "</div>" + (extra || "") + "</div>"; }

  STEPS.find = function (st, api) {
    var parts = partsOf(st.svg), targets = st.target || [];
    api.body.innerHTML = qcard("🔎 Найди на рисунке", esc(st.q)) + stageHTML(st.svg) + '<div class="findhint" id="fhint" hidden></div>';
    bindZoom(api.body);
    var svg = api.body.querySelector(".stage svg"), wrong = 0, over = false, firstBad = null, fh = api.body.querySelector("#fhint");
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
        focusPart(svg, tk, "ok");
        labels(svg, parts, [tk]);
        if (fh) fh.hidden = true;
        var fp = firstBad && parts[firstBad], seek = { stage: st.svg, part: tk };
        api.done(!wrong, "<b>" + esc(tp.name) + "</b> — " + esc(tp.fn), tp.name + " — " + tp.fn, true,
          wrong ? { verb: "Сначала ты нажал", chosen: fp ? fp.name : "", chosenWhy: fp ? firstSentence(fp.fn) + (st.wrong && st.wrong[firstBad] ? " " + st.wrong[firstBad] : "") : "", right: tp.name, why: st.why || tp.fn, seek: seek }
            : (st.why ? { why: st.why, seek: seek } : null));
      } else {
        wrong++; if (!firstBad) firstBad = k; focusPart(svg, k, "bad"); flash(el, "hit-bad", 500);
        if (fh && p) {   // что нажал и чем это отличается от нужного — остаётся под рисунком
          fh.hidden = false;
          fh.innerHTML = '<span class="fb-i">✘</span><div>Это <b>' + esc(p.name) + "</b> — " + esc(firstSentence(p.fn)) + (st.wrong && st.wrong[k] ? " " + esc(st.wrong[k]) : "") +
            (wrong >= 2 ? '<br><span class="fh-tip">✨ Нужная часть мигает на рисунке.</span>' : "") + "</div>";
          flash(fh, "popin", 400);
        }
        labels(svg, parts, [k]);
        (function (sv) { clearTimeout(sv._uf); sv._uf = setTimeout(function () { if (!over) { unfocus(sv); var lg = sv.querySelector(".labels"); if (lg) lg.innerHTML = ""; } }, 1600); })(svg);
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
        api.done(ok, ok ? why : "<b>" + esc(st.opts[st.a]) + "</b>" + (why ? "<br>" + why : ""), st.q + " → " + st.opts[st.a], !!st.why,
          ok ? { why: st.why, seek: st.demo } : { chosen: st.opts[k], chosenWhy: wrongWhy(st, st.opts[k]), right: st.opts[st.a], why: st.why, demo: st.demo });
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
        var why = st.why ? esc(st.why) : "", said = v ? "Правда" : "Ложь";
        api.done(ok, ok ? why : "<b>" + (st.a ? "Это правда." : "Это ложь.") + "</b>" + (why ? " " + why : ""), st.q + " — " + (st.a ? "правда" : "ложь"), !!st.why,
          ok ? { why: st.why, seek: st.demo } : { chosen: said, chosenWhy: wrongWhy(st, said) || wrongWhy(st, String(v)), right: st.a ? "Правда" : "Ложь", why: st.why || "", demo: st.demo });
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
    var tried = false, done = false, firstW = null;
    api.body.querySelectorAll(".chip").forEach(function (c) {
      c.onclick = function () {
        if (done || c.classList.contains("used")) return;
        var slot = document.getElementById("slot"), w = c.textContent;
        slot.textContent = w;
        if (w === st.a) {
          done = true; slot.className = "slot inl filled"; c.classList.add("ok");
          var full = String(st.q).replace("___", st.a);
          api.done(!tried, tried ? esc(full) : (st.why ? esc(st.why) : ""), full, !!st.why,
            tried ? { verb: "Ты вставил", chosen: firstW, chosenWhy: wrongWhy(st, firstW), right: st.a, why: st.why ? st.why + " (" + full + ")" : "«" + full + "»", demo: st.demo } : { why: st.why, seek: st.demo });
        } else {
          tried = true; if (firstW == null) firstW = w; slot.className = "slot inl no"; c.classList.add("used");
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
    left.forEach(function (x) { h += '<button type="button" class="mitem" data-side="L" data-k="' + x.k + '">' + shy(esc(x.t)) + "</button>"; });
    h += '</div><div class="col">';
    right.forEach(function (x) { h += '<button type="button" class="mitem" data-side="R" data-k="' + x.k + '">' + shy(esc(x.t)) + "</button>"; });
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
    bins.forEach(function (b, k) { h += '<button type="button" class="bin" data-k="' + k + '">' + shy(esc(b)) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var bb = api.body.querySelectorAll(".bin");
    bb.forEach(function (b) {
      b.onclick = function () {
        var ok = +b.dataset.k === it.bin;
        bb.forEach(function (x) { x.disabled = true; });
        if (bb[it.bin]) bb[it.bin].classList.add("ok"); if (!ok) b.classList.add("no");
        var why = it.why ? esc(it.why) : "", k = +b.dataset.k;
        api.done(ok, ok ? why : "<b>" + esc(it.name) + " — " + esc(bins[it.bin]) + "</b>" + (why ? "<br>" + why : ""), it.name + " — " + bins[it.bin], !!it.why,
          ok ? { why: it.why || st.why, seek: it.demo || st.demo } : { verb: "Ты отнёс в", chosen: bins[k], chosenWhy: wrongWhy(it, bins[k]) || wrongWhy(st, bins[k]), right: it.name + " → " + bins[it.bin], why: it.why || st.why, demo: it.demo || st.demo });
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
    keys.forEach(function (key) { var s = stage(key), pp = partsOf(key); if (s) h += '<section class="card csec"><h3>' + esc(s.title || "Схема") + "</h3>" + stageHTML(key) + legendHTML(pp, Object.keys(pp), false) + "</section>"; });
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
    progress: function () { return P; }, save: save, lesson: lesson, lessons: lessonsList, check: function (id) { startCheck(lvlById(id)); }, pill: pill, esc: esc, shuffle: shuffle, confetti: confetti,
    volume: sndVol, voice: { hash: fnv1a, key: qvKey, src: qvSrc, say: function (k, t) { return QV.say(k, t || qvText(k)); }, stop: function () { QV.stop(); } }
  };

  if (G.title) document.title = G.title + (G.subject ? " — " + G.subject : "");
  initScene();
  var start = decodeURIComponent(location.hash.replace("#", ""));
  if (start === "lessons" && hasLessons()) lessonsList();
  else if (start && lvlById(start)) open(start); else home();
})();
