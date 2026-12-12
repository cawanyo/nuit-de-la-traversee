import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The organizer area and the personal pages reached by a private link stay out of search engines.
      disallow: ["/organisateur", "/inscription/billet/", "/village/recu/", "/village/commande/", "/tombola/merci", "/tombola/tickets/", "/tombola/annuler/", "/media/", "/api/"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
