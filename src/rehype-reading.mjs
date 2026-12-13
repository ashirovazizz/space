// Обработка текстов при сборке:
// 1) если в тексте есть заголовки «#», все заголовки сдвигаются на уровень ниже —
//    на странице h1 один, это название (в постах из Bear внутри текста стоят «#»);
// 2) у каждой сноски [^n] появляется копия рядом со ссылкой (<span class="sn">):
//    на широком экране она стоит на полях, на узком скрыта, и работает обычный список сносок внизу.

const walk = (node, fn, parent = null) => {
  fn(node, parent);
  for (const c of node.children ?? []) walk(c, fn, node);
};
const isEl = (n, tag) => n?.type === "element" && (!tag || n.tagName === tag);
const clone = (n) => structuredClone(n);
// убрать ссылки «↩ назад» на любой глубине
const dropBackrefs = (nodes) =>
  nodes.filter((k) => !(isEl(k, "a") && k.properties?.dataFootnoteBackref !== undefined))
    .map((k) => (k.children ? { ...k, children: dropBackrefs(k.children) } : k));

export default function rehypeReading() {
  return (tree) => {
    let hasH1 = false;
    walk(tree, (n) => { if (isEl(n, "h1")) hasH1 = true; });
    if (hasH1)
      walk(tree, (n) => {
        const m = isEl(n) && /^h([1-5])$/.exec(n.tagName);
        if (m) n.tagName = "h" + (Number(m[1]) + 1);
      });

    // сноски GFM: <section data-footnotes> с <li id="user-content-fn-x">
    const notes = new Map();
    walk(tree, (n) => {
      if (isEl(n, "li") && String(n.properties?.id ?? "").startsWith("user-content-fn-")) notes.set(n.properties.id, n);
    });
    if (!notes.size) return;
    walk(tree, (n, parent) => {
      if (!isEl(n, "sup") || !parent) return;
      const a = n.children?.find((c) => isEl(c, "a") && c.properties?.dataFootnoteRef !== undefined);
      if (!a) return;
      const li = notes.get(String(a.properties.href ?? "").slice(1));
      if (!li) return;
      const num = a.children?.[0]?.value ?? "";
      // содержимое сноски без стрелки «назад», абзацы превращаются в строки
      const inner = [];
      for (const c of li.children ?? []) {
        if (!isEl(c)) continue;
        const kids = dropBackrefs((isEl(c, "p") ? c.children : [c]).map(clone));
        const last = kids.at(-1);
        if (last?.type === "text") last.value = last.value.trimEnd();
        if (inner.length) inner.push({ type: "text", value: " " });
        inner.push(...kids);
      }
      const sn = { type: "element", tagName: "span", properties: { className: ["sn"], role: "note" },
        children: [{ type: "element", tagName: "span", properties: { className: ["sn-n"] }, children: [{ type: "text", value: num + " " }] }, ...inner] };
      const i = parent.children.indexOf(n);
      parent.children.splice(i + 1, 0, sn);
    });
  };
}
