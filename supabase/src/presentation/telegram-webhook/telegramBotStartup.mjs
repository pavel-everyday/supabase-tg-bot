import { config } from '../../config/config.mjs';
import { telegramBotApiClient } from '../telegram-bot-api/telegramBotApiClient.mjs';
import { telegramCommandRouter } from '../telegram-commands/telegramCommandRouter.mjs';

// ─── PRESENTATION: TELEGRAM BOT STARTUP ───────────────────────
// Куда слать апдейты + меню команд, логи. Ошибки не бросает: true — настроено, false — ошибка (она в логах).
export const telegramBotStartup = {
  async run() {
    try {
      await telegramBotApiClient.setWebhook(config.webhookUrl, config.telegramWebhookSecret);
      console.log(`Вебхук: ${config.webhookUrl}`);

      await telegramBotApiClient.setMyCommands(telegramCommandRouter.getCommandMenu());
      console.log('Меню команд обновлено');
      return true;
    } catch (err) {
      console.error('Ошибка настройки бота:', err.message);
      return false;
    }
  },
};
