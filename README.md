# ashirovazizz.space

Личный сайт как маленькое издательство и библиотека: тексты, библиотека, понятия, вопросы, созвездия, переводы, мастерская.

Статический сайт на [Astro](https://astro.build) с поиском [Pagefind](https://pagefind.app). Всё содержимое — Markdown и YAML в этом репозитории, поэтому с ним одинаково удобно работать руками, в редакторе и через ИИ-агентов.

## Где что лежит

| раздел | адрес | файлы |
|---|---|---|
| тексты | `/blog/`, посты в корне: `/1160/` | `src/content/posts/*.md` |
| библиотека | `/library/` | подмодуль `polka/` → `polka/data/polka.yml` |
| понятия | `/concepts/` | `src/content/concepts/*.md` |
| вопросы | `/questions/` | `src/content/questions/*.md` |
| созвездия | `/constellations/` | `src/content/constellations/*.md` |
| переводы | `/translations/` | `src/content/translations/*.md` |
| мастерская | `/workshop/` | `src/pages/workshop/index.astro` |
| главная | `/` | `src/content/pages/home.md` |

Поля каждой коллекции и их проверка — в `src/content.config.ts`: сборка падает, если запись заполнена неправильно или ссылается на несуществующую запись библиотеки.

## Права

Библиотека принимает только законно доступные тексты (правила — `polka/CONTRIBUTING.md`). У каждого перевода есть поле `rights.status`: `public-domain`, `open-license`, `permission`, `pending` или `unclear`. Для `pending` и `unclear` сборка печатает предупреждение `[права]` — такой перевод нужно либо подтвердить (лицензия, письмо автора), либо снять.

## Работа

```bash
git clone --recurse-submodules <repo>
npm ci
npm run dev        # http://localhost:4321
npm run build      # сайт в dist/, с поисковым индексом
```

Новый пост — файл `src/content/posts/<номер>.md` с полями `title`, `date`, `slug`.

## Развёртывание

На сервере: Caddy (`deploy/Caddyfile`) раздаёт `/var/www/space`, сборку и выкладку делает `deploy/deploy.sh`. Подробно — `deploy/HANDOFF.md`.

Перенос со старого сайта на Bear Blog — `tools/import_bear.py` (уже выполнен; картинки лежат в `public/images/bear/`).
