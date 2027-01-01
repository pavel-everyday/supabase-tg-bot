# Weather Bot — C4 Deployment

C4 Deployment: где запущены контейнеры из `2-container.md` и как код туда попадает.
Внешние API для команд показаны одним блоком, подробно они в `2-container.md`. База данных Supabase не нарисована — бот её не использует.

```mermaid
flowchart TB
    user["👤 <b>Пользователь</b><br/><small>Пишет боту в Telegram</small>"]
    dev["👤 <b>Разработчик</b><br/><small>Деплоит и настраивает бота</small>"]

    subgraph devMachine["Компьютер разработчика [macOS]"]
        source["<b>Репозиторий</b><br/><small>[supabase/]</small><br/><small>functions, src, assets, config.jsonc</small>"]
        envFile[("<b>.env.production</b><br/><small>[Файл, не в git]</small><br/><small>Исходные значения секретов</small>")]
        cli["<b>Supabase CLI</b><br/><small>[supabase functions deploy]</small>"]
        docker["<b>Docker</b><br/><small>[Сборка функций]</small><br/><small>Без него звуки не попадут в деплой</small>"]
    end

    subgraph supabaseCloud["Supabase Cloud [проект, https://&lt;project-ref&gt;.supabase.co]"]
        subgraph edgeRuntime["Edge Runtime [Deno 2, /functions/v1/*, verify_jwt = false]"]
            webhookFn["<b>telegram-webhook</b><br/><small>[Edge Function]</small><br/><small>POST, защита — секрет вебхука</small>"]
            sounds[("<b>assets/zogzog-sounds</b><br/><small>[static_files]</small><br/><small>Внутри сборки telegram-webhook</small>")]
            startupFn["<b>telegram-bot-startup</b><br/><small>[Edge Function]</small><br/><small>GET, без авторизации</small>"]
            pingFn["<b>ping</b><br/><small>[Edge Function]</small><br/><small>GET, без авторизации</small>"]
            healthFn["<b>health</b><br/><small>[Edge Function]</small><br/><small>GET, без авторизации</small>"]
        end
        secrets[("<b>Supabase Secrets</b><br/><small>TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET,<br/>WEBHOOK_URL, WEATHER_API_KEY, GEOAPIFY_API_KEY</small>")]
    end

    telegram["<b>Telegram</b><br/><small>Bot API</small>"]
    externalApis["<b>Внешние API</b><br/><small>WeatherAPI.com, Frankfurter, Geoapify,<br/>JokeAPI, Dog CEO</small>"]

    %% деплой
    dev -- "Запускает деплой" --> cli
    cli -- "Берёт код и config.jsonc" --> source
    cli -- "Собирает функции" --> docker
    cli -- "functions deploy<br/>[HTTPS]" --> edgeRuntime
    cli -- "Читает значения" --> envFile
    cli -- "secrets set<br/>[HTTPS]" --> secrets

    %% настройка и проверка
    dev -- "1 раз после деплоя<br/>[HTTPS GET]" --> startupFn
    dev -- "Проверка<br/>[HTTPS GET]" --> pingFn
    dev -- "Проверка<br/>[HTTPS GET]" --> healthFn
    startupFn -- "setWebhook, setMyCommands<br/>[HTTPS]" --> telegram

    %% работа
    user -- "Команды" --> telegram
    telegram <-- "Апдейты [HTTPS POST],<br/>ответы бота [HTTPS]" --> webhookFn
    webhookFn -- "Данные для команд<br/>[HTTPS / JSON]" --> externalApis
    webhookFn -- "Читает mp3" --> sounds
    secrets -- "Переменные окружения" --> webhookFn
    secrets -- "Переменные окружения" --> startupFn

    classDef person fill:#08427b,stroke:#052e56,color:#fff
    classDef container fill:#1f4e79,stroke:#85bbf0,color:#fff
    classDef ext fill:#4a4a4a,stroke:#999,color:#fff
    class user,dev person
    class source,envFile,cli,docker,webhookFn,startupFn,pingFn,healthFn,sounds,secrets container
    class telegram,externalApis ext
    style devMachine fill:none,stroke:#444,stroke-dasharray:5 5
    style supabaseCloud fill:none,stroke:#444,stroke-dasharray:5 5
    style edgeRuntime fill:none,stroke:#5d82a8,stroke-dasharray:3 3
```

**Легенда:** 🟦 тёмно-синий — человек · 🟦 синий с голубой рамкой — контейнер или инструмент (цилиндр = хранилище) · ⬛ тёмно-серый — внешняя система · пунктир — среда, где это запущено.

## Порядок деплоя
1. Запустить Docker. Без него CLI собирает функции на сервере, и `static_files` (звуки) в деплой не попадают.
2. Секреты: `supabase secrets set --env-file .env.production`. `.env.local` не подходит: в нём `WEBHOOK_URL` локального туннеля. Файл `.env.production` и Supabase Secrets не связаны: поменял ключ в одном месте — обнови в другом.
3. `supabase functions deploy`
4. Проверить: `GET /functions/v1/ping`
5. Если поменялись адрес, секрет вебхука или меню команд: `GET /functions/v1/telegram-bot-startup`

## Open questions
- `telegram-bot-startup` доступна без авторизации: вызвать её может любой. Закрыть ключом?
