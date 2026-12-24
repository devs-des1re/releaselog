import { defineSite } from "@devs-des1re/docs/site";

export const site = defineSite({
  title: "releaselog",
  url: "https://releaselog.devs-des1re.com",
  description: "Push a tag. Get clean release notes.",
  home: "/docs/",
  socials: [],
  defaultTheme: "system",
  theme: {
    logo: "/logo.png",
    nav: [{ text: "Docs", link: "/docs" }],
  },
});
