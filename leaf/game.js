// Конфигурация игры «Строение листа» для общего движка (../shared/engine.js).
// Содержание — в data.js (window.LEAF), рисунки — в svg.js (window.LeafSVG), фон — в scene.js (window.LeafScene).
(function () {
  "use strict";
  var D = window.LEAF, S = window.LeafSVG;

  // гид-хлоропласт «Хлоп»
  function hlop() {
    return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="hl-b" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#b8f58a"/><stop offset=".6" stop-color="#4fc048"/><stop offset="1" stop-color="#1f8a3a"/></radialGradient></defs>' +
      '<ellipse cx="50" cy="95" rx="26" ry="4" fill="#000" opacity=".12"/>' +
      '<path d="M50,16 C62,2 82,6 80,18 C70,12 60,14 52,20Z" fill="#7fd65a" stroke="#2f8a2a" stroke-width="2"/>' +
      '<ellipse cx="50" cy="56" rx="36" ry="37" fill="url(#hl-b)" stroke="#1d7a30" stroke-width="2.5"/>' +
      '<g fill="#2e9e3a" opacity=".55"><rect x="22" y="68" width="12" height="3" rx="1.5"/><rect x="22" y="73" width="12" height="3" rx="1.5"/><rect x="22" y="78" width="12" height="3" rx="1.5"/>' +
      '<rect x="66" y="68" width="12" height="3" rx="1.5"/><rect x="66" y="73" width="12" height="3" rx="1.5"/><rect x="66" y="78" width="12" height="3" rx="1.5"/></g>' +
      '<g class="hl-eyes"><ellipse cx="38" cy="48" rx="9" ry="11" fill="#fff"/><ellipse cx="62" cy="48" rx="9" ry="11" fill="#fff"/>' +
      '<circle cx="40" cy="50" r="5" fill="#173a1c"/><circle cx="64" cy="50" r="5" fill="#173a1c"/><circle cx="42" cy="48" r="1.8" fill="#fff"/><circle cx="66" cy="48" r="1.8" fill="#fff"/></g>' +
      '<path d="M38,68 Q50,78 62,68" stroke="#173a1c" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="29" cy="64" rx="5" ry="3" fill="#ff9fb0" opacity=".6"/><ellipse cx="71" cy="64" rx="5" ry="3" fill="#ff9fb0" opacity=".6"/>' +
      '<ellipse cx="33" cy="32" rx="8" ry="4" fill="#fff" opacity=".35" transform="rotate(-25 33 32)"/></svg>';
  }

  window.GAME = {
    id: "leaf",
    storageKey: "leaf7_progress_v1",      // совместимость со старым прогрессом
    title: "Строение листа",
    subtitle: "Оживи Древо",
    subject: "🌿 Биология · 7 класс",
    portal: "../topic.html?t=bio-leaf",   // «← К теме»: страница темы на портале (разделы: объяснение, игра, проверка…)
    portalLabel: "← К теме",
    treeTrunk: false,                    // дерево уже нарисовано на фоне (scene.js / img/bg_*.webp)
    hello: "Каждый уровень — лист на Древе. Пройди его — и лист распустится!",
    levels: D.LEVELS,
    bank: D.Q,
    cards: D.CARDS,
    cheat: D.CHEAT,
    trim: { sortMax: 8, limit: 20, quizMin: 6, noTrim: { hw: 1 } },   // ДЗ учителя — дословно, без сокращений
    theme: {
      levels: {
        outer: ["#3ccf6e", "#0e9a55", "#fff"], types: ["#25c6a6", "#0b8f88", "#fff"], vein: ["#9b7bff", "#5b3fd9", "#fff"],
        arr: ["#86d63c", "#3f9b1e", "#fff"], cross: ["#3aa7ff", "#1f5fe0", "#fff"], func: ["#ff8f45", "#ea4c1f", "#fff"],
        photo: ["#ffd23f", "#ff9f1a", "#3a2400"], lab: ["#2ed1c0", "#0a8f9e", "#fff"], breath: ["#34c9ec", "#127fc4", "#fff"],
        mod: ["#ff6b9a", "#d42f69", "#fff"], hw: ["#6b7cff", "#3c3fd0", "#fff"], boss: ["#ffe15a", "#f2a516", "#3a2400"],
        cards: ["#c06bff", "#7c35d6", "#fff"], cheat: ["#7f98a8", "#4b6474", "#fff"]
      }
    },
    eq: {
      title: "Собери уравнение фотосинтеза", q: "Что нужно растению → что получается?",
      left: ["6CO₂", "6H₂O"], right: ["C₆H₁₂O₆", "6O₂"], extra: ["N₂", "минеральные соли", "крахмал"],
      above: "☀️ свет", below: "хлорофилл",
      info: "6CO₂ + 6H₂O —(свет, хлорофилл)→ C₆H₁₂O₆ + 6O₂<br>Углекислый газ + вода → глюкоза + кислород.",
      label: "Уравнение фотосинтеза: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂"
    },
    art: {
      stages: {
        outer: { svg: S.outer, parts: D.OUTER, title: "Внешнее строение листа", tall: true },
        cross: { svg: S.cross, parts: D.CROSS, title: "Срез листа", zoom: true }
      },
      cheatStages: ["cross", "outer"],
      item: function (it) { return it.icon ? S.icon(it.icon, it.name) : S.plant(it.name); },
      // иконка для уроков и пояснений: show: { icon: "cmp-palmate" } или { icon: "кактус" } (видоизменения)
      icon: function (k, name) { return S.icon(k, name) || (S.plant ? S.plant(k) : ""); },
      iconNames: {
        "simple-pinnate": "Простой лист, перистое жилкование", "simple-palmate": "Простой лист, пальчатое жилкование",
        "simple-parallel": "Параллельное жилкование", "simple-arcuate": "Дуговое жилкование",
        "cmp-pinnate": "Непарноперистосложный", "cmp-paripinnate": "Парноперистосложный", "cmp-palmate": "Пальчатосложный", "cmp-ternate": "Тройчатосложный",
        "arr-alt": "Очерёдное", "arr-opp": "Супротивное", "arr-whorl": "Мутовчатое",
        "leaf-sessile": "Сидячие листья — без черешка", "leaf-sheath": "Листовое влагалище обхватывает стебель",
        "cmp-bud": "Почка — только в пазухе всего сложного листа", "arr-mosaic": "Листовая мозаика: вид сверху"
      },
      hero: S.hero,
      levelImg: "img/ico_{id}.webp" // нет файла → эмодзи уровня
    },
    // короткие подписи листьев на Древе (\u00AD — мягкий перенос: слово рвётся только там и с дефисом)
    labels: {
      arr: "Листо\u00ADрасположение",
      mod: "Видо\u00ADизменения листьев",
      cross: "Срез листа",
      cards: "Билеты к СОЧ",
      breath: "Устьица и дыхание",
      hw: "ДЗ учителя",
      lab: "Лаб. №6 и задачи"
    },
    guide: {
      name: "Хлоп", img: "img/hlop.webp", svg: hlop,
      poses: { happy: "img/hlop_happy.webp", think: "img/hlop_think.webp", sad: "img/hlop_sad.webp" },
      first: "Я Хлоп, хлоропласт! Давай оживим Древо. Начнём с самого простого — как выглядит лист.",
      tips: [
        "Я живу в столбчатой ткани — там нас, хлоропластов, больше всего!",
        "Ошибся? Не страшно: игра покажет правильный ответ и добавит его в «Повтори».",
        "Мелкие части среза можно увеличить кнопкой «🔍 Крупнее».",
        "Перед СОЧ загляни в «Билеты» у корней — отвечай вслух, как на уроке.",
        "Шпаргалка у корней Древа — всё по листу на одной странице."
      ]
    },
    // рассказчица уроков (lessons.js): позы — первый слайд wave, показ части/иконки point, последний happy, иначе talk
    narrator: {
      name: "Флора",
      poses: { wave: "img/flora_wave.webp", talk: "img/flora_talk.webp", point: "img/flora_point.webp", happy: "img/flora_happy.webp" }
    },
    audioBase: "audio/",                 // озвучка: audio/<уровень>_01.mp3, _02.mp3 … (нет файла — текст + автопереход)
    confetti: ["🍃", "🌿", "⭐", "☀️"],
    scene: function (el) { if (window.LeafScene) window.LeafScene(el); }
  };
})();
