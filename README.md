# Telegram-бот на Supabase Edge Functions

Бот показывает погоду, конвертирует валюты, ищет аптеки рядом, присылает шутки и фото собак.

**Стек:** Supabase Edge Functions (Deno 2), Telegram Bot API через вебхук. Базы данных у бота нет.

## Команды бота

| Команда | Что делает | Откуда данные | ТЗ |
|---|---|---|---|
| `/start` | Приветствие и примеры команд | – | – |
| `/convert 100 USD EUR` | Конвертация валют | Frankfurter | [01-converter](docs/specs/01-converter/01-converter.md) |
| `/weather Москва` | Погода в городе | WeatherAPI.com | [02-weather](docs/specs/02-weather/02-weather.md) |
| `/pharmacy` | Ближайшие аптеки по геолокации | Geoapify | [03-pharmacy](docs/specs/03-pharmacy/03-pharmacy.md) |
| `/joke` или `/joke <категория>` | Случайная шутка | JokeAPI | [04-joke](docs/specs/04-joke/04-joke.md) |
| `/dog` | Случайное фото собаки | Dog CEO | [05-dog](docs/specs/05-dog/05-dog.md) |
| `/ping` | Проверка, что бот отвечает | – | – |
| `/zogzog` | Случайный звук из Warcraft | mp3 из `supabase/assets` | – |

## Как это устроено

```mermaid
flowchart LR
    tg["Telegram"] -- "апдейт (POST)" --> fn["functions/<br/>telegram-webhook"]
    subgraph src["supabase/src"]
        p["presentation<br/><small>команды, тексты, Bot API</small>"] --> a["application<br/><small>логика</small>"] --> ad["adapters<br/><small>внешние данные</small>"]
    end
    fn --> p
    ad --> api["Внешние API"]
    p -- "ответ" --> tg
```

Вебхук сразу отвечает Telegram `200`, а команду выполняет в фоне.

| Edge Function | Метод | Зачем |
|---|---|---|
| `telegram-webhook` | POST | Принимает апдейты. Защита: секрет в заголовке |
| `telegram-bot-startup` | GET | Регистрирует вебхук и меню команд |
| `ping`, `health` | GET | Проверка, что функции работают |

```
supabase/functions/   точки входа (Edge Functions)
supabase/src/         код бота: presentation → application → adapters
supabase/assets/      звуки для /zogzog
scripts/              туннель для локальной разработки
docs/specs/           ТЗ и сценарии пользователя
docs/c4/              архитектура
```

Подробнее: [контекст](docs/c4/1-context.md) · [контейнеры](docs/c4/2-container.md) · [компоненты](docs/c4/3-component.md) · [деплой](docs/c4/deployment.md)

## Локальный запуск

**Нужны:** [Docker](https://www.docker.com/), [Deno](https://deno.com/), [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/). Проверено на macOS.

1. Создать отдельного бота для разработки в [@BotFather](https://t.me/BotFather). С токеном рабочего бота локальный запуск заберёт его вебхук себе.
2. Скопировать настройки и заполнить ключи. Где их взять, написано в самом файле. `WEBHOOK_URL` заполнится сам.
   ```sh
   cp .env.example .env.local
   ```
3. Запустить Docker, затем:
   ```sh
   deno task dev:start
   ```
4. Написать боту `/start`.

```
deno task dev:start
  ├─ start       Supabase в Docker
  ├─ tunnel:up   публичный адрес → WEBHOOK_URL в .env.local
  ├─ webhook     сообщает адрес Telegram
  └─ serve       функции + логи
```

| Команда | Что делает |
|---|---|
| `deno task dev:start` | Запустить всё |
| `deno task dev:debug` | То же, но с отладчиком |
| `Ctrl+C` | Остановить только функции ⚠️ |
| `deno task stop` | Остановить Supabase, туннель продолжит работать |
| `deno task tunnel:down` | Остановить туннель. Делать редко: Cloudflare ограничивает создание новых |
| `deno task ping` | Проверить, что функции отвечают |

Логи также видны в Studio: http://localhost:54323

### Отладка в Chrome

1. `deno task dev:debug`
2. Отправить боту любую команду: функция появится в списке после первого запроса.
3. Открыть `chrome://inspect` → **Configure…** → добавить `localhost:8083`.
4. Открыть `telegram-webhook` → **inspect**, поставить breakpoint и отправить команду ещё раз.

У каждой функции свой инспектор. Все команды бота выполняются в `telegram-webhook`.

## Деплой

Настройки для облака настроенны в UI SupaBase или через `.env.production`. Шаги: [docs/c4 или через `.env.productiond.eployment.md](docs/c4/deployment.md#порядок-деплоя).

## Известные ограничения

- Автотестов нет, проверка ручная.
- `telegram-bot-startup` доступна без авторизации.