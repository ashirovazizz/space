import { execFileSync } from "node:child_process";
import type { CollectionEntry } from "astro:content";
import { parseStageLog } from "./stages.mjs";

export const fmtDate = (d: Date) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(d);

export const ACCESS: Record<string, string> = {
  "public-domain": "общественное достояние",
  "open-license": "открытая лицензия",
  "publisher-free": "бесплатно у издателя",
  "author-hosted": "у автора или наследников",
};

export const byline = (e: CollectionEntry<"library">["data"]) =>
  [(e.authors ?? []).join(", "), e.year ? String(e.year) : "", e.lang, e.license || ACCESS[e.access]].filter(Boolean).join(" · ");

// Для цитирования и истории правок.
export const AUTHOR = { full: "Азиз Аширов", gost: "Аширов А.", bib: "Аширов, Азиз" };
export const SITE_NAME = "азиз аширов";
export const REPO = "https://github.com/ashirovazizz/space"; // shortcut: история правок ведёт на GitHub, переключить на Forgejo вместе с редактором

// ≈ 180 слов в минуту для русского текста средней сложности
export const readingMinutes = (md = "") => Math.max(1, Math.round(md.replace(/[#>*_`\[\]()!-]/g, " ").split(/\s+/).filter(Boolean).length / 180));

// даты коммитов файла, от новых к старым; пусто, если git недоступен
export const gitDates = (file?: string): Date[] => {
  if (!file) return [];
  try {
    return execFileSync("git", ["log", "--follow", "--format=%cI", "--", file], { encoding: "utf8" })
      .split("\n").filter(Boolean).map((s) => new Date(s));
  } catch { return []; }
};

// история стадий файла по git: [{stage, date}] от старых к новым
export const stageHistory = (file?: string): { stage: string; date: Date }[] => {
  if (!file) return [];
  try {
    return parseStageLog(execFileSync("git", ["log", "--follow", "-p", "-G^stage:", "--format=commit-date %cI", "--", file], { encoding: "utf8" }));
  } catch { return []; }
};

const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const gostCite = (title: string, url: string, date?: Date) =>
  `${AUTHOR.gost} ${title} // ${SITE_NAME} : [сайт]. — ${date ? date.getUTCFullYear() + ". — " : ""}URL: ${url}`;
export const bibtex = (key: string, title: string, url: string, date?: Date) =>
  [`@online{${key},`, `  author = {${AUTHOR.bib}},`, `  title = {${title}},`, date ? `  date = {${ymd(date)}},` : "", `  url = {${url}},`, `  organization = {${SITE_NAME}},`, "}"]
    .filter(Boolean).join("\n");

// выпуски по порядку выхода: номер = позиция среди опубликованных
export const numberedIssues = <T extends { data: { date: Date; draft: boolean } }>(all: T[]) =>
  all.filter((i) => !i.data.draft).sort((a, b) => +a.data.date - +b.data.date).map((i, n) => ({ ...i, no: n + 1 }));
