import type { APIRoute } from "astro";
import { tools } from "../data/tools";
import { fiveLetterCollections } from "../data/five-letter-collections";
import { guides } from "../data/guides";
import { fiveLetterTopics } from "../data/five-letter-topics";
export const GET: APIRoute = () => {
  const paths = [
    "",
    "tools",
    ...tools.map((tool) => tool.slug),
    "5-letter-words",
    ...fiveLetterCollections.map((collection) => collection.slug),
    ...fiveLetterTopics.map((topic) => topic.slug),
    "guides",
    ...guides.map((guide) => `guides/${guide.slug}`),
    "about",
    "contact",
    "dictionary",
    "privacy-policy",
    "terms",
    "disclaimer",
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<url><loc>https://wordnifty.com/${path ? path + "/" : ""}</loc></url>`).join("")}</urlset>`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
