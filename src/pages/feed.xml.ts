import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  const posts = (await getCollection("posts", (p) => !p.data.draft)).sort((a, b) => +b.data.date - +a.data.date);
  return rss({
    title: "азиз аширов",
    description: "тексты, библиотека, переводы",
    site: context.site!,
    items: posts.map((p) => ({ title: p.data.title, pubDate: p.data.date, link: `/${p.data.slug}/` })),
  });
}
