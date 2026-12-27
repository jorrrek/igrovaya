# Игровая

[Играть в браузере](https://jorrrek.github.io/igrovaya/)

Сайт показывает одну выбранную игру. После смены игры обнови страницу. Адрес остаётся прежним. Файлы сайта лежат в docs. Ранее опубликованные версии остаются в истории Git.

## Nightfall · Мёртвый округ

В версии nightfall-v1 браузер загружает игру с GitHub Pages и подключается к игровому серверу через WebSocket. Если сервер недоступен, запускается одиночный режим. Через «Отряд» можно повторить подключение. Одиночный и сетевой персонажи развиваются отдельно. Сетевая сессия хранится в памяти сервера.

WASD — движение, R — смена оружия, клик — удар, Shift — рывок, Q — приём, E — сесть на коня, P — отряд, H — справка.

В корне репозитория лежат исходники Nightfall. Для локальной проверки используй Node.js 22+, `npm ci`, `npm run build`, `npm test` и `npm start`. Открой http://127.0.0.1:8741/. Сборка заменяет содержимое docs/index.html. Для сборки после смены игры нужна метка nightfall-v1 с ресурсами. Сначала проверь изменения локально.
## Материалы

- [Poly Haven](https://polyhaven.com/) — сканы поверхностей CC0.
- [Shuriken](https://shuriken.studio/models) — модели оружия, построек, существ и окружения по [лицензии студии](https://shuriken.studio/legal/models). Модели встроены в игру. Не распространяй их отдельно.
- [Ковбой](https://mint.gg/free-3d-models/low-poly-cowboy) и [волк Quaternius](https://github.com/marginsystems/the-lost-storm/blob/main/ASSETS.md) — CC0.
- [Game Icons](https://game-icons.net/) — Lorc, Delapouite и sbed, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Изменены цвета и фон.
- [Открытая библиотека звуков](https://github.com/Mcamento8/open-game-sfx-index) — эффекты CC0. Портрет, карта и звуковая атмосфера грозы созданы для прототипа.
- Three.js, Oswald и Roboto Condensed — лицензии внутри HTML. Лицензия ws поставляется с пакетом.
