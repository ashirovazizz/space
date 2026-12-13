import { defineConfig } from "astro/config";
import rehypeReading from "./src/rehype-reading.mjs";

export default defineConfig({
  site: "https://ashirovazizz.space",
  trailingSlash: "always",
  build: { format: "directory" },
  markdown: {
    rehypePlugins: [rehypeReading],
    remarkRehype: { footnoteLabel: "Примечания", footnoteBackLabel: "Вернуться к тексту" },
  },
  // старые адреса с Bear Blog
  redirects: {
    "/texts/": "/translations/",
    "/new-post/": "/translations/situated-software/",
    // раздел «мастерская» стал «инструментами»
    "/workshop/": "/tools/",
  },
});
