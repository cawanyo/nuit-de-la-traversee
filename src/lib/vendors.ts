import type { Vendor, VendorCategory } from "./types";

/** The photo shown for a vendor who has none of their own. */
export const CATEGORY_PHOTO: Record<VendorCategory, string> = {
  traiteur: "/img/village/traiteur.jpg",
  cafeteria: "/img/village/cafeteria.jpg",
  cocktails: "/img/village/cocktails.jpg",
  autre: "/img/village/douceurs.jpg",
};

export const vendorImage = (v: Pick<Vendor, "image" | "category">) => v.image || CATEGORY_PHOTO[v.category];
