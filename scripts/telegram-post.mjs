// Автопостинг новости в Telegram-каналы.
// Использует Bot API: POST https://api.telegram.org/bot<TOKEN>/sendMessage
// Конфигурация из env (секретов GitHub):
//   TG_BOT_TOKEN        — токен бота
//   TG_CHANNEL_RU       — chat_id русского канала (-100...) или @username
//   TG_CHANNEL_EN       — chat_id английского канала (опционально)
//   TG_ENABLED          — "1" включить, иначе пропустить
// Работает через https (универсально, без зависимости от провайдера LLM).

export async function postToTelegram(article, { lang = "ru" } = {}) {
  const token = process.env.TG_BOT_TOKEN;
  const channel = lang === "en" ? process.env.TG_CHANNEL_EN : process.env.TG_CHANNEL_RU;
  if (process.env.TG_ENABLED !== "1") return false;
  if (!token || !channel) {
    console.log("[TG] token/channel не настроен, пропуск");
    return false;
  }

  // Формируем текст: заголовок + анонс + ссылка на сайт
  const siteUrl = process.env.SITE_URL || "https://bclg.ru";
  const text =
    `${article.title}\n\n` +
    `${article.excerpt || ""}\n\n` +
    `👉 ${siteUrl}/news/${article.slug}`;

  try {
    const body = JSON.stringify({ chat_id: channel, text, disable_web_page_preview: false });
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (res.ok) {
      console.log(`[TG] опубликовано в ${channel}: ${article.title}`);
      return true;
    }
    const err = await res.text();
    console.log(`[TG] ошибка ${res.status}: ${err.slice(0, 200)}`);
    return false;
  } catch (e) {
    console.log(`[TG] исключение: ${e.message}`);
    return false;
  }
}