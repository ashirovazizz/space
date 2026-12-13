import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { numberedIssues } from "../lib";

export async function GET(context: APIContext) {
  const posts = (await getCollection("posts", (p) => !p.data.draft)).map((p) => ({ title: p.data.title, pubDate: p.data.date, link: `/${p.data.slug}/`, description: p.data.description }));
  const issues = numberedIssues(await getCollection("issues")).map((i) => ({ title: `Выпуск № ${i.no}. ${i.data.title}`, pubDate: i.data.date, link: `/library/issues/${i.id}/`, description: i.data.description }));
  return rss({
    title: "азиз аширов",
    description: "тексты, библиотека, переводы",
    site: context.site!,
    items: [...posts, ...issues].sort((a, b) => +b.pubDate - +a.pubDate),
  });
}
