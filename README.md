# Учебные мини-игры (study-games)

Сайт: https://buzzword001.github.io/study-games/ — статический (GitHub Pages), без сборки и внешних библиотек.

## Структура
```
games/
  index.html        портал: карточки всех игр (данные — из games.js)
  games.js          реестр игр: window.GAMES = [{ id, title, subject, href, icon, … }], window.SUBJECTS
  shared/
    engine.js       общий движок: главная с «деревом уровней», «Изучи схему», шаги mcq/tf/fill/match/sort/eq/find,
                    результат, билеты, шпаргалка, прогресс/XP/звёзды, конфетти, нижняя панель ответа
    style.css       общая тема (CSS-переменные --accent, --c1/--c2 у уровней)
  leaf/             игра «Строение листа» (Оживи Древо)
    index.html      подключает ../shared/style.css, свои файлы и ../shared/engine.js
    data.js         содержание (window.LEAF): уровни, вопросы, билеты, шпаргалка, части рисунков
    svg.js          рисунки (внешнее строение, срез, иконки растений, видоизменения)
    scene.js        фон-долина (SVG); если есть img/bg_wide.webp и img/bg_tall.webp — берутся они
    game.js         конфиг игры для движка (window.GAME)
    style.css       только стили листа
    img/            картинки (фон, гид «Хлоп»)
  _template/        шаблон новой игры + README «как сделать игру за 10 минут»
```

## Добавить игру
1. `cp -r _template <id>` и заполни `<id>/data.js` (формат — `_template/README.md`).
2. Добавь строку в `games.js`.
3. Пройди игру в браузере (телефон 390×844 и ПК).

## Прогресс
Хранится в `localStorage` браузера: ключ `study_<id>_progress_v1` или `storageKey` игры (у листа — `leaf7_progress_v1`).
Формат: `{ stars: { levelId: 1..3 }, xp: число, cardsDone: 1 }`.

## Точки расширения (для новых механик)
- `Engine.steps.<тип> = function (st, api) {…}` — новый тип шага (мини-игра).
- `GAME.homeExtras()` — блок на главной (режимы Блиц / Ошибки / СОЧ).
- `Engine.screen(html)`, `Engine.topbar(level)`, `Engine.result(level, {...})` — для своих экранов.
- `Engine.progress()` / `Engine.save()` — доступ к прогрессу.
