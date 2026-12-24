import { defineConfig, docs, sitemap } from "@krate/core";
import { docsLlms, docsTheme } from "@devs-des1re/docs";
import { site } from "./src/site";

export default defineConfig({
  entry: "src/pages/index.tsx",
  site: {
    url: site.url,
    name: site.title,
    description: site.description,
    icon: "/logo.png",
  },
  markdown: {
    gfm: true,
    headingAnchors: true,
    admonitions: true,
    codeHighlight: true,
  },
  plugins: [
    docsLlms(),
    sitemap({ baseUrl: site.url || "" }),
    docs({
      contentDir: "src/content/docs",
      title: site.title,
      defaultTheme: site.defaultTheme,
      links: site.socials,
      theme: docsTheme(site.theme),
    }),
  ],
});
