import Home from "@devs-des1re/docs/home";
import { site } from "../site";

export default function HomePage() {
  return (
    <Home
      site={site}
      hero={{
        title: site.title,
        tagline: site.description,
        actions: [{ text: "Get started", link: "/docs/getting-started" }],
      }}
    />
  );
}
