import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { telegramBotStartup } from "../../src/presentation/telegram-webhook/telegramBotStartup.mjs";

// ─── PRESENTATION: GET   /functions/v1/telegram-bot-startup ────
// Вместо httpServer.start(): порт слушает Supabase, настройку бота запускаем этим запросом (после деплоя)
export default {
  fetch: withSupabase({ auth: "none" }, async (req) => {
    if (req.method !== "GET") {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    // Детали ошибки — только в логах
    const isConfigured = await telegramBotStartup.run();
    return Response.json({ ok: isConfigured }, { status: isConfigured ? 200 : 500 });
  }),
};