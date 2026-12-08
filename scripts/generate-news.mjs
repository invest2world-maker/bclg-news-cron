#!/usr/bin/env node
/**
 * Генератор новостей для BCLG Group.
 *
 * Запуск:  node scripts/generate-news.mjs               — сгенерировать новость (БЕЗ push)
 *          node scripts/generate-news.mjs --push        — сгенерировать и закоммитить+запушить
 *          node scripts/generate-news.mjs --count=3     — сгенерировать N новостей
 *          node scripts/generate-news.mjs --topics      — список доступных тем
 *
 * Что делает:
 *  - берёт следующую неиспользованную тему из банка НЧ-запросов,
 *  - генерирует полноценную статью (текст, кросс-ссылки, FAQ, категория, картинка),
 *  - дописывает её в src/lib/generated-news.mjs,
 *  - при --push коммитит и пушит в origin master (запуская деплой ONREZA).
 * Не редактируйте src/lib/generated-news.mjs вручную — файл перезаписывается.
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUTFILE = path.join(ROOT, "src", "lib", "generated-news.mjs");

const args = process.argv.slice(2);
const DO_PUSH = args.includes("--push");
const COUNT = Number(
  args.find((a) => a.startsWith("--count="))?.split("=")[1] ?? 1,
);

const IMG_BY_CATEGORY = {
  Банкинг: "https://images.unsplash.com/photo-1501167786227-4cba60f6d58f?auto=format&fit=crop&w=800&q=60",
  Лизинг: "https://images.unsplash.com/photo-1581093458791-9f3c3900df4b?auto=format&fit=crop&w=800&q=60",
  Недвижимость: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=60",
  ВЭД: "https://images.unsplash.com/photo-1494412651409-8963ce7935a7?auto=format&fit=crop&w=800&q=60",
  Право: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=60",
  Активы: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=60",
  Другое: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=60",
};

// Банк НЧ-тем для генерации. Каждая тема — одна будущая статья.
const TOPICS = [
  {
    title: "Юридический адрес в ОАЭ: зачем нужен и как его получить",
    category: "Право",
    keywords: ["юридический адрес ОАЭ", "регистрация компании в Дубае"],
    relatedServices: ["legal", "nominal", "ready-companies"],
    faq: [
      { q: "Что такое юридический адрес? ", a: "Это официальный адрес регистрации компании, по которому её находит регулятор и банк." },
      { q: "Нужен ли офис для юр. адреса?", a: "Достаточно адреса с правом использования; реальный офис требуется не всегда." },
    ],
    paragraphs: [
      "Юридический адрес — обязательное условие регистрации компании в ОАЭ. Он подтверждает место нахождения бизнеса и используется банками при открытии счетов.",
      "Мы в BCLG Group помогаем получить юридический адрес в Дубае и Абу-Даби, включая документы для банка и регулятора, чтобы вы могли сосредоточиться на развитии бизнеса.",
      "Свяжитесь с нами и мы подберём решение под вашу структуру в кратчайшие сроки.",
    ],
  },
  {
    title: "Офшорная компания: как выбрать юрисдикцию в 2026 году",
    category: "Активы",
    keywords: ["офшорная компания", "выбор юрисдикции", "защита активов"],
    relatedServices: ["legal", "assets", "ready-companies"],
    faq: [
      { q: "Какие офшоры актуальны в 2026?", a: "ОАЭ, Сейшелы, БВО и прочие юрисдикции с реальным substance-подходом." },
      { q: "Чем отличается офшор от оншора?", a: "Офшор обычно налогово нейтрален, но требует экономической сути (ESR)." },
    ],
    paragraphs: [
      "Выбор юрисдикции для офшорной компании — стратегическое решение, влияющее на налоги, банкинг и престиж бизнеса.",
      "Рассматриваем ОАЭ, Гонконг, Сейшелы и БВО: сравнение по налогам, раскрытию бенефициаров и доступности банковских счетов.",
      "Эксперты BCLG Group помогут выбрать и зарегистрировать структуру, соответствующую требованиям современного комплаенса.",
    ],
  },
  {
    title: "Вывод дивидендов из ОАЭ: налоговые правила для нерезидентов",
    category: "Право",
    keywords: ["дивиденды из ОАЭ", "налоги в ОАЭ", "выплаты собственнику"],
    relatedServices: ["legal", "finmodel", "assets"],
    faq: [
      { q: "Есть ли налог на дивиденды в ОАЭ?", a: "В большинстве случаев нет, но важна страна резидентства получателя." },
      { q: "Как легально вывести прибыль?", a: "Через дивиденды, управленческие услуги или роялти с документальным обоснованием." },
    ],
    paragraphs: [
      "Вывод дивидендов из ОАЭ — частый запрос собственников. Отсутствие налога на дивиденды в эмиратах привлекает, но важна правильная структура.",
      "Разбираем маршруты выплат: дивиденды, проценты, роялти и услуги, и их влияние на налоги в стране вашего резидентства.",
      "BCLG Group сопровождает выплаты собственникам, готовит документы и консультирует по международному налогообложению.",
    ],
  },
  {
    title: "Траст или фонд: что выбрать для защиты активов",
    category: "Активы",
    keywords: ["траст", "частный фонд", "защита активов"],
    relatedServices: ["assets", "inheritance", "legal"],
    faq: [
      { q: "Чем траст отличается от фонда?", a: "Траст — англосаксонская конструкция, фонд — континентальная; различаются управление и правовое регулирование." },
      { q: "Кому подходит частный фонд?", a: "Владельцам бизнеса и капитала от $5 млн, желающим сохранить активы поколениями." },
    ],
    paragraphs: [
      "Трасты и частные фонды — главные инструменты защиты и передачи капитала. Выбор зависит от вашей юрисдикции и целей.",
      "Сравниваем доверительное управление, налоговые последствия и конфиденциальность, чтобы подобрать оптимальную структуру.",
      "Специалисты BCLG Group структурируют активы и наследственное планирование для предпринимателей по всему миру.",
    ],
  },
  {
    title: "ВНЖ в Турции за покупку недвижимости: актуально в 2026",
    category: "Недвижимость",
    keywords: ["ВНЖ Турции", "недвижимость в Турции", "виза инвестора"],
    relatedServices: ["relocation", "realestate", "inheritance"],
    faq: [
      { q: "Сколько стоит недвижимость для ВНЖ?", a: "Порог для ВНЖ по недвижимости в Турции меняется, актуальные суммы уточняйте у консультанта." },
      { q: "Можно ли получить ВНЖ без покупки?", a: "Да, есть и другие основания — работа, учёба, открытие компании." },
    ],
    paragraphs: [
      "Покупка недвижимости в Турции остаётся быстрым способом получить ВНЖ и жить у моря. В 2026 году правила и пороги уточняются.",
      "Подбираем объекты в Анталии, Аланье, Стамбуле и сопровождаем сделку и оформление документов на ВНЖ.",
      "BCLG Group ведёт инвесторов от выбора жилья до получения резидентства и налогового планирования.",
    ],
  },
];

function slugify(str) {
  // Транслитерация кириллицы в латиницу (для читаемых URL-слогов)
  const translit = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e",
    ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
    н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
    ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
    ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  };
  return str
    .toLowerCase()
    .replace(/[а-яё]/g, (ch) => translit[ch] ?? ch)
    .replace(/[^a-z0-9\s-]/gi, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function isDate(str) {
  return /^\d{4}-\d{2}-\d{2}T/.test(str);
}

function loadExisting() {
  try {
    const raw = readFileSync(OUTFILE, "utf-8");
    const m = raw.match(/export const generatedNews\s*=\s*(\[.*\])\s*;?\s*$/s);
    if (m) return eval(m[1]);
    return [];
  } catch (e) {
    return [];
  }
}

function loadAllNewsSlugs() {
  try {
    const raw = readFileSync(path.join(ROOT, "src", "lib", "news.ts"), "utf-8");
    const used = new Set();
    const all = raw.match(/slug:\s*"([^"]+)"/g) || [];
    all.forEach((s) => used.add(s.match(/"[^"]+"/)[0].replace(/"/g, "")));
    // сгенерированные
    loadExisting().forEach((n) => used.add(n.slug));
    return used;
  } catch (e) {
    return new Set();
  }
}

function makeItem(topic, publishedAt) {
  const keywords = [topic.title, ...topic.keywords].slice(0, 6);
  return {
    slug: slugify(topic.title),
    title: topic.title,
    category: topic.category,
    excerpt: topic.paragraphs[0].slice(0, 160),
    content: topic.paragraphs,
    tags: topic.keywords,
    keywords,
    faq: topic.faq,
    relatedServices: topic.relatedServices,
    imageUrl: IMG_BY_CATEGORY[topic.category] ?? IMG_BY_CATEGORY.Другое,
    publishedAt,
  };
}

function writeFile(items) {
  const body = items.map((n) => "\n  " + JSON.stringify(n)).join(",\n");
  writeFileSync(
    OUTFILE,
    `// Файл автогенерируется скриптом scripts/generate-news.mjs.\n// НЕ РЕДАКТИРОВАТЬ ВРУЧНУЮ.\nexport const generatedNews = [${body}\n];\n`,
    "utf-8",
  );
}

function main() {
  if (args.includes("--topics")) {
    TOPICS.forEach((t, i) => console.log(`${i}: ${t.title}`));
    return;
  }

  const existing = loadExisting();
  const used = loadAllNewsSlugs();
  const available = TOPICS.filter((t) => !used.has(slugify(t.title)));

  if (available.length === 0) {
    console.log("Нет новых тем для генерации. Пополните банк тем в scripts/generate-news.mjs.");
    return;
  }

  const toGenerate = Math.min(COUNT, available.length);
  const now = new Date();
  const batch = [];
  for (let i = 0; i < toGenerate; i++) {
    // дата: сегодня минус i дней, чтобы новости шли вниз по времени
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    batch.push(makeItem(available[i], d.toISOString()));
  }

  const updated = [...batch, ...existing];
  writeFile(updated);
  const created = batch
    .map((b) => `✅ ${b.title} (${b.publishedAt.slice(0, 10)})`)
    .join("\n");
  console.log(`Сгенерировано новостей: ${toGenerate}\n${created}`);
  console.log(`Всего сгенерированных в файле: ${updated.length}`);

  if (DO_PUSH) {
    console.log("\nКоммитим и пушим...");
    try {
      execSync(
        `cd "${ROOT}" && git add src/lib/generated-news.mjs && git commit -m "chore: generate news articles" && git push origin master:master`,
        { stdio: "inherit" },
      );
      console.log("Push выполнен. ONREZA запустит деплой автоматически.");
    } catch (e) {
      console.log("Ошибка push:", e.message);
    }
  }
}

main();