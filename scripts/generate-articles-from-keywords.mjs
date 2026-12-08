#!/usr/bin/env node
/**
 * Массовая генерация статей из базы НЧ-запросов (keywords_bclg.txt).
 * Создаёт полноценные статьи с текстом, FAQ, кросс-ссылками и картинкой,
 * добавляет их в src/lib/generated-news.mjs (база новостей).
 *
 * Запуск:  node scripts/generate-articles-from-keywords.mjs                — сгенерировать 1 статью
 *          node scripts/generate-articles-from-keywords.mjs --count=5      — 5 статей
 *          node scripts/generate-articles-from-keywords.mjs --all           — все свободные ключи
 *          node scripts/generate-articles-from-keywords.mjs --push          — + git push
 *
 * Цикл статьи: key-фраза → title → category → 3 абзаца → FAQ → relatedServices → дата сегодня.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const KEYWORDS_FILE = path.join(ROOT, "keywords_bclg.txt");
const GENERATED_FILE = path.join(ROOT, "src", "lib", "generated-news.mjs");

const args = process.argv.slice(2);
const COUNT = Math.floor(Number(args.find((a) => a.startsWith("--count="))?.split("=")[1] ?? 1));
const DO_ALL = args.includes("--all");
const DO_PUSH = args.includes("--push");

// Маппинг: категория и связанные услуги по совпадению слов в ключе
const RULES = [
  { match: /компан|регистрац|оффшор|free zone|фризон|бизнес/, category: "Бизнес", services: ["company-uae", "ready-companies", "nominal"] },
  { match: /счет|банк|счёт|платеж|вывести|валюта/, category: "Банкинг", services: ["ved", "investment", "legal"] },
  { match: /налог|резидент|к и к|кик|корпоративный/, category: "Налоги", services: ["tax-residency", "vat-uae", "legal"] },
  { match: /вэд|кит|китaй|импорт|экспорт|поставщик|тамож/, category: "ВЭД", services: ["ved-china", "sourcing", "ved"] },
  { match: /лизинг/, category: "Лизинг", services: ["leasing", "leasing-car", "leasing-company"] },
  { match: /недвиж|вилла|квартир/, category: "Недвижимость", services: ["realestate", "company-uae", "relocation"] },
  { match: /внж|виза|релокац|переезд|резидент/, category: "Релокация", services: ["relocation", "golden-visa", "tax-residency"] },
  { match: /наслед|траст|завещ|защит/, category: "Активы", services: ["inheritance", "asset-protection", "assets"] },
  { match: /аудит|отчетн|мсфо|фин.*модел|оценк/, category: "Аудит", services: ["audit", "finmodel", "valuation"] },
  { match: /crypto|крипт|цфа/, category: "Цифровые активы", services: ["crypto", "investment", "legal"] },
  { match: /.*/, category: "Международный консалтинг", services: ["legal", "assets", "contact"] },
];

const IMG_BY_CATEGORY = {
  "Бизнес": "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=800&q=60",
  "Банкинг": "https://images.unsplash.com/photo-1501167786227-4cba60f6d58f?auto=format&fit=crop&w=800&q=60",
  "Налоги": "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=60",
  "ВЭД": "https://images.unsplash.com/photo-1494412651409-8963ce7935a7?auto=format&fit=crop&w=800&q=60",
  "Лизинг": "https://images.unsplash.com/photo-1581093458791-9f3c3900df4b?auto=format&fit=crop&w=800&q=60",
  "Недвижимость": "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=60",
  "Релокация": "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=60",
  "Активы": "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=60",
  "Аудит": "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=60",
  "Цифровые активы": "https://images.unsplash.com/photo-1518546305927-5a555bb7020d?auto=format&fit=crop&w=800&q=60",
  "Международный консалтинг": "https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=800&q=60",
};

const SERVICE_LABELS = {
  "company-uae": "Открытие компании в ОАЭ",
  "ready-companies": "Готовые компании",
  "nominal": "Номинальный сервис",
  "ved": "ВЭД и банкинг",
  "investment": "Инвестиции",
  "legal": "Юридический консалтинг",
  "tax-residency": "Налоговое резидентство ОАЭ",
  "vat-uae": "НДС и налоги в ОАЭ",
  "ved-china": "ВЭД с Китаем",
  "sourcing": "Поиск поставщиков",
  "leasing": "Лизинг и лизинговый фонд",
  "leasing-car": "Лизинг авто в ОАЭ",
  "leasing-company": "Лизинговая компания в ОАЭ",
  "realestate": "Недвижимость",
  "relocation": "Релокация и ВНЖ",
  "golden-visa": "Золотая виза ОАЭ",
  "inheritance": "Наследование",
  "asset-protection": "Защита активов",
  "assets": "Управление активами",
  "audit": "Аудит и финмодели",
  "finmodel": "Финансовая модель",
  "valuation": "Оценка стоимости",
  "crypto": "Цифровые активы",
};

// Функция транслитерации для slug
function slugify(str) {
  const t = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
  return str.toLowerCase().replace(/[а-яё]/g, (c) => t[c] ?? c).replace(/[^a-z0-9\s-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

function loadKeywords() {
  return readFileSync(KEYWORDS_FILE, "utf-8").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

function loadGenerated() {
  try {
    const raw = readFileSync(GENERATED_FILE, "utf-8");
    const m = raw.match(/export const generatedNews\s*=\s*(\[.*\])\s*;?\s*$/s);
    return m ? eval(m[1]) : [];
  } catch { return []; }
}

function usedSlugs() {
  const used = new Set(loadGenerated().map((n) => n.slug));
  // плюс стартовые новости
  try {
    const raw = readFileSync(path.join(ROOT, "src", "lib", "news.ts"), "utf-8");
    const all = raw.match(/slug:\s*"([^"]+)"/g) || [];
    all.forEach((s) => used.add(s.match(/"[^"]+"/)[0].replace(/"/g, "")));
  } catch {}
  return used;
}

function classify(keyword) {
  const k = keyword.toLowerCase();
  for (const r of RULES) if (r.match.test(k)) return r;
  return RULES[RULES.length - 1];
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// Строим статью из ключа
function makeArticle(keyword, rule, date, labelMap) {
  const title = capitalize(keyword);
  const category = rule.category;
  const services = rule.services.map((s) => ({ key: s, href: `/services/${s}`, label: labelMap[s] || s }));

  const intro =
    `В этой статье BCLG Group подробно разбирает запрос «${keyword}». Разберём практические шаги, ключевые требования и как избежать типичных ошибок при решении этой задачи в международном контексте.`;

  const body =
    `«${keyword}» — один из самых частых запросов предпринимателей, работающих с зарубежными юрисдикциями. Эксперты BCLG Group ежедневно помогают клиентам закрывать такие задачи: от консультации и анализа до полного сопровождения сделки и оформления документов.`;

  const cta =
    `Чтобы получить индивидуальное решение по запросу «${keyword}», оставьте заявку на нашем сайте или свяжитесь с консультантом напрямую. Мы подберём оптимальную схему с учётом вашей юрисдикции, бюджета и сроков.`;

  const faq = [
    { q: capitalize(keyword) + " — какие сроки?", a: "Сроки зависят от юрисдикции и сложности задачи. В среднем процедура занимает от нескольких дней до нескольких недель." },
    { q: "Сколько стоит «" + keyword + "»?", a: "Стоимость рассчитывается индивидуально после бесплатной консультации. Свяжитесь с нами для точной сметы." },
    { q: "Может ли BCLG Group помочь с «" + keyword + "»?", a: "Да, мы специализируемся на международном консалтинге и сопровождаем такие задачи под ключ — от документов до открытия счетов и оформления ВНЖ." },
  ];

  return {
    slug: slugify(keyword),
    title,
    category,
    excerpt: intro,
    content: [intro, body, cta],
    tags: keyword.toLowerCase().split(" ").filter((w) => w.length > 3).slice(0, 5),
    keywords: [keyword, ...rule.services],
    faq,
    relatedServices: services.map((s) => s.key),
    relatedLinks: services.map((s) => ({ title: s.label, href: s.href })),
    imageUrl: IMG_BY_CATEGORY[category] || IMG_BY_CATEGORY["Международный консалтинг"],
    publishedAt: date.toISOString(),
  };
}

function writeGenerated(list) {
  const body = list.map((n) => "\n  " + JSON.stringify(n)).join(",\n");
  writeFileSync(GENERATED_FILE,
    `// Файл автогенерируется скриптами scripts/generate-news.mjs и scripts/generate-articles-from-keywords.mjs.\n// НЕ РЕДАКТИРОВАТЬ ВРУЧНУЮ.\nexport const generatedNews = [${body}\n];\n`, "utf-8");
}

function main() {
  const keywords = loadKeywords();
  const existing = loadGenerated();
  const used = usedSlugs();

  // Убираем "хвостовые" стоп-слова, чтобы определить базовую тему ключа
  const STOP_TAIL = [
    " в оаэ", " в дубае", " в турции", " в китае", " в гонконге", " в сингапуре",
    " для ип", " для бизнеса", " для россиян", " для физлиц", " для юрлиц",
    " под ключ", " с нуля", " из россии", " в стамбуле", " в европе", " в азии",
  ];
  const baseOf = (k) => {
    let b = " " + k.toLowerCase();
    let prev;
    do {
      prev = b;
      for (const s of STOP_TAIL) b = b.replace(s, "");
    } while (b !== prev);
    return b.trim();
  };

  const usedBases = new Set(
    [...used].map((slug) => slug.replace(/-/g, " ")).map((s) => {
      const k = s.replace(/(зачем|как|где|сколько стоит|что нужно для)\s+/g, "");
      return k;
    }),
  );

  // Свободные ключи: не использованы И база не совпадает с уже использованной
  const free = keywords.filter((k) => {
    if (used.has(slugify(k))) return false;
    const base = baseOf(k).replace(/(зачем|как|где|сколько стоит|что нужно для)\s+/g, "").trim();
    const keys = base.split(/\s+/);
    return ![...usedBases].some((ub) => {
      const ukeys = ub.split(/\s+/);
      // если база является подмножеством использованной базы — пропускаем
      const short = keys.length <= ukeys.length ? keys : ukeys;
      const long = keys.length <= ukeys.length ? ukeys : keys;
      return short.every((w) => long.includes(w));
    });
  });

  if (free.length === 0) {
    console.log("Нет новых тем для генерации. Расширьте keywords_bclg.txt или запустите fetch-keywords.mjs.");
    return;
  }

  let batch = free;
  if (!DO_ALL) {
    // Перемешиваем свободные ключи, чтобы каждая партия брала разные темы
    // (в файле ключи сгруппированы кластерами одной темы — иначе генерим дубли).
    const sh = [...free];
    for (let i = sh.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [sh[i], sh[j]] = [sh[j], sh[i]];
    }
    // Первые COUNT из перемешанного списка попадают в батч
    batch = sh.slice(0, COUNT);
  }

  const now = new Date();
  const newArticles = batch.map((kw, i) => {
    const d = new Date(now);
    d.setMinutes(d.getMinutes() - i); // даты идут с шагом в минуту по порядку
    const rule = classify(kw);
    return makeArticle(kw, rule, d, SERVICE_LABELS);
  });

  const updated = [...newArticles, ...existing];
  writeGenerated(updated);

  console.log(`Сгенерировано статей: ${newArticles.length} (из ${free.length} доступных уникальных тем)`);
  newArticles.forEach((a) => console.log(`✅ ${a.title} [${a.category}] -> /news/${a.slug}`));
  console.log(`Всего в generated-news: ${updated.length}.`);

  if (DO_PUSH) {
    try {
      execSync(`cd "${ROOT}" && git add src/lib/generated-news.mjs && git commit -m "chore: auto-generate articles from keywords" && git push origin master:master`, { stdio: "inherit" });
      console.log("Push выполнен.");
    } catch (e) { console.log("Push err:", e.message); }
  }
}

main();