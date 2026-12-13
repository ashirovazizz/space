import { defineCollection, reference, z } from "astro:content";
import { file, glob } from "astro/loaders";
import { STAGES } from "./stages.mjs";

// Стадия: росток — мысль, заметка; побег — черновик в работе; вечнозелёное — зрелый текст.
const stage = z.enum(STAGES as [string, ...string[]]);

// Тексты: собственные статьи (перенесены из Bear, адреса /1160/ сохранены).
const posts = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/posts" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    slug: z.string(),
    description: z.string().optional(),
    from: z.string().optional(),
    stage: stage.default("вечнозелёное"),
    draft: z.boolean().default(false), // черновик скрыт из списков; стадия — про зрелость опубликованного
  }),
});

// Библиотека: записи открытой полки (подмодуль polka). Правила и поля — polka/CONTRIBUTING.md.
const library = defineCollection({
  loader: file("polka/data/polka.yml"),
  schema: z.object({
    kind: z.enum(["текст", "проект"]),
    title: z.string(),
    authors: z.array(z.string()).optional(),
    year: z.union([z.number(), z.string()]).optional(),
    lang: z.string(),
    url: z.string().url(),
    access: z.enum(["public-domain", "open-license", "publisher-free", "author-hosted"]),
    license: z.string().optional(),
    fields: z.array(z.string()),
    note: z.string(),
  }),
});

// Права на перевод: без основания перевод не публикуется (см. pages/translations).
const rights = z.object({
  status: z.enum(["public-domain", "open-license", "permission", "pending", "unclear"]),
  basis: z.string().optional(), // лицензия, ссылка на письмо-разрешение и т. п.
});

const translations = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/translations" }),
  schema: z.object({
    title: z.string(),
    original: z.object({
      title: z.string(),
      authors: z.array(z.string()),
      year: z.number(),
      venue: z.string().optional(),
      url: z.string().url(),
    }),
    translator: z.string(),
    date: z.coerce.date().optional(),
    oldUrl: z.string().optional(),
    rights: rights.default({ status: "unclear" }),
  }),
});

const concepts = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/concepts" }),
  schema: z.object({
    title: z.string(),
    original: z.string().optional(),
    coined: z.object({ by: z.string(), work: z.string(), year: z.number() }).optional(),
    related: z.array(reference("library")).default([]),
    stage: stage.default("росток"),
  }),
});

const questions = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/questions" }),
  schema: z.object({
    title: z.string(),
    concepts: z.array(reference("concepts")).default([]),
    reading: z.array(reference("library")).default([]),
    stage: stage.default("росток"),
  }),
});

// Созвездия: подборки, где важен порядок и соседство текстов.
const constellations = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/constellations" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date().optional(),
    items: z.array(z.object({ entry: reference("library"), note: z.string().optional() })),
    draft: z.boolean().default(false),
  }),
});

// Выпуски библиотеки: воскресные подборки 5–7 текстов из Радара. Файл — YYYY-MM-DD.md,
// текст — Markdown, который копирует кнопка «Скопировать выпуск» в Радаре.
const issues = defineCollection({
  loader: glob({ pattern: "[0-9]*.md", base: "src/content/issues" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: "*.md", base: "src/content/pages" }),
  schema: z.object({ title: z.string() }),
});

export const collections = { posts, library, issues, translations, concepts, questions, constellations, pages };
