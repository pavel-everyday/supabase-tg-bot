# Weather Bot — C4 Container

C4 уровень 2 — Container: из чего состоит система.
Каждая Edge Function деплоится отдельно, код в `supabase/src` у них общий. Где что запущено — в `deployment.md`.

```mermaid
flowchart TB
    user["👤 <b>Пользователь</b><br/><small>Пишет боту в Telegram</small>"]
    admin["👤 <b>Админ</b><br/><small>Настраивает бота и проверяет, жив ли он</small>"]

    telegram["<b>Telegram</b><br/><small>Bot API</small>"]
    weatherApi["<b>WeatherAPI.com</b><br/><small>current.json</small>"]
    frankfurter["<b>Frankfurter</b><br/><small>api.frankfurter.dev/v2/rate</small>"]
    geoapify["<b>Geoapify Places</b><br/><small>api.geoapify.com/v2/places</small>"]
    jokeApi["<b>JokeAPI</b><br/><small>v2.jokeapi.dev/joke</small>"]
    dogApi["<b>Dog CEO</b><br/><small>dog.ceo/api/breeds/image/random</small>"]

    subgraph botSystem["Weather Bot"]
        subgraph functions["Edge Functions [Supabase Edge Runtime, Deno 2]"]
            webhookFn["<b>telegram-webhook</b><br/><small>[Edge Function]</small><br/><small>Приём апдейтов + вся логика бота, 3 слоя</small>"]
            subgraph serviceFunctions["Служебные функции — не для пользователей"]
                startupFn["<b>telegram-bot-startup</b><br/><small>[Edge Function]</small><br/><small>GET: настраивает вебхук + меню команд</small>"]
                pingFn["<b>ping</b><br/><small>[Edge Function]</small><br/><small>GET: pong + uptime в секундах</small>"]
                healthFn["<b>health</b><br/><small>[Edge Function]</small><br/><small>GET: статус + uptime в минутах</small>"]
            end
        end
        secrets[("<b>Supabase Secrets</b><br/><small>[Переменные окружения]</small><br/><small>Токен, секрет и адрес вебхука,<br/>ключи WeatherAPI и Geoapify</small>")]
        sounds[("<b>assets/zogzog-sounds</b><br/><small>[mp3 + sounds.json, static_files]</small><br/><small>Звуки для /zogzog</small>")]
    end

    user -- "Команды" --> telegram
    admin -- "GET /functions/v1/*<br/>[HTTPS]" --> serviceFunctions
    telegram -- "POST /functions/v1/telegram-webhook<br/>+ секрет в заголовке [HTTPS]" --> webhookFn
    webhookFn -- "sendMessage, sendAudio, sendVenue, sendPhoto<br/>[HTTPS]" --> telegram
    startupFn -- "setWebhook, setMyCommands<br/>[HTTPS]" --> telegram
    webhookFn -- "Текущая погода<br/>[HTTPS / JSON]" --> weatherApi
    webhookFn -- "Курс валют<br/>[HTTPS / JSON]" --> frankfurter
    webhookFn -- "5 ближайших аптек<br/>[HTTPS / JSON]" --> geoapify
    webhookFn -- "Случайная шутка<br/>[HTTPS / JSON]" --> jokeApi
    webhookFn -- "Случайное фото собаки<br/>[HTTPS / JSON]" --> dogApi
    webhookFn -- "Читает при старте" --> secrets
    startupFn -- "Читает при старте" --> secrets
    webhookFn -- "Читает mp3" --> sounds

    classDef person fill:#08427b,stroke:#052e56,color:#fff
    classDef container fill:#1f4e79,stroke:#85bbf0,color:#fff
    classDef ext fill:#4a4a4a,stroke:#999,color:#fff
    class user,admin person
    class webhookFn,startupFn,pingFn,healthFn,secrets,sounds container
    class telegram,weatherApi,frankfurter,geoapify,jokeApi,dogApi ext
    style botSystem fill:none,stroke:#444,stroke-dasharray:5 5
    style functions fill:none,stroke:#5d82a8,stroke-dasharray:3 3
    style serviceFunctions fill:none,stroke:#a8825d,stroke-dasharray:3 3
```

**Легенда:** 🟦 тёмно-синий — человек · 🟦 синий с голубой рамкой — контейнер (цилиндр = хранилище) · ⬛ тёмно-серый — внешняя система · пунктир — граница системы и группы функций (оранжевый — служебные).
