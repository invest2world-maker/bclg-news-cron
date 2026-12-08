// Автопостинг новости на стену VK-группы (bclg_ru, id 240943302).
// Использует VK API: POST https://api.vk.com/method/wall.post
// Конфигурация из env (секретов GitHub):
//   VK_TOKEN      — сервисный ключ ВК с правом wall
//   VK_GROUP_ID   — id группы (240943302) или -240943302 (для owner_id)
//   VK_ENABLED    — "1" включить
//   SITE_URL      — базовый адрес сайта
// Работает через https (на GitHub-раннере).

export async function postToVk(article, { lang = "ru" } = {}) {
  const token = process.env.VK_TOKEN;
  const groupId = process.env.VK_GROUP_ID || "240943302";
  if (process.env.VK_ENABLED !== "1") return false;
  if (!token) {
    console.log("[VK] token не настроен, пропуск");
    return false;
  }

  const siteUrl = process.env.SITE_URL || "https://bclg.ru";
  const ownerId = /^-/.test(String(groupId)) ? groupId : "-" + String(groupId).replace(/^club/, "");
  const message =
    `${article.title}\n\n` +
    `${article.excerpt || ""}\n\n` +
    `Подробнее: ${siteUrl}/news/${article.slug}`;

  try {
    const params = new URLSearchParams();
    params.set("v", "5.199");
    params.set("owner_id", ownerId);
    params.set("from_group", "1");
    params.set("message", message);
    params.set("access_token", token);

    const res = await fetch("https://api.vk.com/method/wall.post?" + params.toString(), {
      method: "POST",
    });
    const j = await res.json();
    if (j.error) {
      console.log(`[VK] ошибка ${j.error.error_code}: ${j.error.error_msg}`);
      return false;
    }
    console.log(`[VK] опубликовано на стене ${ownerId}: ${article.title}`);
    return true;
  } catch (e) {
    console.log(`[VK] исключение: ${e.message}`);
    return false;
  }
}