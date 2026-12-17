/* Портал учебных игр: главная (предметы) → предмет (путь по темам) → тема (разделы-вкладки).
 * Данные: window.SUBJECTS / window.CURRICULUM (curriculum.js — программа), window.TOPIC_CONTENT (topics.js — что готово).
 * Страница вызывает Portal.home(), Portal.subject() или Portal.topic(). Без сборки и библиотек.
 * Прогресс сайта — localStorage "study_site_v1": { last: {t, part, at}, lastBy: {subj: t}, seen: {t: at}, done: {t: 1} };
 * звёзды темы берутся из localStorage её игры (TOPIC_CONTENT[t].storageKey, максимум maxStars). */
(function () {
  "use strict";
  var KEY = "study_site_v1";
  var SUBJ = window.SUBJECTS || {}, CUR = window.CURRICULUM || {}, TC = window.TOPIC_CONTENT || {};

  // разделы темы — одинаковые для всех тем (порядок = порядок вкладок)
  var SECS = [
    { id: "lesson", title: "Объяснение", emo: "🎧", btn: "Слушать объяснение", desc: "Тема по шагам — с картинками и голосом. Можно остановиться, вернуться и послушать ещё раз." },
    { id: "play", title: "Игра", emo: "🎮", btn: "Играть", desc: "Мини-игры по теме: проходи уровни в своём темпе, за каждый — звёзды." },
    { id: "quiz", title: "Проверка", emo: "✅", btn: "Проверить себя", desc: "Вопросы по всей теме. После каждого ответа — пояснение, почему так." },
    { id: "cheat", title: "Шпаргалка", emo: "📖", btn: "Открыть шпаргалку", desc: "Главное по теме на одной странице." },
    { id: "board", title: "Задачи для доски", emo: "📝", btn: "Решать", desc: "Задания, которые могут спросить у доски, — с разбором." },
    { id: "lab", title: "Опыт и практика", emo: "🔬", btn: "Открыть", desc: "Опыты, лабораторные и задачи из жизни." },
    { id: "soch", title: "К СОЧ / СОР", emo: "🎤", btn: "Готовиться", desc: "Билеты и вопросы для подготовки к суммативному оцениванию." }
  ];
  var SEC = {}; SECS.forEach(function (s) { SEC[s.id] = s; });

  // картинки предметов (img/subjects/cover-<x>.webp, ico-<x>.webp): по id, а если id другой — по названию предмета
  var ALIAS = [[/физ.*культ|физкульт/i, "pe"], [/биолог/i, "bio"], [/географ/i, "geo"], [/физик/i, "phys"], [/хими/i, "chem"],
    [/алгебр|математ/i, "alg"], [/геометр/i, "geom"], [/истори.*казах|казах.*истори/i, "hist"], [/истори/i, "whist"],
    [/казах|қазақ/i, "kaz"], [/литерат/i, "lit"], [/русск/i, "rus"], [/англ|english/i, "eng"], [/информ/i, "inf"],
    [/искусств|изо|рисов|художеств/i, "art"], [/музык/i, "music"]];
  var KNOWN = { bio: 1, geo: 1, phys: 1, chem: 1, alg: 1, geom: 1, hist: 1, whist: 1, lit: 1, rus: 1, kaz: 1, eng: 1, inf: 1, art: 1, music: 1, pe: 1 };
  function artKey(sid) {
    var S = SUBJ[sid] || {};
    for (var i = 0; i < ALIAS.length; i++) if (ALIAS[i][0].test(S.title || "")) return ALIAS[i][1];
    return KNOWN[sid] ? sid : "";
  }
  function coverOf(sid) { var S = SUBJ[sid] || {}, k = artKey(sid); return S.cover || (k ? "img/subjects/cover-" + k + ".webp" : ""); }
  function iconImg(sid) { var S = SUBJ[sid] || {}, k = artKey(sid); return S.iconImg || (k ? "img/subjects/ico-" + k + ".webp" : ""); }

  // ---------- утилиты ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function param(n) { var m = new RegExp("[?&]" + n + "=([^&#]*)").exec(location.search); return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : ""; }
  function norm(s) { return String(s || "").toLowerCase().replace(/ё/g, "е"); }
  function load() { try { var p = JSON.parse(localStorage.getItem(KEY)); if (p && typeof p === "object") return p; } catch (e) {} return {}; }
  var ST = load(); ST.seen = ST.seen || {}; ST.done = ST.done || {}; ST.lastBy = ST.lastBy || {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }
  function colors(sid) { var c = (SUBJ[sid] || {}).color; return c && c.length ? [c[0], c[1] || c[0]] : ["#7f98a8", "#4b6474"]; }
  function cvars(sid) { var c = colors(sid); return "--c1:" + c[0] + ";--c2:" + c[1]; }
  function sIcon(sid) { return (SUBJ[sid] || {}).icon || "📚"; }
  function sTitle(sid) { return (SUBJ[sid] || {}).title || sid; }

  // ---------- данные ----------
  function subjects() {
    var ids = Object.keys(SUBJ); Object.keys(CUR).forEach(function (k) { if (ids.indexOf(k) < 0) ids.push(k); });
    function ord(k) { var o = (SUBJ[k] || {}).order; return typeof o === "number" ? o : 99; }
    return ids.sort(function (a, b) { return ord(a) - ord(b); });
  }
  function sections(sid) { return (CUR[sid] || []).filter(function (s) { return s && s.topics; }); }
  function topicsOf(sid) {
    var out = [];
    sections(sid).forEach(function (sec) { sec.topics.forEach(function (t) { out.push({ t: t, sec: sec, sid: sid }); }); });
    return out;
  }
  function findTopic(tid) {
    var all = subjects();
    for (var i = 0; i < all.length; i++) { var l = topicsOf(all[i]); for (var j = 0; j < l.length; j++) if (l[j].t.id === tid) { l[j].i = j; l[j].list = l; return l[j]; } }
    return null;
  }
  function content(tid) { var c = TC[tid]; return c && c.status !== "soon" ? c : null; }
  function partsOf(tid) {
    var c = content(tid), out = [];
    if (!c || !c.parts) return out;
    SECS.forEach(function (s) {
      var p = c.parts[s.id]; if (!p) return;
      if (typeof p === "string") p = { href: p };
      out.push({ id: s.id, title: p.label || s.title, emo: p.emo || s.emo, desc: p.desc || s.desc, btn: p.btn || s.btn, href: p.href });
    });
    return out;
  }
  function prog(tid) {
    var c = content(tid), stars = 0, max = 0;
    if (c && c.storageKey) {
      max = c.maxStars || 0;
      try { var p = JSON.parse(localStorage.getItem(c.storageKey)); if (p && p.stars) for (var k in p.stars) stars += Math.min(3, +p.stars[k] || 0); } catch (e) {}
    }
    var pct = max ? Math.min(1, stars / max) : 0;
    return { stars: stars, max: max, pct: pct, done: !!ST.done[tid] || pct >= 0.8, started: stars > 0 || !!ST.seen[tid] };
  }
  function nowTopic(sid) { var l = topicsOf(sid); for (var i = 0; i < l.length; i++) if (l[i].t.now) return l[i]; return null; }
  function subjStat(sid) {
    var l = topicsOf(sid), done = 0, ready = 0, stars = 0;
    l.forEach(function (x) { var p = prog(x.t.id); if (content(x.t.id)) ready++; if (p.done) done++; stars += p.stars; });
    return { total: l.length, done: done, ready: ready, stars: stars };
  }
  function topicHref(tid, part) { return "topic.html?t=" + encodeURIComponent(tid) + (part ? "#" + part : ""); }
  function subjHref(sid) { return "subject.html?s=" + encodeURIComponent(sid); }
  function paras(t) { return [t.paras, t.pages].filter(Boolean).join(" · "); }
  function tem(n) { var a = n % 10, b = n % 100; return n + " " + (a === 1 && b !== 11 ? "темы" : "тем"); }   // «из 1 темы», «из 5 тем»
  function temN(n) { var a = n % 10, b = n % 100; return n + " " + (a === 1 && b !== 11 ? "тема" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "темы" : "тем"); }
  function qName(q) { return q ? q + " четверть" : ""; }

  // ---------- общие куски разметки ----------
  function scene() {
    var sc = document.querySelector(".scene");
    if (sc && !sc.innerHTML.trim()) sc.innerHTML = '<div class="sun"></div><div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div>' +
      '<svg class="hills" viewBox="0 0 1440 260" preserveAspectRatio="none"><path d="M0,120 C220,40 420,60 640,110 C860,160 1080,70 1440,90 L1440,260 L0,260Z" fill="#a8e57a"/>' +
      '<path d="M0,170 C260,110 520,190 780,160 C1040,130 1240,150 1440,130 L1440,260 L0,260Z" fill="#7fd05a"/><path d="M0,215 C300,185 640,230 960,205 C1180,190 1320,205 1440,195 L1440,260 L0,260Z" fill="#5dbb45"/></svg>';
  }
  // значок предмета: глянцевая картинка, а если её нет — эмодзи
  function sBadge(sid, cls) {
    var im = iconImg(sid);
    return '<span class="' + (cls || "pt-ico") + '">' + (im ? '<img src="' + esc(im) + '" alt="" onerror="this.parentNode.classList.add(\'noimg\');this.remove()">' : "") + '<i>' + sIcon(sid) + "</i></span>";
  }
  function secIco(s, big) {
    return '<span class="' + (big ? "sec-ico big" : "sec-ico") + '"><img src="img/subjects/ico-sec-' + esc(s.id) + '.webp" alt="" onerror="this.parentNode.classList.add(\'noimg\');this.remove()"><i>' + s.emo + "</i></span>";
  }
  function cover(src, cls, eager) { return src ? '<img class="' + (cls || "pt-cover") + '" src="' + esc(src) + '" alt=""' + (eager ? "" : ' loading="lazy"') + ' onerror="this.remove()">' : ""; }
  function bar(pct) { return '<span class="pt-bar"><i style="width:' + Math.round(pct * 100) + '%"></i></span>'; }
  function ring(pct, label) {
    var C = 2 * Math.PI * 30;
    return '<div class="pt-ring" title="Прогресс темы"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" class="ring-bg"/><circle cx="36" cy="36" r="30" class="ring-fg" stroke-dasharray="' +
      (C * pct).toFixed(1) + " " + C.toFixed(1) + '"/></svg><b>' + esc(label) + "</b></div>";
  }
  var CHEER = ["Немножко каждый день — и всё получится.", "Ошибаться можно: так и учатся.", "Выбирай, что интересно, — порядок не важен.",
    "Не спеши. Здесь нет таймеров и оценок.", "Каждая звёздочка — маленькая победа."];
  function cheer() { return CHEER[Math.floor(Date.now() / 864e5) % CHEER.length]; }
  function mount(h) { var app = $("app"); app.innerHTML = h; return app; }
  function foot() { return '<footer class="pt-foot glass">Прогресс сохраняется в этом браузере. Сделано для учёбы 💚</footer>'; }

  // ================= ГЛАВНАЯ: предметы =================
  function home() {
    scene();
    var ids = subjects();
    var h = '<header class="pt-hero glass">' + cover("img/subjects/cover-portal.webp", "pt-hero-img", 1) +
      '<div class="pt-hero-in"><div class="pt-kicker">7 класс · учимся играя</div><h1>Учебные игры</h1><p>' + esc(cheer()) + "</p></div></header>";

    // продолжить последнюю тему
    var L = ST.last && findTopic(ST.last.t);
    if (L) {
      var c = content(L.t.id), p = prog(L.t.id), pt = ST.last.part && SEC[ST.last.part];
      h += '<a class="pt-cont" href="' + esc(topicHref(L.t.id, ST.last.part)) + '" style="' + cvars(L.sid) + '">' + sBadge(L.sid, "pt-ico lg") +
        '<span class="pt-cont-t"><small>Продолжить · ' + esc(sTitle(L.sid)) + (pt ? " · " + esc(pt.title) : "") + "</small><b>" + esc(L.t.title) + "</b>" +
        (c && p.max ? '<span class="pt-meta">⭐ ' + p.stars + " из " + p.max + bar(p.pct) + "</span>" : "") + '</span><span class="pt-go">▶</span></a>';
    }

    // сейчас в школе
    var nows = ids.map(function (sid) { return nowTopic(sid); }).filter(Boolean);
    nows.sort(function (a, b) { return (content(b.t.id) ? 1 : 0) - (content(a.t.id) ? 1 : 0); });   // готовые — первыми
    if (nows.length) {
      h += '<section class="pt-now glass"><h2>📍 Сейчас в школе</h2><div class="pt-chips">';
      nows.forEach(function (x) {
        h += '<a class="pt-chip' + (content(x.t.id) ? " ready" : "") + '" href="' + esc(topicHref(x.t.id)) + '" style="' + cvars(x.sid) + '">' + sBadge(x.sid, "pt-ico sm") + "<span class=\"pc-t\"><b>" + esc(x.t.title) + "</b><small>" + esc(sTitle(x.sid)) + (content(x.t.id) ? " · можно играть ▶" : " · скоро") + "</small></span></a>";
      });
      h += "</div></section>";
    }

    h += '<h2 class="pt-h2">Предметы</h2><div class="pt-grid">';
    ids.forEach(function (sid, i) {
      var S = SUBJ[sid] || {}, st = subjStat(sid), nw = nowTopic(sid), lb = ST.lastBy[sid] && findTopic(ST.lastBy[sid]);
      h += '<div class="sc' + (st.ready ? "" : " sc-soon") + '" style="' + cvars(sid) + ";--d:" + i + '">' +
        '<a class="sc-link" href="' + esc(subjHref(sid)) + '" aria-label="' + esc(sTitle(sid)) + '"></a>' +
        '<div class="sc-pic">' + cover(coverOf(sid)) + (st.ready ? '<span class="sc-tag ok">🎮 готово тем: ' + st.ready + "</span>" : '<span class="sc-tag">скоро игры</span>') + "</div>" +
        sBadge(sid, "pt-ico sc-ico") +
        '<div class="sc-body"><b>' + esc(sTitle(sid)) + "</b>" + (S.book ? '<small class="sc-book">' + esc(S.book) + "</small>" : "") +
        (nw ? '<div class="sc-now">📍 Сейчас: ' + esc(nw.t.title) + "</div>" : "") +
        '<div class="pt-meta sc-meta"><span>' + (st.total ? "Пройдено " + st.done + " из " + tem(st.total) : "Темы скоро появятся") + (st.stars ? " · ⭐ " + st.stars : "") + "</span>" + bar(st.total ? st.done / st.total : 0) + "</div>" +
        (lb ? '<a class="sc-cont" href="' + esc(topicHref(lb.t.id)) + '">▶ Продолжить: ' + esc(lb.t.title) + "</a>" : "") + "</div></div>";
    });
    h += "</div>" + foot();
    mount(h);
  }

  // ================= ПРЕДМЕТ: путь по темам =================
  function subject() {
    scene();
    var sid = param("s") || location.hash.replace("#", "");
    if (!SUBJ[sid] && !CUR[sid]) { mount('<div class="pt-empty glass"><p>Такого предмета пока нет 🙂</p><a class="btn primary" href="./">← Все предметы</a></div>'); return; }
    document.title = sTitle(sid) + " · Учебные игры";
    document.documentElement.style.cssText += ";" + cvars(sid);
    var S = SUBJ[sid] || {}, st = subjStat(sid), secs = sections(sid);
    var h = '<div class="pt-bar-top glass"><a class="pt-back" href="./">← Предметы</a><span class="pt-crumb">' + sIcon(sid) + " " + esc(sTitle(sid)) + "</span></div>";
    h += '<header class="pt-shero" style="' + cvars(sid) + '">' + cover(coverOf(sid), "pt-shero-img", 1) + '<div class="pt-shero-in">' + sBadge(sid, "pt-ico lg") +
      "<div><h1>" + esc(sTitle(sid)) + "</h1>" + (S.book ? "<small>" + esc(S.book) + "</small>" : "") +
      '<div class="pt-meta light">Пройдено ' + st.done + " из " + tem(st.total) + bar(st.total ? st.done / st.total : 0) + "</div></div></div></header>";

    var qs = []; secs.forEach(function (s) { if (s.quarter && qs.indexOf(s.quarter) < 0) qs.push(s.quarter); }); qs.sort();
    h += '<div class="pt-tools glass"><label class="pt-search"><span>🔍</span><input id="q" type="search" placeholder="Найти тему или §…" autocomplete="off"></label>' +
      (qs.length > 1 ? '<div class="pt-qf" id="qf"><button type="button" class="on" data-q="">Все</button>' + qs.map(function (q) { return '<button type="button" data-q="' + q + '">' + q + " четв.</button>"; }).join("") + "</div>" : "") +
      '<div class="pt-legend"><span><i class="lg-ready"></i>готово</span><span><i class="lg-now"></i>сейчас в школе</span><span><i class="lg-soon"></i>скоро</span></div></div>';

    var n = 0, ZZ = [0, 0.5, 1, 0.5];
    h += '<div id="path">';
    // длинный предмет: разделы свёрнуты, открыты только те, где «сейчас», готовые, начатые или пройденные темы (поиск и фильтр раскрывают всё)
    var many = topicsOf(sid).length > 14;
    secs.forEach(function (sec) {
      var open = !many || sec.topics.some(function (t) { var pp = prog(t.id); return t.now || content(t.id) || pp.started || pp.done; });
      var nd = sec.topics.filter(function (t) { return prog(t.id).done; }).length;
      h += '<section class="pt-sec' + (open ? "" : " closed") + '" data-q="' + esc(sec.quarter || "") + '"><h2 class="pt-sech"><button type="button" class="pt-fold" aria-expanded="' + open + '">' +
        (sec.quarter ? '<span class="pt-q">' + esc(qName(sec.quarter)) + "</span>" : "") + "<span>" + esc(sec.title) + '</span><span class="pt-cnt">' + (nd ? nd + " из " : "") + temN(sec.topics.length) + '</span><span class="pt-arr">▾</span></button></h2><div class="trail">';
      sec.topics.forEach(function (t) {
        var c = content(t.id), p = prog(t.id), cls = c ? "ready" : "soon";
        if (t.now) cls += " now"; if (p.done) cls += " done";
        var dot = p.done ? "✓" : c ? (c.icon || sIcon(sid)) : String(n + 1);
        h += '<a class="tn2 ' + cls + '" href="' + esc(topicHref(t.id)) + '" style="--x:' + ZZ[(n++) % 4] + '" data-s="' + esc(norm(t.title + " " + (t.paras || "") + " " + sec.title)) + '">' +
          '<span class="tn2-dot">' + dot + "</span>" +
          '<span class="tn2-card"><b>' + esc(t.title) + "</b><small>" + esc(paras(t)) + "</small>" +
          '<span class="tn2-tags">' + (t.now ? '<em class="tg-now">📍 сейчас в школе</em>' : "") + (c ? (p.max ? '<em class="tg-ok">⭐ ' + p.stars + "/" + p.max + "</em>" : "") + '<em class="tg-go">Открыть ▶</em>' : '<em class="tg-soon">🌱 скоро</em>') + "</span></span></a>";
      });
      h += "</div></section>";
    });
    h += '</div><p class="pt-empty glass" id="none" hidden>Ничего не нашлось. Попробуй другое слово 🙂</p>';
    if (!secs.length) h += '<p class="pt-empty glass">Темы этого предмета скоро появятся 🌱</p>';
    h += foot();
    mount(h);

    var qv = "", fq = "";
    function filter() {
      var any = false, words = norm(qv).split(/\s+/).filter(Boolean);
      document.querySelectorAll(".pt-sec").forEach(function (s) {
        var vis = 0, qok = !fq || s.getAttribute("data-q") === fq;
        s.querySelectorAll(".tn2").forEach(function (a) {
          var ok = qok && words.every(function (w) { return a.getAttribute("data-s").indexOf(w) >= 0; });
          a.hidden = !ok; if (ok) vis++;
        });
        s.hidden = !vis; if (vis) any = true;
        s.classList.toggle("filtering", !!(words.length || fq));
      });
      $("none").hidden = any || !secs.length;
    }
    $("q").oninput = function () { qv = this.value; filter(); };
    $("path").onclick = function (e) {
      var b = e.target.closest(".pt-fold"); if (!b) return;
      var s = b.closest(".pt-sec"), cl = s.classList.toggle("closed"); b.setAttribute("aria-expanded", !cl);
    };
    var qf = $("qf"); if (qf) qf.onclick = function (e) {
      var b = e.target.closest("button"); if (!b) return;
      fq = b.getAttribute("data-q"); qf.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); filter();
    };
    // показать «сейчас в школе» на экране
    var nowEl = document.querySelector(".tn2.now");
    if (nowEl && nowEl.getBoundingClientRect().bottom > window.innerHeight - 8) setTimeout(function () { nowEl.scrollIntoView({ block: "end", behavior: "smooth" }); }, 60);   // только довести до экрана: шапка предмета и поиск не уезжают
  }

  // ================= ТЕМА: разделы-вкладки =================
  function topic() {
    scene();
    var tid = param("t"), T = findTopic(tid);
    if (!T) { mount('<div class="pt-empty glass"><p>Такой темы пока нет 🙂</p><a class="btn primary" href="./">← Все предметы</a></div>'); return; }
    var sid = T.sid, t = T.t, c = content(tid), parts = partsOf(tid), p = prog(tid);
    document.title = t.title + " · " + sTitle(sid);
    document.documentElement.style.cssText += ";" + cvars(sid);
    ST.seen[tid] = Date.now();
    if (c) { ST.lastBy[sid] = tid; ST.last = { t: tid, part: (ST.last && ST.last.t === tid) ? ST.last.part : "", at: Date.now() }; }   // «Продолжить» — только готовые темы
    save();

    var h = '<div class="pt-bar-top glass"><a class="pt-back" href="' + esc(subjHref(sid)) + '">← ' + esc(sTitle(sid)) + '</a><span class="pt-crumb">' + esc(T.sec.title) + "</span></div>";
    h += '<header class="pt-thero" style="' + cvars(sid) + '">' + cover((c && c.cover) || coverOf(sid), "pt-shero-img", 1) +
      '<div class="pt-thero-in"><div class="pt-thero-txt"><div class="pt-kicker">' + sIcon(sid) + " " + esc(sTitle(sid)) + (T.sec.quarter ? " · " + esc(qName(T.sec.quarter)) : "") + "</div>" +
      "<h1>" + esc(t.title) + "</h1>" + (c && c.subtitle ? '<div class="pt-sub">«' + esc(c.subtitle) + "»</div>" : "") +
      '<div class="pt-tags">' + (paras(t) ? "<span>📘 " + esc(paras(t)) + "</span>" : "") + (t.now ? '<span class="now">📍 сейчас в школе</span>' : "") + (p.done ? '<span class="ok">✓ пройдено</span>' : "") + "</div></div>" +
      (c && p.max ? ring(p.pct, "⭐" + p.stars) : "") + "</div></header>";

    if (c && parts.length) {
      if (c.desc) h += '<p class="pt-desc glass">' + esc(c.desc) + "</p>";
      h += '<nav class="pt-tabs" id="tabs" role="tablist">' + parts.map(function (s) {
        return '<button type="button" role="tab" data-p="' + s.id + '">' + secIco(s) + "<span>" + esc(s.title) + "</span></button>";
      }).join("") + "</nav>";
      h += '<section class="pt-panel glass" id="panel" role="tabpanel"></section>';
      h += '<div class="pt-done glass"><label><input type="checkbox" id="done"' + (ST.done[tid] ? " checked" : "") + '> Я разобрался в этой теме ✓</label><small>Отметка только для тебя — чтобы видеть свой путь.</small></div>';
    } else {
      // тема ещё не готова — спокойная заглушка
      var readyHere = topicsOf(sid).filter(function (x) { return content(x.t.id); });
      h += '<section class="pt-panel pt-soon glass">' + secIco({ id: "soon", emo: "🌱" }, true) + "<h2>Эту тему мы ещё готовим</h2>" +
        "<p>Скоро здесь будут разделы:</p><div class=\"pt-will\">" + SECS.map(function (s) { return "<span>" + secIco(s) + esc(s.title) + "</span>"; }).join("") + "</div>" +
        (paras(t) ? "<p>А пока можно заглянуть в учебник: <b>" + esc(paras(t)) + "</b>" + ((SUBJ[sid] || {}).book ? " (" + esc(SUBJ[sid].book) + ")" : "") + ".</p>" : "") +
        (readyHere.length ? '<p>Уже готово по предмету:</p><div class="pt-chips">' + readyHere.map(function (x) { return '<a class="pt-chip ready" href="' + esc(topicHref(x.t.id)) + '" style="' + cvars(sid) + '">' + sBadge(sid, "pt-ico sm") + '<span class="pc-t"><b>' + esc(x.t.title) + "</b><small>можно играть ▶</small></span></a>"; }).join("") + "</div>"
          : '<p><a class="btn primary" href="./">Посмотреть готовые темы</a></p>') + "</section>";
    }

    // соседние темы
    var prev = T.list[T.i - 1], next = T.list[T.i + 1];
    h += '<nav class="pt-nb">' + (prev ? '<a class="btn ghost" href="' + esc(topicHref(prev.t.id)) + '"><small>← Предыдущая</small>' + esc(prev.t.title) + "</a>" : "<span></span>") +
      (next ? '<a class="btn ghost" href="' + esc(topicHref(next.t.id)) + '"><small>Следующая →</small>' + esc(next.t.title) + "</a>" : "<span></span>") + "</nav>";
    h += foot();
    mount(h);
    if (!(c && parts.length)) return;

    function show(pid) {
      var s = null; parts.forEach(function (x) { if (x.id === pid) s = x; }); s = s || parts[0];
      document.querySelectorAll("#tabs button").forEach(function (b) { var on = b.getAttribute("data-p") === s.id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); if (on && b.scrollIntoView && b.parentNode.scrollWidth > b.parentNode.clientWidth) b.parentNode.scrollLeft = b.offsetLeft - 16; });
      $("panel").innerHTML = '<div class="pp-head">' + secIco(s, true) + "<div><h2>" + esc(s.title) + "</h2><p>" + esc(s.desc) + "</p></div></div>" +
        '<a class="btn primary xl" id="go" href="' + esc(s.href) + '"><b>' + esc(s.btn) + " ▶</b></a>" +
        (s.id === "play" && p.max ? '<p class="pp-note">Сейчас у тебя ⭐ ' + p.stars + " из " + p.max + ". " + (p.stars ? "Можно продолжить с того же места." : "Начни с первого уровня — дальше само пойдёт.") + "</p>" : "");
      $("go").onclick = function () { ST.last = { t: tid, part: s.id, at: Date.now() }; save(); };
      try { history.replaceState(null, "", "#" + s.id); } catch (e) {}
    }
    $("tabs").onclick = function (e) { var b = e.target.closest("button"); if (b) show(b.getAttribute("data-p")); };
    $("done").onchange = function () { if (this.checked) ST.done[tid] = 1; else delete ST.done[tid]; save(); };
    show(location.hash.replace("#", "") || (ST.last && ST.last.t === tid && ST.last.part) || parts[0].id);
  }

  window.Portal = { home: home, subject: subject, topic: topic, data: { subjects: subjects, topicsOf: topicsOf, findTopic: findTopic, content: content, prog: prog, parts: partsOf, SECS: SECS } };
})();
