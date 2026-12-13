"""Разовый перенос постов со старого сайта на Bear Blog в Markdown.

    python tools/import_bear.py

Скачивает опубликованные страницы, переводит HTML в Markdown через pandoc,
забирает картинки с CDN Bear к себе в public/images/bear/ и пишет файлы в src/content/.
Адреса постов (/1160/ и т. п.) сохраняются.
"""
import re
import subprocess
import urllib.request
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://ashirovazizz.space"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
POSTS = ["1160", "1682", "2271", "2486", "4949", "5819", "6965", "8134"]
IMG_DIR = ROOT / "public" / "images" / "bear"


def get(url: str) -> bytes:
    # Bear отдаёт 404 запросам без браузерного User-Agent
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def main_html(page: str) -> str:
    m = re.search(r"<main>(.*?)</main>", page, re.S)
    body = m.group(1) if m else page
    body = re.split(r'<form id="upvote-form"|<p class="tags">|<script', body)[0]
    # шапка поста (h1 + дата) уходит во frontmatter
    return re.sub(r"<h1>.*?</h1>\s*<p>\s*<i>\s*<time.*?</time>\s*</i>\s*</p>", "", body, count=1, flags=re.S)


def localize_images(html: str) -> str:
    IMG_DIR.mkdir(parents=True, exist_ok=True)

    def swap(m):
        url = m.group(1)
        name = url.rsplit("/", 1)[-1]
        dest = IMG_DIR / name
        if not dest.exists():
            dest.write_bytes(get(url))
        return f'src="/images/bear/{name}"'

    return re.sub(r'src="(https://bear-images\.[^"]+)"', swap, html)


def to_md(html: str) -> str:
    out = subprocess.run(["pandoc", "-f", "html", "-t", "gfm-raw_html", "--wrap=none"],
                         input=html, capture_output=True, text=True, check=True).stdout
    return out.strip() + "\n"


def yaml_str(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def post(slug: str):
    page = get(f"{SITE}/{slug}/").decode("utf-8")
    title = unescape(re.search(r"<main>.*?<h1>(.*?)</h1>", page, re.S).group(1).strip())
    date = re.search(r'<time datetime="([^"]+)"', page).group(1)
    md = to_md(localize_images(main_html(page)))
    front = f"---\ntitle: {yaml_str(title)}\ndate: {date.replace('Z', ':00Z')}\nslug: \"{slug}\"\nfrom: bear\n---\n\n"
    (ROOT / "src/content/posts" / f"{slug}.md").write_text(front + md, encoding="utf-8")
    print("post", slug, title)


def translation():
    page = get(f"{SITE}/new-post/").decode("utf-8")
    md = to_md(localize_images(main_html(page)))
    # первая строка — заголовок перевода, он уходит во frontmatter
    md = re.sub(r"^#\s+.*\n+", "", md, count=1)
    front = """---
title: "Ситуативное программное обеспечение"
original:
  title: "Situated Software"
  authors: [Clay Shirky]
  year: 2004
  venue: "Networks, Economics, and Culture (рассылка)"
  url: "https://web.archive.org/web/20151222035833/http://www.shirky.com/writings/herecomeseverybody/situated_software.html"
translator: "азиз аширов"
oldUrl: /new-post/
---

"""
    (ROOT / "src/content/translations/situated-software.md").write_text(front + md, encoding="utf-8")
    print("translation situated-software")


def home():
    page = get(f"{SITE}/").decode("utf-8")
    md = to_md(localize_images(main_html(page)))
    (ROOT / "src/content/pages/home.md").write_text("---\ntitle: \"азиз аширов\"\n---\n\n" + md, encoding="utf-8")
    print("home")


if __name__ == "__main__":
    for d in ("posts", "translations", "pages"):
        (ROOT / "src/content" / d).mkdir(parents=True, exist_ok=True)
    for s in POSTS:
        post(s)
    translation()
    home()
