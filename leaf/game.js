(function () {
  "use strict";
  var D = window.LEAF, S = window.LeafSVG;
  var app = document.getElementById("app");
  var KEY = "leaf7_progress_v1";
  var P = load();

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { stars: {}, xp: 0 }; } catch (e) { return { stars: {}, xp: 0 }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function stars(n) { var s = ""; for (var i = 1; i <= 3; i++) s += i <= n ? "★" : '<span class="off">★</span>'; return '<span class="stars">' + s + "</span>"; }
  function toast(t) {
    var el = document.querySelector(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; document.body.appendChild(el); }
    el.textContent = t; el.classList.add("show"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("show"); }, 1600);
  }
  function lvlById(id) { for (var i = 0; i < D.LEVELS.length; i++) if (D.LEVELS[i].id === id) return D.LEVELS[i]; return null; }

  // ---------------- главное меню ----------------
  function home() {
    location.hash = "";
    var total = 0, got = 0;
    D.LEVELS.forEach(function (l) { if (l.cards || l.cheat) return; total += 3; got += P.stars[l.id] || 0; });
    var h = '<header class="top"><h1>🍃 Строение листа</h1><span class="xp">⭐ ' + got + "/" + total + " · " + P.xp + " XP</span></header>";
    h += '<p class="muted">Биология, 7 класс. Проходи уровни по порядку: сначала «Изучи» (нажимай на части и читай), потом проверка. Ошибся — не страшно, игра покажет правильный ответ.</p>';
    h += '<div class="levels">';
    D.LEVELS.forEach(function (l) {
      var st = (l.cards || l.cheat) ? "" : stars(P.stars[l.id] || 0);
      h += '<button class="lvl' + (l.boss ? " boss" : "") + '" data-id="' + l.id + '"><span class="ico">' + l.ico + "</span><b>" + esc(l.title) + "</b><small>" + esc(l.sub) + "</small>" + st + "</button>";
    });
    h += "</div>";
    h += '<footer>Прогресс сохраняется в этом браузере. <button class="btn ghost small" id="reset">Сбросить прогресс</button></footer>';
    app.innerHTML = h;
    app.querySelectorAll(".lvl").forEach(function (b) { b.onclick = function () { open(b.dataset.id); }; });
    document.getElementById("reset").onclick = function () { if (confirm("Сбросить все звёзды и XP?")) { P = { stars: {}, xp: 0 }; save(); home(); } };
    window.scrollTo(0, 0);
  }

  function open(id) {
    var l = lvlById(id); if (!l) return home();
    location.hash = id;
    if (l.cheat) return cheat(l);
    if (l.cards) return cards(l);
    var steps = l.boss ? shuffle(D.Q.filter(function (q) { return q.t !== "match"; })).slice(0, 18).concat(shuffle(D.Q.filter(function (q) { return q.t === "match"; })).slice(0, 2)) : l.steps();
    steps = steps.map(function (s) { return prep(s); });
    if (l.explore) explore(l, function () { run(l, steps); });
    else run(l, steps);
  }

  // перемешиваем варианты в вопросе (сохраняя правильный)
  function prep(s) {
    s = JSON.parse(JSON.stringify(s));
    if (s.t === "mcq") {
      var right = s.opts[s.a], o = shuffle(s.opts);
      s.opts = o; s.a = o.indexOf(right);
    }
    return s;
  }

  // ---------------- «Изучи» (свободный просмотр схемы) ----------------
  function explore(l, next) {
    var which = l.explore, parts = which === "cross" ? D.CROSS : D.OUTER;
    var h = bar(l, "Изучи схему") + '<p class="muted">Нажимай на любую часть рисунка — появится название и что она делает. Когда разберёшься, жми «Начать проверку».</p>';
    h += '<div class="stage">' + S[which]() + "</div>";
    h += '<div class="feedback good show" id="fb"><b>Нажми на любую часть рисунка 👆</b></div>';
    h += '<div class="row"><button class="btn ghost" id="all">Показать все подписи</button><button class="btn" id="go">Начать проверку ▶</button></div>';
    app.innerHTML = h; backBtn();
    var svg = app.querySelector("svg"), fb = document.getElementById("fb"), allOn = false;
    svg.addEventListener("click", function (e) {
      var el = e.target.closest("[data-part]"); if (!el) return;
      var k = el.getAttribute("data-part"), p = parts[k]; if (!p) return;
      flash(el, "glow");
      fb.innerHTML = "<b>" + esc(p.name) + "</b>" + esc(p.fn);
      if (!allOn) labels(svg, parts, [k]);
    });
    document.getElementById("all").onclick = function () {
      allOn = !allOn; this.textContent = allOn ? "Скрыть подписи" : "Показать все подписи";
      labels(svg, parts, allOn ? Object.keys(parts) : []);
    };
    document.getElementById("go").onclick = next;
  }
  function labels(svg, parts, keys) {
    var g = svg.querySelector(".labels"), s = "";
    keys.forEach(function (k) { var p = parts[k]; if (p && p.at) s += '<text class="svglabel" x="' + p.at[0] + '" y="' + p.at[1] + '" text-anchor="middle">' + esc(p.name) + "</text>"; });
    g.innerHTML = s;
  }
  function flash(el, cls) { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, 900); }

  function bar(l, sub) {
    return '<div class="bar"><button class="btn ghost small" id="back">← Меню</button><h2>' + l.ico + " " + esc(l.title) + "</h2></div>" +
      (sub ? '<div class="muted" style="margin:-4px 0 8px">' + esc(sub) + "</div>" : "");
  }
  function backBtn() { var b = document.getElementById("back"); if (b) b.onclick = home; }

  // ---------------- прохождение шагов ----------------
  function run(l, steps) {
    var i = 0, firstTry = 0, mistakes = [];
    function next() {
      if (i >= steps.length) return finish();
      var st = steps[i];
      var h = bar(l) + '<div class="progress"><i style="width:' + Math.round(i / steps.length * 100) + '%"></i></div>' +
        '<div class="muted" style="font-size:14px">Шаг ' + (i + 1) + " из " + steps.length + "</div>" +
        '<div id="body"></div><div class="feedback" id="fb"></div><div class="row"><button class="btn" id="next" style="display:none">Дальше ▶</button></div>';
      app.innerHTML = h; backBtn(); window.scrollTo(0, 0);
      var api = {
        body: document.getElementById("body"),
        done: function (ok, info, label) {
          if (ok === true) firstTry++; else mistakes.push(label || st.q || (st.item && st.item.name) || "");
          var fb = document.getElementById("fb");
          fb.className = "feedback show " + (ok ? "good" : "bad");
          fb.innerHTML = (ok ? "<b>✔ Верно!</b>" : "<b>✘ Запомни правильный ответ:</b>") + (info || "");
          var nb = document.getElementById("next"); nb.style.display = ""; nb.focus();
          nb.onclick = function () { i++; next(); };
        },
        hint: function (bad, txt) {
          var fb = document.getElementById("fb");
          fb.className = "feedback show " + (bad ? "bad" : "good"); fb.innerHTML = txt;
        }
      };
      (R[st.t] || R.mcq)(st, api);
    }
    function finish() {
      var ratio = firstTry / steps.length, n = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : 1;
      var gained = firstTry * 10;
      P.xp += gained; if ((P.stars[l.id] || 0) < n) P.stars[l.id] = n; save();
      var h = bar(l) + '<div class="card result"><div class="big">' + "★★★".slice(0, n) + '<span style="color:#ddd">' + "★★★".slice(n) + "</span></div>" +
        "<h2>" + (n === 3 ? "Отлично! 🎉" : n === 2 ? "Хорошо! Ещё чуть-чуть 💪" : "Есть над чем поработать 🙂") + "</h2>" +
        "<p>С первой попытки: <b>" + firstTry + " из " + steps.length + "</b> · +" + gained + " XP</p>";
      if (mistakes.length) h += '<div class="mistakes"><b>Повтори:</b><ul>' + mistakes.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
      h += '<div class="row"><button class="btn ghost" id="again">Ещё раз</button><button class="btn" id="menu">В меню</button></div></div>';
      app.innerHTML = h; backBtn();
      document.getElementById("again").onclick = function () { open(l.id); };
      document.getElementById("menu").onclick = home;
      if (n === 3) confetti();
    }
    next();
  }

  // ---------------- типы шагов ----------------
  var R = {};
  R.find = function (st, api) {
    var parts = st.svg === "cross" ? D.CROSS : D.OUTER;
    api.body.innerHTML = '<div class="prompt">' + esc(st.q) + '</div><div class="stage">' + S[st.svg]() + "</div>";
    var svg = api.body.querySelector("svg"), wrong = false, over = false;
    svg.addEventListener("click", function (e) {
      if (over) return;
      var el = e.target.closest("[data-part]"); if (!el) return;
      var chain = [], x = el;
      while (x && x !== svg) { if (x.getAttribute && x.getAttribute("data-part")) chain.push(x.getAttribute("data-part")); x = x.parentNode; }
      var hit = st.target.some(function (t) { return chain.indexOf(t) >= 0; });
      var k = chain[0], p = parts[k];
      if (hit) {
        over = true; flash(el, "hit-ok");
        var tp = parts[st.target[0]];
        labels(svg, parts, [st.target[0]]);
        api.done(!wrong, "<b>" + esc(tp.name) + "</b>" + esc(tp.fn), tp.name + " — " + tp.fn);
      } else {
        wrong = true; flash(el, "hit-bad");
        api.hint(true, "Это — <b>" + esc(p ? p.name : "не то") + "</b>. Попробуй ещё раз!");
      }
    });
  };

  R.mcq = function (st, api) {
    var h = '<div class="prompt">' + esc(st.q) + '</div><div class="opts">';
    st.opts.forEach(function (o, k) { h += '<button class="opt" data-k="' + k + '">' + esc(o) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var btns = api.body.querySelectorAll(".opt");
    btns.forEach(function (b) {
      b.onclick = function () {
        var k = +b.dataset.k, ok = k === st.a;
        btns.forEach(function (x) { x.disabled = true; });
        btns[st.a].classList.add("ok"); if (!ok) b.classList.add("no");
        api.done(ok, esc(st.opts[st.a]) + (st.why ? "<br><span class='muted'>" + esc(st.why) + "</span>" : ""), st.q + " → " + st.opts[st.a]);
      };
    });
  };

  R.tf = function (st, api) {
    api.body.innerHTML = '<div class="muted">Правда или ложь?</div><div class="prompt">' + esc(st.q) + '</div><div class="tf"><button class="opt" data-v="1">✔ Правда</button><button class="opt" data-v="0">✘ Ложь</button></div>';
    var btns = api.body.querySelectorAll(".opt");
    btns.forEach(function (b) {
      b.onclick = function () {
        var v = b.dataset.v === "1", ok = v === st.a;
        btns.forEach(function (x) { x.disabled = true; });
        btns[st.a ? 0 : 1].classList.add("ok"); if (!ok) b.classList.add("no");
        api.done(ok, (st.a ? "Это правда." : "Это ложь.") + (st.why ? " " + esc(st.why) : ""), st.q + " — " + (st.a ? "правда" : "ложь"));
      };
    });
  };

  R.fill = function (st, api) {
    var parts = st.q.split("___");
    var bank = shuffle(st.bank.filter(function (w) { return w !== st.a; })).slice(0, 5).concat([st.a]);
    bank = shuffle(bank);
    var h = '<div class="muted">Вставь пропущенное слово</div><div class="prompt">' + esc(parts[0]) + '<span class="slot" id="slot" style="display:inline-flex;min-width:120px;margin:0 4px">?</span>' + esc(parts[1] || "") + '</div><div class="chips">';
    bank.forEach(function (w) { h += '<button class="chip">' + esc(w) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var tried = false, done = false;
    api.body.querySelectorAll(".chip").forEach(function (c) {
      c.onclick = function () {
        if (done) return;
        var slot = document.getElementById("slot"), w = c.textContent;
        slot.textContent = w;
        if (w === st.a) { done = true; slot.className = "slot filled"; slot.style.display = "inline-flex"; api.done(!tried, esc(st.q.replace("___", st.a)), st.q.replace("___", st.a)); }
        else { tried = true; slot.className = "slot no"; slot.style.display = "inline-flex"; c.classList.add("used"); api.hint(true, "Не подходит. Подумай ещё!"); }
      };
    });
  };

  R.match = function (st, api) {
    var left = st.pairs.map(function (p, k) { return { k: k, t: p[0] }; });
    var right = shuffle(st.pairs.map(function (p, k) { return { k: k, t: p[1] }; }));
    var h = '<div class="prompt">' + esc(st.q) + '</div><div class="muted" style="font-size:14px">Нажми слева, потом справа.</div><div class="match"><div class="col">';
    left.forEach(function (x) { h += '<button class="mitem" data-side="L" data-k="' + x.k + '">' + esc(x.t) + "</button>"; });
    h += '</div><div class="col">';
    right.forEach(function (x) { h += '<button class="mitem" data-side="R" data-k="' + x.k + '">' + esc(x.t) + "</button>"; });
    api.body.innerHTML = h + "</div></div>";
    var sel = null, errors = 0, left_ = st.pairs.length;
    api.body.querySelectorAll(".mitem").forEach(function (b) {
      b.onclick = function () {
        if (b.classList.contains("done")) return;
        if (!sel || sel.dataset.side === b.dataset.side) {
          if (sel) sel.classList.remove("sel");
          sel = b; b.classList.add("sel"); return;
        }
        if (sel.dataset.k === b.dataset.k) {
          sel.classList.remove("sel"); sel.classList.add("done"); b.classList.add("done"); sel = null; left_--;
          if (!left_) api.done(errors === 0, errors ? "Ошибок: " + errors + ". Посмотри пары ещё раз:<br>" + st.pairs.map(function (p) { return esc(p[0] + " — " + p[1]); }).join("<br>") : "Все пары верные!", st.q);
          else api.hint(false, "Пара верная 👍");
        } else {
          errors++; var a = sel; a.classList.remove("sel"); sel = null;
          [a, b].forEach(function (x) { x.classList.remove("no"); void x.offsetWidth; x.classList.add("no"); });
          api.hint(true, "Не пара. Попробуй другую.");
        }
      };
    });
  };

  R.sort = function (st, api) {
    var it = st.item;
    var pic = it.emoji ? '<div style="font-size:96px;line-height:1.1">' + it.emoji + "</div>" : S.icon(it.icon);
    var h = '<div class="prompt">Куда отнести?</div><div class="sortcard">' + pic + '<div class="name">' + esc(it.name) + '</div></div><div class="bins">';
    st.bins.forEach(function (b, k) { h += '<button class="bin" data-k="' + k + '">' + esc(b) + "</button>"; });
    api.body.innerHTML = h + "</div>";
    var bins = api.body.querySelectorAll(".bin");
    bins.forEach(function (b) {
      b.onclick = function () {
        var ok = +b.dataset.k === it.bin;
        bins.forEach(function (x) { x.disabled = true; });
        bins[it.bin].classList.add("ok"); if (!ok) b.classList.add("no");
        api.done(ok, esc(it.name) + " — " + esc(st.bins[it.bin]) + (it.why ? ". " + esc(it.why) : ""), it.name + " — " + st.bins[it.bin]);
      };
    });
  };

  R.eq = function (st, api) {
    var chips = shuffle(["6CO₂", "6H₂O", "C₆H₁₂O₆", "6O₂", "N₂", "минеральные соли", "крахмал"]);
    var h = '<div class="prompt">Собери уравнение фотосинтеза</div><div class="muted" style="font-size:14px">Нажми на карточку, потом на пустое место. Слева — что нужно растению, справа — что получается.</div>' +
      '<div class="eq"><div class="slot" data-s="L">?</div>+<div class="slot" data-s="L">?</div>' +
      '<div class="arrow"><small>свет ☀️</small><span>⟶</span><small>хлорофилл</small></div>' +
      '<div class="slot" data-s="R">?</div>+<div class="slot" data-s="R">?</div></div><div class="chips">';
    chips.forEach(function (c) { h += '<button class="chip">' + esc(c) + "</button>"; });
    api.body.innerHTML = h + '</div><div class="row"><button class="btn ghost small" id="clr">Очистить</button></div>';
    var L = ["6CO₂", "6H₂O"], Rr = ["C₆H₁₂O₆", "6O₂"], sel = null, errors = 0, done = false;
    var slots = api.body.querySelectorAll(".slot"), cs = api.body.querySelectorAll(".chip");
    cs.forEach(function (c) { c.onclick = function () { if (done || c.classList.contains("used")) return; if (sel) sel.classList.remove("sel"); sel = c; c.classList.add("sel"); }; });
    slots.forEach(function (s) {
      s.onclick = function () {
        if (done || !sel || s.classList.contains("filled")) return;
        var w = sel.textContent, need = s.dataset.s === "L" ? L : Rr;
        if (need.indexOf(w) >= 0) {
          s.textContent = w; s.classList.add("filled"); sel.classList.remove("sel"); sel.classList.add("used"); sel = null;
          var full = api.body.querySelectorAll(".slot.filled").length === 4;
          if (full) { done = true; api.done(errors === 0, "6CO₂ + 6H₂O —(свет, хлорофилл)→ C₆H₁₂O₆ + 6O₂<br>Углекислый газ + вода → глюкоза + кислород.", "Уравнение фотосинтеза: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂"); }
          else api.hint(false, "Верно! Дальше.");
        } else {
          errors++; s.classList.add("no"); setTimeout(function () { s.classList.remove("no"); }, 500);
          var other = (s.dataset.s === "L" ? Rr : L).indexOf(w) >= 0;
          api.hint(true, other ? "«" + esc(w) + "» — не с той стороны стрелки!" : "«" + esc(w) + "» не входит в уравнение фотосинтеза.");
        }
      };
    });
    document.getElementById("clr").onclick = function () {
      if (done) return;
      slots.forEach(function (s) { s.textContent = "?"; s.classList.remove("filled"); });
      cs.forEach(function (c) { c.classList.remove("used", "sel"); }); sel = null;
    };
  };

  // ---------------- устные билеты ----------------
  function cards(l) {
    var deck = shuffle(D.CARDS.map(function (c, k) { return k; })), pos = 0, known = 0, again = [], retry = false;
    function show() {
      if (pos >= deck.length) {
        if (again.length) { deck = shuffle(again); again = []; pos = 0; retry = true; toast("Повторяем те, что не знал"); }
        else {
          app.innerHTML = bar(l) + '<div class="card result"><div class="big">🎓</div><h2>Все билеты пройдены!</h2><p>Знал сразу: <b>' + known + " из " + D.CARDS.length + '</b></p><div class="row"><button class="btn ghost" id="again">Ещё раз</button><button class="btn" id="menu">В меню</button></div></div>';
          backBtn(); document.getElementById("again").onclick = function () { cards(l); }; document.getElementById("menu").onclick = home;
          if (!P.cardsDone) { P.cardsDone = 1; P.xp += 50; save(); }
          return;
        }
      }
      var c = D.CARDS[deck[pos]];
      app.innerHTML = bar(l, "Прочитай вопрос и ответь ВСЛУХ, как на СОЧ. Потом открой ответ и честно оцени себя.") +
        '<div class="muted" style="font-size:14px">Осталось: ' + (deck.length - pos + again.length) + '</div><div class="card flash" id="fc"><div>' + esc(c[0]) + '</div><div class="ans">' + esc(c[1]) + "</div></div>" +
        '<div class="row" id="r1"><button class="btn" id="show">Показать ответ</button></div>' +
        '<div class="row" id="r2" style="display:none"><button class="btn ghost" id="no">😕 Не знал</button><button class="btn" id="yes">😎 Знал</button></div>';
      backBtn();
      document.getElementById("show").onclick = function () { document.getElementById("fc").classList.add("open"); document.getElementById("r1").style.display = "none"; document.getElementById("r2").style.display = ""; };
      document.getElementById("yes").onclick = function () { if (!retry) known++; pos++; show(); };
      document.getElementById("no").onclick = function () { again.push(deck[pos]); pos++; show(); };
    }
    show();
  }

  // ---------------- шпаргалка ----------------
  function cheat(l) {
    var h = bar(l) + '<div class="card cheat">';
    D.CHEAT.forEach(function (b) {
      h += "<h3>" + esc(b.h) + "</h3>";
      if (b.eq) h += '<div class="eqbig">' + esc(b.eq) + "</div>";
      h += "<dl>" + b.dl.map(function (d) { return "<dt>" + esc(d[0]) + "</dt><dd>" + esc(d[1]) + "</dd>"; }).join("") + "</dl>";
    });
    h += '</div><div class="stage" style="margin-top:10px">' + S.cross() + '</div><div class="stage" style="margin-top:10px;max-width:420px">' + S.outer() + "</div>";
    app.innerHTML = h; backBtn();
    app.querySelectorAll("svg").forEach(function (svg, k) { var parts = k === 0 ? D.CROSS : D.OUTER; labels(svg, parts, Object.keys(parts)); });
    window.scrollTo(0, 0);
  }

  function confetti() {
    for (var i = 0; i < 40; i++) {
      var d = document.createElement("div");
      d.textContent = ["🍃", "🌿", "⭐", "☀️"][i % 4];
      d.style.cssText = "position:fixed;top:-30px;left:" + Math.random() * 100 + "vw;font-size:" + (18 + Math.random() * 18) + "px;z-index:20;pointer-events:none;transition:transform 2.2s ease-in,opacity 2.2s";
      document.body.appendChild(d);
      (function (d) { setTimeout(function () { d.style.transform = "translateY(" + (window.innerHeight + 60) + "px) rotate(" + (Math.random() * 720 - 360) + "deg)"; d.style.opacity = "0.2"; }, 30); setTimeout(function () { d.remove(); }, 2400); })(d);
    }
  }

  window.addEventListener("hashchange", function () { if (!location.hash && app.querySelector("#back")) home(); });
  var start = location.hash.replace("#", "");
  if (start && lvlById(start)) open(start); else home();
})();
