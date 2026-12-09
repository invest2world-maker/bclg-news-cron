// Автопостинг новости в мессенджер MAX (боту в диалог или канал).
// API MAX: POST https://platform-api2.max.ru/messages?chat_id=<id>
// Конфигурация из env (секретов GitHub):
//   MAX_TOKEN      — токен бота MAX
//   MAX_CHAT_ID    — chat_id (сейчас диалог бота; канал позже)
//   MAX_ENABLED    — "1" включить
// Reject подпись: нет (только Authorization-токен)

export async function postToMax(article, { lang = "ru" } = {}) {
  const token = process.env.MAX_TOKEN;
  const chatId = process.env.MAX_CHAT_ID;
  if (process.env.MAX_ENABLED !== "1") return false;
  if (!token || !chatId) {
    console.log("[MAX] token/chat_id не настроен, пропуск");
    return false;
  }

  const siteUrl = process.env.SITE_URL || "https://bclg.ru";
  const text =
    `${article.title}\n\n` +
    `${article.excerpt || ""}\n\n` +
    `👉 ${siteUrl}/news/${article.slug}`;

  try {
    const params = new URLSearchParams({ chat_id: String(chatId) });
    const res = await fetch(`https://platform-api2.max.ru/messages?${params.toString()}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token },
      body: JSON.stringify({ text, notify: true }),
    });
    const j = await res.json().catch(() => null);
    if (j && j.success === false) {
      console.log(`[MAX] ошибка: ${j.message || j.code}`);
      return false;
    }
    if (!res.ok) {
      console.log(`[MAX] HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return false;
    }
    console.log(`[MAX] опубликовано (chat ${chatId}): ${article.title}`);
    return true;
  } catch (e) {
    console.log(`[MAX] исключение: ${e.message}`);
    return false;
  }
}