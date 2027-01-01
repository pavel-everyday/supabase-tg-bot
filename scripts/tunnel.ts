// Туннель cloudflared в фоне: deno task tunnel:up / tunnel:down
const LOCAL_URL = "http://localhost:54321";
const WEBHOOK_PATH = "/functions/v1/telegram-webhook";
const ENV_FILE = ".env.local";
const STATE_DIR = ".dev"; // в .gitignore
const PID_FILE = `${STATE_DIR}/tunnel.pid`;
const LOG_FILE = `${STATE_DIR}/tunnel.log`;
const START_TIMEOUT_MS = 30_000;

const TUNNEL_URL_REGEX = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/;
const TUNNEL_CONNECTED_REGEX = /Registered tunnel connection/;
const WEBHOOK_URL_LINE_REGEX = /^WEBHOOK_URL=.*$/m;

async function readIfExists(path: string): Promise<string> {
  try {
    return await Deno.readTextFile(path);
  } catch (err) {
    if (err instanceof Deno.errors.NotFound) return "";
    throw err;
  }
}

// PID нашего туннеля, если он ещё работает. Имя проверяем: после перезагрузки PID может занять чужой процесс
async function findRunningPid(): Promise<number | null> {
  const pid = Number(await readIfExists(PID_FILE));
  if (!pid) return null;
  const { stdout } = await new Deno.Command("ps", { args: ["-p", String(pid), "-o", "comm="] }).output();
  return new TextDecoder().decode(stdout).includes("cloudflared") ? pid : null;
}

async function waitForUrl(): Promise<string> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const log = await readIfExists(LOG_FILE);
    const url = log.match(TUNNEL_URL_REGEX)?.[0];
    if (url && TUNNEL_CONNECTED_REGEX.test(log)) return url;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Туннель не поднялся за ${START_TIMEOUT_MS / 1000} с, смотри ${LOG_FILE}`);
}

async function saveWebhookUrl(webhookUrl: string) {
  const env = await Deno.readTextFile(ENV_FILE);
  if (!WEBHOOK_URL_LINE_REGEX.test(env)) throw new Error(`В ${ENV_FILE} нет строки WEBHOOK_URL=`);
  await Deno.writeTextFile(ENV_FILE, env.replace(WEBHOOK_URL_LINE_REGEX, `WEBHOOK_URL=${webhookUrl}`));
}

async function up() {
  if (await findRunningPid()) {
    console.log("Туннель уже работает");
  } else {
    await Deno.mkdir(STATE_DIR, { recursive: true });
    await Deno.writeTextFile(LOG_FILE, "");
    // detached: туннель живёт после выхода скрипта и не умирает от Ctrl+C
    const child = new Deno.Command("cloudflared", {
      args: ["tunnel", "--url", LOCAL_URL, "--logfile", LOG_FILE],
      stdin: "null",
      stdout: "null",
      stderr: "null",
      detached: true,
    }).spawn();
    child.unref();
    await Deno.writeTextFile(PID_FILE, String(child.pid));
  }

  try {
    const webhookUrl = (await waitForUrl()) + WEBHOOK_PATH;
    await saveWebhookUrl(webhookUrl);
    console.log(`WEBHOOK_URL в ${ENV_FILE}: ${webhookUrl}`);
  } catch (err) {
    await down();
    throw err;
  }
}

async function down() {
  const pid = await findRunningPid();
  if (pid) Deno.kill(pid, "SIGTERM");
  await Deno.remove(PID_FILE).catch(() => {});
  console.log(pid ? "Туннель остановлен" : "Туннель не запущен");
}

const actions: Record<string, () => Promise<void>> = { up, down };
const action = actions[Deno.args[0]];
if (!action) {
  console.error("Использование: tunnel.ts up|down");
  Deno.exit(1);
}
try {
  await action();
} catch (err) {
  console.error((err as Error).message);
  Deno.exit(1);
}
