/* «Карта мира»: экраны, режимы, прогресс.
   Режимы: #look — смотреть; #play, #play-eu — угадай страну; #cap, #cap-eu — столицы; #list — шпаргалка.
   Прогресс: localStorage "geo_world_v1" = { open:{ISO:1}, cap:{ISO:1}, box:{ISO:n}, st:{"play-eu":{n,f}}, stars:{"play-eu":1..3} } */
(function () {
  "use strict";
  var W = window.WORLD, FACTS = window.FACTS || {}, IMGS = {}, Map = window.GeoMap;
  (window.CARD_IMG || []).forEach(function (i) { IMGS[i] = 1; });
  var KEY = "geo_world_v1";
  var CONTS = [
    { id: "eu", n: "Европа", ico: "🏰", g: ["#7c9cff", "#4b63d8"] },
    { id: "as", n: "Азия", ico: "🐉", g: ["#ffb156", "#e2702a"] },
    { id: "af", n: "Африка", ico: "🦁", g: ["#f5c84c", "#d18a1c"] },
    { id: "na", n: "Северная Америка", sn: "Сев. Америка", ico: "🦅", g: ["#6fd0a8", "#2f9a74"] },
    { id: "sa", n: "Южная Америка", sn: "Юж. Америка", ico: "🦜", g: ["#9be06a", "#4fa53a"] },
    { id: "oc", n: "Австралия и Океания", sn: "Океания", ico: "🦘", g: ["#ff8fa3", "#d9506d"] }
  ];
  var CN = {}; CONTS.forEach(function (c) { CN[c.id] = c; });
  var CS = W.countries, BY = {};
  CS.forEach(function (c) { BY[c.id] = c; });
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]; }); };
  var isWide = function () { return window.innerWidth >= 900; };

  /* ---------- прогресс ---------- */
  var S = load();
  function load() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    d = d && typeof d === "object" ? d : {};
    ["open", "cap", "box", "st", "stars"].forEach(function (k) { if (!d[k] || typeof d[k] !== "object") d[k] = {}; });
    d.v = 1; return d;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function members(cont) { return CS.filter(function (c) { return c.conts.indexOf(cont) >= 0; }); }
  function capMembers(cont) { return members(cont).filter(function (c) { return !c.noCapQ; }); }
  function pool(mode, cont) { return mode === "cap" ? capMembers(cont) : members(cont); }
  function doneMap(mode) { return mode === "cap" ? S.cap : S.open; }
  function count(mode, cont) { var L = pool(mode, cont), m = doneMap(mode); return { d: L.filter(function (c) { return m[c.id]; }).length, n: L.length }; }
  function hard(cont, mode) { var m = doneMap(mode); return pool(mode, cont).filter(function (c) { return m[c.id] && (S.box[(mode === "cap" ? "c:" : "") + c.id] | 0) === 0 && S.box.hasOwnProperty((mode === "cap" ? "c:" : "") + c.id); }); }
  function starsOf(k) { return Math.min(3, S.stars[k] | 0); }
  function totalStars() { var s = 0; for (var k in S.stars) s += Math.min(3, S.stars[k] | 0); return s; }
  function starStr(n, max) { var h = ""; for (var i = 0; i < (max || 3); i++) h += '<i class="' + (i < n ? "on" : "") + '">★</i>'; return '<span class="stars" aria-label="звёзд: ' + n + '">' + h + "</span>"; }
  function contOfMain(c) { return c.c; }
  function flag(c, cls) { return c.iso2 ? '<img class="' + (cls || "flag") + '" src="flags/' + c.iso2.toLowerCase() + '.svg" alt="Флаг: ' + esc(c.n) + '" loading="lazy" decoding="async">' : ""; }

  /* ---------- карта ---------- */
  var mapEl = $("map");
  Map.init(mapEl, { onTap: onMapTap });
  $("zin").onclick = function () { Map.zoomBy(1.8); };
  $("zout").onclick = function () { Map.zoomBy(1 / 1.8); };
  $("zfit").onclick = function () { fitCurrent(true); };

  var view = { scr: "home" }, sess = null;

  function setInsets() {
    var top = $("top").offsetHeight || 0, p = $("panel"), pr = p.hidden ? null : p.getBoundingClientRect();
    var o = { t: top + 8, r: 64, b: 10, l: 10 };
    if (pr && pr.height) {
      if (isWide() && !p.classList.contains("tip")) { if (pr.left < window.innerWidth / 2) o.l = pr.right + 8; else o.r = window.innerWidth - pr.left + 8; }
      else o.b = window.innerHeight - pr.top + 8;
    }
    if (!isWide()) o.r = getComputedStyle($("ctrls")).display === "none" ? 10 : 58;
    Map.setInsets(o);
  }
  function unionBox(ids) { var b = null; ids.forEach(function (i) { var v = W.cview[i]; b = b ? [Math.min(b[0], v[0]), Math.min(b[1], v[1]), Math.max(b[2], v[2]), Math.max(b[3], v[3])] : v.slice(); }); return b; }
  function fitCurrent(animate) {
    setInsets();
    if (view.cont) Map.fit(W.cview[view.cont], .03, animate, null, 1.35);
    else if (view.scr === "look" && !isWide()) { var kz = BY.KAZ; Map.fit([kz.lx - 900, W.world[1] + 300, kz.lx + 900, W.world[3] - 500], 0, animate); }
    else Map.fit(W.world, .01, animate);
  }

  /* ---------- маршруты ---------- */
  function route() {
    closeSheet(true);
    var h = location.hash.replace("#", "");
    var m = /^(play|cap|look)(?:-(\w\w))?(?:-(hard|rev))?$/.exec(h);
    if (h === "list") return showList();
    hidePage();
    if (m && m[1] === "look") return startLook(m[2]);
    if (m && m[2] && CN[m[2]]) return startGame(m[1], m[2], m[3]);
    if (m) return showPicker(m[1]);
    showHome();
  }
  window.addEventListener("hashchange", route);

  /* ---------- главная ---------- */
  function showHome() {
    view = { scr: "home" }; sess = null;
    Map.setTarget(null); Map.setCaps({}, {}); Map.setFar({}); Map.setOpen(S.open); Map.showLabels(true); Map.setMarks(false);
    var opened = CS.filter(function (c) { return S.open[c.id]; }).length, caps = CS.filter(function (c) { return S.cap[c.id]; }).length;
    $("top").innerHTML = '<a class="tb-back" href="../topic.html?t=geo-world" aria-label="К теме">←</a><div class="tb-ttl"><small>География</small><b>Карта мира</b></div>' +
      '<div class="tb-pill" title="Звёзды">★ ' + totalStars() + " / 36</div>";
    var pct = Math.round(opened / CS.length * 100);
    $("panel").className = "panel home";
    $("panel").hidden = false;
    $("panel").innerHTML =
      '<div class="hero"><div class="kicker">194 страны · 6 частей света</div><h1>Карта мира</h1>' +
      '<p class="lead">Под заплатками спрятаны страны. Угадывай — и заплатка слетает, а страна открывается вместе со своей историей.</p>' +
      '<div class="meter"><div class="mbar"><i style="width:' + pct + '%"></i></div><span>Открыто <b>' + opened + "</b> из " + CS.length + " · столиц <b>" + caps + "</b></span></div></div>" +
      '<div class="modes">' +
      mode("look", "🔭", "Смотреть", "Все страны открыты — нажми любую и узнай о ней") +
      mode("play", "🧩", "Угадай страну", "Выбери континент и снимай заплатки") +
      mode("cap", "⭐", "Столицы", "Сложный режим: столица каждой страны") +
      mode("list", "📋", "Шпаргалка", "Все страны и столицы списком") + "</div>";
    function mode(id, ico, t, s) { return '<a class="mode m-' + id + '" href="#' + id + '"><span class="mico">' + ico + '</span><span class="mtxt"><b>' + t + "</b><small>" + s + '</small></span><span class="go">›</span></a>'; }
    $("ctrls").hidden = false;
    requestAnimationFrame(function () { setInsets(); Map.fit(W.world, .01, false); });
  }

  /* ---------- выбор континента ---------- */
  function showPicker(mode) {
    view = { scr: "pick", mode: mode }; sess = null;
    Map.setTarget(null); Map.setCaps({}, {}); Map.setFar({});
    Map.setOpen(S.open); Map.showLabels(true); Map.setMarks(false);
    var cap = mode === "cap";
    $("top").innerHTML = '<a class="tb-back" href="#" aria-label="Назад">←</a><div class="tb-ttl"><small>Карта мира</small><b>' + (cap ? "Столицы" : "Угадай страну") + "</b></div>" +
      '<div class="tb-pill">★ ' + totalStars() + " / 36</div>";
    var h = '<p class="pick-lead">' + (cap ? "Страна уже открыта, на ней — звёздочка столицы. Выбери, как называется столица. Можно и наоборот: по столице угадать страну."
      : "Выбери часть света. Одна страна подсвечивается — выбери её название из четырёх. Угадал — заплатка слетает!") + "</p><div class=\"conts\">";
    CONTS.forEach(function (c) {
      var k = mode + "-" + c.id, ct = count(mode, c.id), hd = hard(c.id, mode).length, done = ct.d >= ct.n;
      h += '<div class="cont' + (done ? " done" : "") + '" style="--c1:' + c.g[0] + ";--c2:" + c.g[1] + '">' +
        '<a class="cmain" href="#' + k + '" data-c="' + c.id + '"><span class="cico">' + c.ico + '</span><span class="ctxt"><b>' + c.n + "</b>" +
        '<span class="cbar"><i style="width:' + Math.round(ct.d / ct.n * 100) + '%"></i></span><small>' + (done ? "Всё открыто! " : "") + ct.d + " из " + ct.n + "</small></span>" + starStr(starsOf(k)) + "</a>" +
        '<div class="cacts">' + (cap ? '<a class="chip" href="#cap-' + c.id + '-rev">Наоборот: по столице</a>' : "") +
        (hd ? '<a class="chip warm" href="#' + k + '-hard">Повторить трудные · ' + hd + "</a>" : "") +
        (ct.d ? '<button class="chip ghost reset" data-c="' + c.id + '">↺ Сбросить</button>' : "") + "</div></div>";
    });
    h += "</div>";
    $("panel").className = "panel pick";
    $("panel").hidden = false;
    $("panel").innerHTML = h;
    [].forEach.call($("panel").querySelectorAll(".reset"), function (b) {
      b.onclick = function () {
        var c = b.getAttribute("data-c"), box = b.parentNode;
        box.innerHTML = '<span class="ask">Сбросить «' + CN[c].n + '»' + (cap ? " (столицы)" : "") + '?</span><button class="chip warm" data-y>Да, заново</button><button class="chip ghost" data-n>Нет</button>';
        box.querySelector("[data-y]").onclick = function () { resetCont(mode, c); showPicker(mode); };
        box.querySelector("[data-n]").onclick = function () { showPicker(mode); };
      };
    });
    [].forEach.call($("panel").querySelectorAll(".cmain"), function (a) {
      a.addEventListener("pointerenter", function () { if (isWide()) { setInsets(); Map.fit(W.cview[a.getAttribute("data-c")], .04, true, null, 1.2); } });
    });
    requestAnimationFrame(function () { setInsets(); Map.fit(W.world, .01, true); });
  }
  function resetCont(mode, cont) {
    pool(mode, cont).forEach(function (c) {
      if (mode === "cap") { delete S.cap[c.id]; delete S.box["c:" + c.id]; }
      else { delete S.open[c.id]; delete S.box[c.id]; }
    });
    delete S.st[mode + "-" + cont]; delete S.stars[mode + "-" + cont];
    save();
  }

  /* ---------- режим «Смотреть» ---------- */
  function startLook(cont) {
    view = { scr: "look", cont: cont && CN[cont] ? cont : null }; sess = null;
    var all = {}; CS.forEach(function (c) { all[c.id] = 1; });
    Map.setTarget(null); Map.setFar({}); Map.setOpen(all); Map.showLabels(true); Map.setMarks(true); Map.setCapAll(false);
    var caps = {}; CS.forEach(function (c) { caps[c.id] = 1; });
    Map.setCaps(caps, {}, null);
    $("top").innerHTML = '<a class="tb-back" href="#" aria-label="Назад">←</a><div class="tb-ttl"><small>Карта мира</small><b>Смотреть</b></div>' +
      '<div class="tb-chips">' + CONTS.map(function (c) { return '<a class="tchip' + (view.cont === c.id ? " on" : "") + '" href="#look-' + c.id + '">' + c.ico + " " + (c.sn || c.n) + "</a>"; }).join("") + "</div>";
    $("panel").hidden = false;
    $("panel").className = "panel tip";
    $("panel").innerHTML = '<span>👆 Нажми на страну — откроется её карточка. Точки — столицы.' + (isWide() ? " Колёсико мыши — приблизить." : " Два пальца — приблизить.") + "</span>";
    requestAnimationFrame(function () { setInsets(); fitCurrent(true); });
  }

  /* ---------- игра ---------- */
  function startGame(mode, cont, sub) {
    var hardMode = sub === "hard", rev = sub === "rev";
    view = { scr: "game", mode: mode, cont: cont };
    var L = pool(mode, cont), dm = doneMap(mode);
    var queue;
    if (hardMode) queue = hard(cont, mode).map(function (c) { return c.id; });
    else {
      queue = L.filter(function (c) { return !dm[c.id]; }).map(function (c) {
        return { id: c.id, s: Math.log(c.area + 30) + Math.random() * 2.4 };   // сначала крупные — легче, но вперемешку
      }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.id; });
    }
    sess = { mode: mode, cont: cont, rev: rev, hard: hardMode, queue: queue, again: [], turn: 0, cur: null, firstAll: 0, asked: 0, total: L.length };
    var far = {}; CS.forEach(function (c) { if (c.conts.indexOf(cont) < 0) far[c.id] = 1; });
    Map.setFar(far); Map.setMarks(true); Map.setCapAll(mode === "cap");
    Map.showLabels(true);
    applyOpen();
    renderTop();
    $("panel").hidden = false;
    $("panel").className = "panel quiz";
    $("panel").innerHTML = "";
    if (!queue.length) { finish(true); return; }
    requestAnimationFrame(function () {
      next(true);
    });
  }
  function applyOpen() {
    var o = {};
    for (var k in S.open) o[k] = 1;
    if (sess && sess.mode === "cap") members(sess.cont).forEach(function (c) { o[c.id] = 1; });
    Map.setOpen(o);
    if (sess && sess.mode === "cap") {
      var show = {}; members(sess.cont).forEach(function (c) { if (!c.noCapQ) show[c.id] = 1; });
      Map.setCaps(show, S.cap, sess.cur ? sess.cur.id : null, sess.rev);
      Map.showLabels(true, sess.rev ? S.cap : null);   // «по столице»: названия стран — только уже угаданных
    } else Map.setCaps({}, {});
  }
  function renderTop() {
    var c = CN[sess.cont], ct = count(sess.mode, sess.cont), k = sess.mode + "-" + sess.cont;
    var ttl = sess.mode === "cap" ? (sess.rev ? "Страна по столице" : "Столицы") : "Угадай страну";
    if (sess.hard) ttl = "Повторяем трудные";
    $("top").innerHTML = '<a class="tb-back" href="#' + sess.mode + '" aria-label="К выбору континента">←</a><div class="tb-ttl"><small>' + ttl + "</small><b>" + c.ico + " " + esc(c.sn || c.n) + "</b></div>" +
      '<div class="tb-prog" title="Открыто"><span><b>' + ct.d + "</b> / " + ct.n + '</span><i><s style="width:' + Math.round(ct.d / ct.n * 100) + '%"></s></i></div>' + starStr(starsOf(k));
  }

  function pickNext() {
    var s = sess; s.turn++;
    for (var i = 0; i < s.again.length; i++) if (s.again[i].due <= s.turn) return { id: s.again.splice(i, 1)[0].id, review: true };
    if (s.queue.length) return { id: s.queue.shift(), review: s.hard };
    if (s.again.length) return { id: s.again.shift().id, review: true };
    return null;
  }
  function next(first) {
    var s = sess; if (!s) return;
    var p = pickNext();
    if (!p) { finish(); return; }
    var t = BY[p.id];
    s.cur = { id: t.id, review: p.review, wrong: 0, opts: options(t) };
    if (s.mode === "play") Map.setTarget(t.id); else Map.setTarget(null);
    applyOpen();
    renderQ();
    setInsets();
    var look = function () { if (sess !== s) return; if (s.mode === "cap") Map.ensurePoint(t.cx, t.cy); else Map.ensureVisible(t.id, 24); };
    if (first) { Map.fit(W.cview[s.cont], .03, true, null, 1.35); setTimeout(look, 1150); }
    else look();
  }
  function options(t) {
    var s = sess, byCap = s.mode === "cap" && !s.rev;
    var keyf = byCap ? function (c) { return c.cap; } : function (c) { return c.n; };
    var L = pool(s.mode, s.cont).filter(function (c) { return c.id !== t.id; });
    if (L.length < 6) L = L.concat(CS.filter(function (c) { return c.id !== t.id && L.indexOf(c) < 0 && c.conts.indexOf(s.cont) < 0 && !c.noCapQ; }).slice(0, 30));
    L.forEach(function (c) { c._s = (t.nb.indexOf(c.id) >= 0 ? 2.6 : 0) + (c.sub === t.sub ? 1.8 : 0) + Math.random() * 2.6; });
    L.sort(function (a, b) { return b._s - a._s; });
    var out = [t], seen = {}; seen[keyf(t)] = 1;
    for (var i = 0; i < L.length && out.length < 4; i++) { var k = keyf(L[i]); if (seen[k]) continue; seen[k] = 1; out.push(L[i]); }
    for (var j = out.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), x = out[j]; out[j] = out[r]; out[r] = x; }
    return out.map(function (c) { return { id: c.id, txt: keyf(c), off: false }; });
  }
  function renderQ() {
    var s = sess, t = BY[s.cur.id], q, sub;
    if (s.mode === "play") { q = s.cur.review ? "Ещё раз: какая это страна?" : "Какая это страна?"; sub = "Она светится на карте"; }
    else if (s.rev) { q = "<span class=\"hl\">" + esc(t.cap) + "</span> — столица какой страны?"; sub = "Звёздочка на карте — этот город"; }
    else { q = "Столица: <span class=\"hl\">" + esc(t.n) + "</span>"; sub = "Звёздочка на карте — это она"; }
    var h = '<div class="q"><div class="qhead"><div class="qt">' + q + '</div><div class="qs">' + sub + "</div></div><div class=\"opts\">";
    s.cur.opts.forEach(function (o, i) {
      h += '<button class="opt" data-n="' + i + '"><kbd>' + (i + 1) + "</kbd><span>" + esc(o.txt) + "</span></button>";
    });
    h += '</div><div class="msg" id="msg"></div></div>';
    $("panel").innerHTML = h;
    [].forEach.call($("panel").querySelectorAll(".opt"), function (b) { b.onclick = function () { answer(+b.getAttribute("data-n")); }; });
  }
  function answer(n) {
    var s = sess; if (!s || !s.cur || s.cur.done) return;
    var o = s.cur.opts[n]; if (!o || o.off) return;
    var t = BY[s.cur.id], bk = (s.mode === "cap" ? "c:" : "") + t.id;
    var btn = $("panel").querySelectorAll(".opt")[n];
    if (o.id === t.id) {
      s.cur.done = true;
      var firstTry = s.cur.wrong === 0;
      S.box[bk] = firstTry ? Math.min(4, (S.box[bk] | 0) + 1) : 0;
      if (!s.cur.review) {
        var st = S.st[s.mode + "-" + s.cont] || (S.st[s.mode + "-" + s.cont] = { n: 0, f: 0 });
        st.n++; if (firstTry) st.f++;
        if (s.mode === "cap") S.cap[t.id] = 1; else S.open[t.id] = 1;
      }
      if (!firstTry) s.again.push({ id: t.id, due: s.turn + 3 });
      save();
      btn.classList.add("ok");
      if (s.mode === "play") { if (!s.cur.review) Map.openOne(t.id, true); else Map.setTarget(null); }
      else { applyOpen(); Map.setCaps(capShow(), S.cap, t.id, true); }
      renderTop();
      setTimeout(function () { if (sess === s) win(t, firstTry); }, s.mode === "play" ? 650 : 350);
    } else {
      s.cur.wrong++; o.off = true; S.box[bk] = 0; save();
      btn.classList.add("off"); btn.disabled = true;
      var w = BY[o.id], note;
      if (s.mode === "play") { note = "Это не она. А " + w.n + " — вот где"; Map.flash(w.id, w.n); }
      else if (s.rev) { note = t.cap + " — не в стране " + w.n + " (там " + w.cap + ")"; }
      else { note = w.cap + " — столица страны " + w.n; }
      btn.insertAdjacentHTML("beforeend", '<small class="why">' + esc(note) + "</small>");
      var left = s.cur.opts.filter(function (x) { return !x.off; }).length;
      $("msg").innerHTML = left <= 2 ? "Осталось два варианта — у тебя получится!" : ["Почти! Попробуй ещё.", "Ничего страшного — выбери другой вариант.", "Не угадал — так запоминается лучше. Ещё раз!"][Math.random() * 3 | 0];
    }
  }
  function capShow() { var show = {}; members(sess.cont).forEach(function (c) { if (!c.noCapQ) show[c.id] = 1; }); return show; }

  function win(t, firstTry) {
    var s = sess, f = FACTS[t.id] || {};
    var fact = f.sight ? ["🏛", f.sight] : f.nature ? ["🌿", f.nature] : f.fun ? ["💡", f.fun] : null;
    var praise = firstTry ? ["Точно!", "Верно!", "Отлично!", "Так держать!", "Супер!"][Math.random() * 5 | 0] : "Есть! Запомним.";
    $("panel").innerHTML = '<div class="win">' +
      '<div class="wtop">' + flag(t) + '<div class="wname"><b>' + esc(t.n) + "</b><small>Столица: " + esc(t.cap) + '</small></div><span class="okb">' + praise + "</span></div>" +
      (fact ? '<p class="wfact"><span>' + fact[0] + "</span>" + esc(fact[1]) + "</p>" : "") +
      '<div class="wbtns"><button class="btn ghost" id="wmore">Подробнее</button><button class="btn primary" id="wnext">Дальше <span>▶</span></button></div></div>';
    $("wmore").onclick = function () { openCard(t.id); };
    $("wnext").onclick = function () { next(); };
    $("wnext").focus({ preventScroll: true });
  }

  function finish(already) {
    var s = sess, k = s.mode + "-" + s.cont, ct = count(s.mode, s.cont), c = CN[s.cont];
    Map.setTarget(null);
    var complete = ct.d >= ct.n, st = S.st[k] || { n: 0, f: 0 }, stars = 0;
    if (complete && !s.hard) {
      var acc = st.n ? st.f / st.n : 1;
      stars = acc >= .9 ? 3 : acc >= .7 ? 2 : 1;
      if (!already) { S.stars[k] = Math.max(S.stars[k] | 0, stars); save(); confetti(); }
      stars = starsOf(k);
    }
    renderTop();
    var hd = hard(s.cont, s.mode).length;
    var title = s.hard ? "Трудные повторили!" : complete ? (s.mode === "cap" ? "Все столицы: " : "Открыта вся часть света: ") + c.n + "!" : "Готово!";
    var txt = s.hard ? "Молодец — то, что не получалось, теперь получается." :
      complete ? (st.n ? "С первого раза: " + st.f + " из " + st.n + ". " : "") + (stars < 3 ? "Можно сбросить и пройти ещё раз на 3 звезды." : "Блестяще!") : "";
    $("panel").innerHTML = '<div class="fin"><div class="fbig">' + (complete ? "🎉" : "👍") + "</div><h2>" + esc(title) + "</h2>" +
      (complete && !s.hard ? '<div class="fstars">' + starStr(stars) + "</div>" : "") + "<p>" + esc(txt) + "</p>" +
      '<div class="wbtns col">' + (hd ? '<a class="btn primary" href="#' + k + '-hard">Повторить трудные · ' + hd + "</a>" : "") +
      '<a class="btn ' + (hd ? "ghost" : "primary") + '" href="#look-' + s.cont + '">Рассмотреть карту</a><a class="btn ghost" href="#' + s.mode + '">Другая часть света</a></div></div>';
    sess = Object.assign(s, { cur: null });
    setInsets(); Map.fit(W.cview[s.cont], .03, true);
  }

  /* ---------- нажатие на карту ---------- */
  var toastT = 0;
  function toast(t) {
    var el = $("toast"); if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove("on"); }, 2200);
  }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return n + " " + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c); }
  function onMapTap(id) {
    if (id && id.indexOf("T:") === 0) {
      var tr = null; W.terr.forEach(function (x) { if (x.id === id.slice(2)) tr = x; });
      if (tr && view.scr !== "home" && view.scr !== "pick") toast(tr.n + (tr.id === "ATA" ? " — ледяной материк, стран там нет" : " — не отдельная страна в этой игре"));
      return;
    }
    if (!id || !BY[id]) return;
    if (view.scr === "look") return openCard(id);
    if (view.scr === "game") {
      var open = sess && sess.mode === "cap" ? true : S.open[id];
      if (sess && sess.cur && !sess.cur.done && id === sess.cur.id) { pulseMsg("Это загаданная страна — выбери ответ внизу" + (isWide() ? " справа" : "")); return; }
      if (open && (!sess || BY[id].conts.indexOf(sess.cont) >= 0 || S.open[id])) openCard(id);
      return;
    }
    if (S.open[id]) openCard(id);
  }
  function pulseMsg(t) { var m = $("msg"); if (m) { m.textContent = t; m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop"); } }

  /* ---------- карточка страны ---------- */
  var lastFocus = null;
  function openCard(id) {
    var c = BY[id], f = FACTS[id] || {}, sh = $("sheet");
    lastFocus = document.activeElement;
    var rows = [["👘", "Наряд", f.dress], ["🏛", "Что посмотреть", f.sight], ["🍲", "Что попробовать", f.food], ["🎓", "Знаменитые люди", f.people], ["🦁", "Природа", f.nature], ["💡", "Интересно", f.fun]];
    var bb = c.bb, w = bb[2] - bb[0], h = bb[3] - bb[1], pad = Math.max(w, h) * .35 + 32;
    var vb = [bb[0] - pad, bb[1] - pad, w + 2 * pad, h + 2 * pad];
    if (vb[2] < 700) { vb[0] -= (700 - vb[2]) / 2; vb[2] = 700; }
    if (vb[3] < 420) { vb[1] -= (420 - vb[3]) / 2; vb[3] = 420; }
    var ar = vb[2] / vb[3]; if (ar < 1.7) { var nw = vb[3] * 1.7; vb[0] -= (nw - vb[2]) / 2; vb[2] = nw; } else { var nh = vb[2] / 1.7; vb[1] -= (nh - vb[3]) / 2; vb[3] = nh; }
    var u = vb[2] / 420;
    var mini = '<svg class="mini" viewBox="' + vb.map(function (v) { return v.toFixed(1); }).join(" ") + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect x="' + (vb[0] - 50) + '" y="' + (vb[1] - 50) + '" width="' + (vb[2] + 100) + '" height="' + (vb[3] + 100) + '" fill="url(#seaG)"/>' +
      '<path d="' + W.coast + '" class="mcoast" style="stroke-width:' + (6 * u) + 'px"/>' +
      c.nb.map(function (n) { return BY[n] || terrById(n) ? '<use href="#g-' + n + '" class="mnb" style="stroke-width:' + (1 * u) + 'px"/>' : ""; }).join("") +
      W.terr.filter(function (t) { return c.nb.indexOf(t.id) >= 0; }).map(function (t) { return '<path d="' + t.d + '" class="mnb" style="stroke-width:' + (1 * u) + 'px"/>'; }).join("") +
      '<use href="#g-' + id + '" class="mme k' + c.col + '" style="stroke-width:' + (1.6 * u) + 'px"/>' +
      (Math.max(w, h) < vb[2] / 14 ? '<circle cx="' + c.lx + '" cy="' + c.ly + '" r="' + (16 * u) + '" class="mring" style="stroke-width:' + (2.5 * u) + 'px"/>' : "") +
      (c.cx != null ? '<g transform="translate(' + c.cx + " " + c.cy + ") scale(" + u + ')"><use href="#star" x="-11" y="-11" width="22" height="22" class="cstar"/></g>' : "") + "</svg>";
    var img = IMGS[id] ? '<img class="cimg" src="img/cards/' + id + '.webp" alt="Рисунок: ' + esc(c.n) + '" decoding="async">' : "";
    sh.innerHTML = '<div class="sh-back" data-close></div><div class="card" role="dialog" aria-modal="true" aria-labelledby="cardT">' +
      '<button class="x" data-close aria-label="Закрыть">✕</button>' +
      '<div class="chead">' + mini + '<div class="cflag">' + flag(c, "bigflag") + "</div></div>" +
      '<div class="cbody"><h2 id="cardT">' + esc(c.n) + '</h2><div class="ccap">★ Столица: <b>' + esc(c.cap) + "</b>" + (c.capNote ? '<small>' + esc(c.capNote) + "</small>" : "") + "</div>" +
      '<div class="cconts">' + c.conts.map(function (k) { return '<span class="tag">' + CN[k].ico + " " + CN[k].n + "</span>"; }).join("") + "</div>" +
      img + '<ul class="facts">' + rows.filter(function (r) { return r[2]; }).map(function (r) { return "<li><span class=\"fi\">" + r[0] + "</span><div><b>" + r[1] + "</b>" + esc(r[2]) + "</div></li>"; }).join("") + "</ul>" +
      '<div class="cbtns">' + (view.scr === "look" ? '<button class="btn ghost" id="cshow">Показать на карте</button>' : "") + '<button class="btn primary" data-close>Понятно</button></div></div></div>';
    sh.hidden = false;
    requestAnimationFrame(function () { sh.classList.add("on"); });
    [].forEach.call(sh.querySelectorAll("[data-close]"), function (b) { b.onclick = function () { closeSheet(); }; });
    var cs = $("cshow"); if (cs) cs.onclick = function () { closeSheet(); setInsets(); Map.fit(c.bb, .25, true, 2.3); };
    sh.querySelector(".x").focus({ preventScroll: true });
  }
  function terrById(id) { for (var i = 0; i < W.terr.length; i++) if (W.terr[i].id === id) return W.terr[i]; return null; }
  function closeSheet(instant) {
    var sh = $("sheet"); if (sh.hidden) return;
    sh.classList.remove("on");
    var done = function () { sh.hidden = true; sh.innerHTML = ""; if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); };
    if (instant) done(); else setTimeout(done, 220);
  }

  /* ---------- шпаргалка ---------- */
  function showList() {
    view = { scr: "list" }; sess = null;
    var p = $("page");
    var h = '<div class="pg"><div class="pgtop"><a class="tb-back" href="#" aria-label="Назад">←</a><h1>Страны и столицы</h1></div>' +
      '<div class="pgtabs">' + CONTS.map(function (c) { return '<a href="#" data-j="' + c.id + '" class="tchip">' + c.ico + " " + (c.sn || c.n) + "</a>"; }).join("") + "</div>";
    CONTS.forEach(function (c) {
      var L = members(c.id).slice().sort(function (a, b) { return a.n.localeCompare(b.n, "ru"); });
      h += '<section id="sec-' + c.id + '"><h2>' + c.ico + " " + c.n + " <small>" + plural(L.length, "страна", "страны", "стран") + "</small></h2><div class=\"rows\">";
      L.forEach(function (x) {
        h += '<button class="row" data-id="' + x.id + '">' + flag(x, "rflag") + '<span class="rn">' + esc(x.n) + '</span><span class="rc">' + esc(x.cap) + "</span>" + (S.open[x.id] ? '<i class="rk" title="открыта">✓</i>' : "") + "</button>";
      });
      h += "</div></section>";
    });
    h += '<p class="pgfoot">Границы и данные: Natural Earth (общественное достояние). Флаги: flag-icons (MIT).</p></div>';
    p.innerHTML = h; p.hidden = false; p.scrollTop = 0;
    $("panel").hidden = true;
    [].forEach.call(p.querySelectorAll(".row"), function (b) { b.onclick = function () { openCard(b.getAttribute("data-id")); }; });
    [].forEach.call(p.querySelectorAll("[data-j]"), function (a) { a.onclick = function (e) { e.preventDefault(); var s = $("sec-" + a.getAttribute("data-j")); if (s) p.scrollTo({ top: s.offsetTop - 60, behavior: "smooth" }); }; });
  }
  function hidePage() { var p = $("page"); if (!p.hidden) { p.hidden = true; p.innerHTML = ""; } }

  /* ---------- конфетти ---------- */
  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cv = $("confetti"), ctx = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cv.style.display = "block";
    var cols = ["#ffd36b", "#ff8f5e", "#7ddc94", "#7cc8ff", "#ff8fa3", "#c7a6ff", "#fff3d6"], P = [];
    for (var i = 0; i < 170; i++) P.push({ x: innerWidth * (.2 + Math.random() * .6), y: innerHeight * .35, vx: (Math.random() - .5) * 13, vy: -6 - Math.random() * 11,
      r: 4 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[i % cols.length], sh: i % 3 });
    var t0 = performance.now();
    (function fr(t) {
      var el = t - t0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
      P.forEach(function (p) {
        p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.globalAlpha = Math.max(0, 1 - el / 3200); ctx.fillStyle = p.c;
        if (p.sh === 0) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else if (p.sh === 1) { ctx.beginPath(); ctx.arc(0, 0, p.r * .6, 0, 7); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * .3, -p.r * .3); ctx.lineTo(p.r, 0); ctx.lineTo(p.r * .3, p.r * .3); ctx.lineTo(0, p.r); ctx.lineTo(-p.r * .3, p.r * .3); ctx.lineTo(-p.r, 0); ctx.lineTo(-p.r * .3, -p.r * .3); ctx.fill(); }
        ctx.restore();
      });
      if (el < 3300) requestAnimationFrame(fr); else { ctx.clearRect(0, 0, innerWidth, innerHeight); cv.style.display = "none"; }
    })(t0);
  }

  /* ---------- клавиатура ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var sh = $("sheet");
    if (e.key === "Escape") { if (!sh.hidden) { closeSheet(); e.preventDefault(); } else if (view.scr === "game") location.hash = "#" + sess.mode; else if (view.scr !== "home") location.hash = ""; return; }
    if (!sh.hidden) return;
    if (/^[1-4]$/.test(e.key) && view.scr === "game" && sess && sess.cur && !sess.cur.done) { answer(+e.key - 1); e.preventDefault(); return; }
    if ((e.key === "Enter" || e.key === " ") && view.scr === "game" && sess && sess.cur && sess.cur.done && document.activeElement && document.activeElement.id !== "wmore") { if ($("wnext")) { $("wnext").click(); e.preventDefault(); } return; }
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === "+" || e.key === "=") Map.zoomBy(1.6);
    else if (e.key === "-" || e.key === "_") Map.zoomBy(1 / 1.6);
    else if (e.key === "0") fitCurrent(true);
  });
  var rT = 0;
  window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(function () { setInsets(); }, 120); });

  window.GeoGame = { state: function () { return S; }, sess: function () { return sess; }, view: function () { return view; }, answer: answer, next: function () { next(); } };
  route();
})();
