// Автопостинг новости в мессенджер MAX через наш РФ-сайт (onreza-облако РФ).
// GitHub Actions (за рубежом) не может обращаться к platform-api2.max.ru напрямую,
// поэтому вызывает этот endpoint на сайте, и уже он постит в MAX.
// Конфигурация из env (секретов GitHub):
//   MAX_ENABLED   — "1" включить
//   MAX_POST_URL  — наш endpoint, напр. https://bclg.ru/api/max-post
//   MAX_POST_KEY  — X-Token для авторизации на endpoint
//   SITE_URL      — базовый URL сайта

export async function postToMax(article, { lang = "ru" } = {}) {
  if (process.env.MAX_ENABLED !== "1") return false;
  const url = process.env.MAX_POST_URL || "https://bclg.ru/api/max-post";
  const key = process.env.MAX_POST_KEY;
  if (!key) {
    console.log("[MAX] MAX_POST_KEY не настроен, пропуск");
    return false;
  }

  const siteUrl = process.env.SITE_URL || "https://bclg.ru";
  const text =
    `${article.title}\n\n` +
    `${article.excerpt || ""}\n\n` +
    `Подробнее: ${siteUrl}/news/${article.slug}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Token": key },
      body: JSON.stringify({ text }),
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || (j && j.ok === false)) {
      console.log(`[MAX] ошибка endpoint: ${res.status} ${JSON.stringify(j).slice(0, 200)}`);
      return false;
    }
    console.log(`[MAX] опубликовано через РФ-сайт: ${article.title}`);
    return true;
  } catch (e) {
    console.log(`[MAX] исключение: ${e.message}`);
    return false;
  }
}