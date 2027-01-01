# AGENTS.md

Telegram-бот на Supabase Edge Functions (Deno 2). Запуск и список команд: [README.md](README.md). Документация, комментарии и тексты бота — на русском.

## Архитектура

Придерживаемся **трёхслойной архитектуры** (three-layered architecture). Код бота в `supabase/src`, импорты идут только вниз: `presentation → application → adapters`.

| Слой | Отвечает за | Пример |
|---|---|---|
| `presentation` | Telegram: команды, тексты, Bot API | `dogCommand`, `dogPresenter` |
| `application` | логика: что произошло | `dogCommandService` |
| `adapters` | внешние данные: API, файлы | `dogApiClient` |

`config/config.mjs` — не слой, его читают presentation и adapters.

Путь любого ответа по слоям:

```
presentation   router → *Command
                           │
application                ├─► *Service → { ok: true, ...данные } | { ok: false, error: КОД, cause? }
                           │      │
adapters                   │      └─► *ApiClient / *Repository → внешние данные
                           │
presentation               └─► *Presenter: результат → { text } | { photo } | { audio } | { venue } | { messages }
                                  └─► router.sendReply() → telegramBotApiClient
```

- Telegram — это UI: всё, что о нём знает (тексты, кнопки, Bot API), живёт в `presentation`.
- Service отдаёт данные и код ошибки, текст для пользователя пишет Presenter.
- `supabase/functions/*/index.ts` — тонкая точка входа, логика в `supabase/src`.
- Настройки окружения читает только `config.mjs`. Новая переменная → туда и в `.env.example`.

## Новая команда

Образец — `/dog`: `dogApiClient` → `dogCommandService` → `dogPresenter` → `dogCommand`.

1. Прочитать ТЗ в `docs/specs/NN-<фича>/`.
2. Создать файлы по образцу. У запроса к внешнему API есть таймаут (`AbortSignal.timeout`).
3. Добавить команду в `COMMANDS` в `telegramCommandRouter.mjs`. Порядок в массиве = порядок в меню.
4. Обновить пример в `startPresenter`, если этого требует ТЗ.
5. Обновить `docs/c4/` и сценарии: `use-cases/` фичи, а также `greet-user` и `get-command-list` в `docs/specs/00-general/use-cases/user/`.

Готово, когда команда отвечает в Telegram и на успех, и на ошибку сервиса, а диаграммы и сценарии совпадают с кодом.

## Код

- Регулярные выражения — в именованных константах с суффиксом `_REGEX`.
- Операторы `debugger` оставлять на месте.
- Комментарий объясняет причину и ссылается на пункт ТЗ: `(spec 05-dog NFR-3)`.
- Код расходится с ТЗ → записать в `drift.md` рядом с ТЗ.

## Подводные камни

- **Туннель переиспользовать.** Cloudflare ограничивает создание новых, поэтому `deno task tunnel:down` — только по просьбе пользователя.
- **`deno task dev:start` и `webhook` меняют вебхук настоящего бота** из `.env.local`. Если токен общий с облаком, облачный бот перестанет получать сообщения. Проверка без Telegram: `deno task start`, `deno task serve`, `deno task ping`.
- **`telegram-webhook` отвечает `200` до выполнения команды.** Ошибку команды искать в логах `serve`. Фоновую работу оборачивать в `EdgeRuntime.waitUntil()`.
- **Память функции временная.** Кэш `file_id` и последний звук `/zogzog` пропадают с новым экземпляром.
- **Новые файлы, которые функция читает с диска,** добавлять в `static_files` в `supabase/config.jsonc`. Деплоить с запущенным Docker, иначе они не попадут в сборку.
- **Новая функция** → запись в `supabase/config.jsonc` с `verify_jwt: false`, если её вызывают без ключа Supabase.
- **Секреты и координаты пользователя** в логи не пишем (spec 03-pharmacy NFR-3).

## Проверка

Автотестов нет. После правок: `deno task ping` при запущенном `serve`, затем команда в Telegram (с согласия пользователя, см. вебхук выше).
