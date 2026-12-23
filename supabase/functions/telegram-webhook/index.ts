import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { config } from "../../src/config/config.mjs";
import { telegramCommandRouter } from "../../src/presentation/telegram-commands/telegramCommandRouter.mjs";

// Глобальный объект Supabase Runtime: functions-js не объявляет его глобально
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

// ─── PRESENTATION: POST /functions/v1/telegram-webhook ────────
// auth "none": Telegram не шлёт ключи Supabase, вместо них проверяем секрет вебхука
export default {
  fetch: withSupabase({ auth: "none" }, async (req) => {
    if (req.method !== "POST") {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    // Пропускаем дальше, только если запрос правда от Telegram
    const secret = req.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secret !== config.telegramWebhookSecret) {
      return new Response("forbidden", { status: 403 });
    }

    try {
      const update = await req.json();
      // Не ждём обработку: Telegram должен сразу получить 200, иначе пришлёт апдейт повторно.
      // waitUntil: Supabase не остановит функцию, пока обработка не закончится
      EdgeRuntime.waitUntil(
        telegramCommandRouter
          .handleUpdate(update)
          .catch((err: Error) => console.error("Ошибка обработки апдейта:", err.message)),
      );
      return new Response("ok");
    } catch (err) {
      // Логируем, наружу детали не отдаём
      console.error("Ошибка вебхука:", (err as Error).message);
      return Response.json({ error: "internal server error" }, { status: 500 });
    }
  }),
};
