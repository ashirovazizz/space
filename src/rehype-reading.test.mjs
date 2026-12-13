// node src/rehype-reading.test.mjs — проверка сдвига заголовков и сносок на полях
import assert from "node:assert/strict";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import rehypeReading from "./rehype-reading.mjs";

const html = async (md) => String(await unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeReading).use(rehypeStringify).process(md));

const a = await html("# Раздел\n\nТекст[^1] и ещё[^x].\n\n## Подраздел\n\n[^1]: Первая *сноска*.\n[^x]: Вторая.\n");
assert.match(a, /<h2[^>]*>Раздел<\/h2>/, "h1 → h2");
assert.match(a, /<h3[^>]*>Подраздел<\/h3>/, "h2 → h3");
assert.doesNotMatch(a, /<h1/);
assert.match(a, /<\/sup><span class="sn" role="note"><span class="sn-n">1 <\/span>Первая <em>сноска<\/em>\.<\/span>/, "сноска 1 на полях");
assert.match(a, /<span class="sn-n">2 <\/span>Вторая\.<\/span>/, "сноска 2 на полях");
assert.doesNotMatch(a.split('class="sn"')[1].split("</span></")[0], /↩/, "без стрелки назад");
assert.match(a, /data-footnotes/, "список сносок внизу остаётся");

const b = await html("## Без h1\n\nПросто текст.\n");
assert.match(b, /<h2[^>]*>Без h1<\/h2>/, "без h1 уровни не трогаем");
console.log("rehype-reading: ok");
