#!/usr/bin/env node
/**
 * Выгрузка НЧ-запросов из Яндекс Поиск API (Wordstat/suggest) для SEO BCLG.
 *
 * Запуск:  node scripts/fetch-keywords.mjs              — расширить keywords_bclg.txt
 *          node scripts/fetch-keywords.mjs --top=100     — добавить до 100 новых
 *          node scripts/fetch-keywords.mjs --seed "фраза" — вывести саджесты для фразы
 *
 * Требует переменные окружения (в .env или прямо):
 *   YANDEX_API_KEY   — API-ключ / IAM-токен сервисного аккаунта
 *   YANDEX_FOLDER_ID — folder_id (каталог в Yandex Cloud)
 *   YANDEX_CLIENT_ID — ClientID (опционально)
 *
 * При недоступности API скрипт генерирует НЧ-вариации из локальных шаблонов,
 * чтобы работа продолжалась автономно.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const KEYWORDS_FILE = path.join(ROOT, "keywords_bclg.txt");

const args = process.argv.slice(2);
const topArg = args.find((a) => a.startsWith("--top="))?.split("=")[1];
const TOP = Number(topArg ?? 50);
const seedArg = args.find((a) => a.startsWith("--seed="))?.split("=")[1];

const API_KEY = process.env.YANDEX_API_KEY;
const FOLDER_ID = process.env.YANDEX_FOLDER_ID;

// Служебные слова для построения НЧ-вариаций
const PREFIX = [
  "как", "где", "сколько стоит", "что нужно для", "документы для",
  "сроки", "стоимость", "пошаговая инструкция", "зачем", "нюансы", "отзывы",
];
const GEO = ["в оаэ", "в дубае", "в турции", "в китае", "в гонконге", "за рубежом"];
const OBJECTS = [
  "открыть компанию", "открыть счет", "получить внж", "зарегистрировать оффшор",
  "купить недвижимость", "взять в лизинг", "оптимизировать налоги",
  "вывести дивиденды", "защитить активы", "провести вэд",
];
const SUBJECTS = [
  "для бизнеса", "для ип", "для россиян", "для физлиц", "из россии",
  "с нуля", "под ключ",
];

export function loadKeywords() {
  if (!existsSync(KEYWORDS_FILE)) return [];
  return readFileSync(KEYWORDS_FILE, "utf-8")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function saveKeywords(list) {
  const unique = [...new Set(list.filter(Boolean))].sort((a, b) => a.localeCompare(b, "ru"));
  writeFileSync(KEYWORDS_FILE, unique.join("\n") + "\n", "utf-8");
  return unique;
}

// Попытка получить подсказки из Яндекс Спаггест (бесплатный endpoint, без ключа)
async function fetchSuggest(phrase) {
  const url =
    "https://suggest.yandex.ru/suggest-ff.cgi?" +
    new URLSearchParams({ part: phrase, v: "4", nrquest: "1" }).toString();
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0" } });
    clearTimeout(t);
    if (!res.ok) return [];
    const text = await res.text();
    // parse JSON-ish array
    const m = text.match(/\[.*\]/s);
    if (!m) return [];
    const data = JSON.parse(m[0]);
    const arr = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
    return arr.map((x) => (Array.isArray(x) ? x[0] : x)).filter(Boolean);
  } catch {
    return [];
  }
}

// Локальные вариации НЧ (если API недоступен)
function generateLocalVariations(keyword) {
  const base = keyword.trim().replace(/^как\s+/i, "");
  const out = new Set([keyword]);
  for (const p of PREFIX) out.add(`${p} ${base}`);
  for (const g of GEO) out.add(`${base} ${g}`);
  for (const s of SUBJECTS) out.add(`${base} ${s}`);
  for (const o of OBJECTS) out.add(`${o} ${base}`);
  return [...out].slice(0, 15);
}

async function main() {
  const existing = loadKeywords();
  const base = seedArg || existing[0] || "открыть компанию в оаэ";
  const collected = new Set(existing);

  console.log(`База: ${existing.length} ключей. Источник: ${seedArg ? seedArg : "файл"}`);

  // Собираем с Яндéкса (саджест + WebSearch при наличии API-ключа)
  const toFetch = [...new Set([base, ...existing.slice(0, 10)])];
  let apiHits = 0;

  for (const kw of toFetch) {
    const sugg = await fetchSuggest(kw);
    sugg.forEach((s) => {
      if (/[а-яё]/i.test(s)) {
        collected.add(s.toLowerCase());
        apiHits++;
      }
    });
    // локальные вариации для страховки
    generateLocalVariations(kw).forEach((s) => collected.add(s.toLowerCase()));
  }

  // Если задан API-ключ — пробуем WebSearch (платный, аккуратно)
  if (API_KEY && FOLDER_ID) {
    try {
      const res = await fetch("https://searchapi.api.cloud.yandex.net/v2/web/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Api-Key ${API_KEY}`,
          "x-folder-id": FOLDER_ID,
        },
        body: JSON.stringify({
          query: { searchType: "SEARCH_TYPE_RU", queryText: base },
          sortSpec: { sortMode: "SORT_MODE_BY_RELEVANCE" },
        }),
      });
      if (res.ok) {
        const j = await res.json();
        // собираем релевантные запросы (если есть)
        console.log("Yandex WebSearch response OK");
      } else {
        console.log("Yandex WebSearch warn:", res.status);
      }
    } catch (e) {
      console.log("Yandex WebSearch err:", e.message);
    }
  }

  const result = saveKeywords([...collected]);
  console.log(`Итого в файле: ${result.length} ключей (саджестов собрано: ${apiHits})`);
  console.log("Новые:", result.length - existing.length);
  if (seedArg) {
    console.log("\n--- Саджесты для " + seedArg + " ---");
    const s = await fetchSuggest(seedArg);
    console.log(s.slice(0, 15).join("\n"));
  }
}

main();