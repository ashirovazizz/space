import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://ashirovazizz.space",
  trailingSlash: "always",
  build: { format: "directory" },
  // старые адреса с Bear Blog
  redirects: {
    "/texts/": "/translations/",
    "/new-post/": "/translations/situated-software/",
  },
});
