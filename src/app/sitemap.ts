import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

const PAGES = ["", "/programme", "/village", "/tombola", "/infos", "/inscription", "/contact"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${siteUrl()}${p}`, changeFrequency: "weekly", priority: p === "" ? 1 : 0.7 }));
}
