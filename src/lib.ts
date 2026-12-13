import type { CollectionEntry } from "astro:content";

export const fmtDate = (d: Date) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(d);

export const ACCESS: Record<string, string> = {
  "public-domain": "общественное достояние",
  "open-license": "открытая лицензия",
  "publisher-free": "бесплатно у издателя",
  "author-hosted": "у автора или наследников",
};

export const byline = (e: CollectionEntry<"library">["data"]) =>
  [(e.authors ?? []).join(", "), e.year ? String(e.year) : "", e.lang, e.license || ACCESS[e.access]].filter(Boolean).join(" · ");
