import type { Prize } from "./types";

/*
 * Photos proposed for the prizes of the first list, by prize id, until organizers upload their own.
 * Stand-ins from Wikimedia Commons, cropped to 768 × 1280. CC BY and CC BY-SA ones need their credit shown.
 */
export const LOT_PHOTOS: Record<string, { src: string; alt: string; credit: string; page: string }> = {
  t1: { src: "/img/lots/t1.jpg", alt: "Un airfryer Ninja posé sur un plan de travail", credit: "בר (Wikimedia Commons), CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Ninja_Foodi_MAX_Health_Grill_%26_Air_Fryer_AG551EU.jpg" },
  t2: { src: "/img/lots/t2.jpg", alt: "Saint-Jacques et asperges dressées à l'assiette", credit: "Wiki.cullin, CC0", page: "https://commons.wikimedia.org/wiki/File:Pan_seared_scallops_with_grilled_asparagus_fine_dining_appetizer.jpg" },
  t3: { src: "/img/lots/t3.jpg", alt: "Une table de massage dressée de serviettes blanches", credit: "Domaine public", page: "https://commons.wikimedia.org/wiki/File:USMC-100831-M-2664B-015.jpg" },
  t4: { src: "/img/lots/t4.jpg", alt: "Une pile de livres colorés", credit: "Alexander Grey, CC0", page: "https://commons.wikimedia.org/wiki/File:Stack_of_multicolored_books_on_a_table.jpg" },
  t5: { src: "/img/lots/t5.jpg", alt: "Un bureau de graphiste avec carnets de logos et magazine", credit: "Aleks Dorohovich, CC0", page: "https://commons.wikimedia.org/wiki/File:Books,_pencils,_laptop,_and_iphone_on_a_desk_(Unsplash).jpg" },
  t6: { src: "/img/lots/t6.jpg", alt: "Les cours de la bourse consultés sur un téléphone", credit: "William Iven, CC0", page: "https://commons.wikimedia.org/wiki/File:Checking_stock_market_prices_(Unsplash).jpg" },
  t7: { src: "/img/lots/t7.jpg", alt: "Un micro de chant ancien sur fond noir", credit: "Claus Grünstäudl, CC0", page: "https://commons.wikimedia.org/wiki/File:Elegant_steel_microphone_(Unsplash).jpg" },
  t8: { src: "/img/lots/t8.jpg", alt: "Un panier en osier rempli de fruits", credit: "Annie Spratt, CC0", page: "https://commons.wikimedia.org/wiki/File:Annie_Spratt_2016-08-15_(Unsplash).jpg" },
  t9: { src: "/img/lots/t9.jpg", alt: "Un photographe vise avec son appareil en plein air", credit: "Joseph Chan, CC0", page: "https://commons.wikimedia.org/wiki/File:Photographer_focusing_camera_(Unsplash).jpg" },
  t10: { src: "/img/lots/t10.jpg", alt: "Une part de tiramisu saupoudrée de cacao", credit: "Raffaele Diomede, CC BY 2.0", page: "https://commons.wikimedia.org/wiki/File:Tiramisu_-_Raffaele_Diomede.jpg" },
  t11: { src: "/img/lots/t11.jpg", alt: "Un carnet en cuir et un stylo sur un bureau blanc", credit: "Kelly Jean, CC0", page: "https://commons.wikimedia.org/wiki/File:Leather_notebook_(Unsplash).jpg" },
  t12: { src: "/img/lots/t12.jpg", alt: "Une assiette de pâtes et un verre de vin à table", credit: "Janko Ferlič, CC0", page: "https://commons.wikimedia.org/wiki/File:Romantic_dinner_for_one_(Unsplash).jpg" },
  t13: { src: "/img/lots/t13.jpg", alt: "Une table dressée pour un dîner aux chandelles", credit: "Till Krech, CC BY 2.0", page: "https://commons.wikimedia.org/wiki/File:Candle_light_dinner_(306970309).jpg" },
  t14: { src: "/img/lots/t14.jpg", alt: "Un salon calme avec un canapé bleu et une bibliothèque", credit: "Ben Garratt, CC0", page: "https://commons.wikimedia.org/wiki/File:Bookshelf_and_blue_couch_(Unsplash).jpg" },
  t15: { src: "/img/lots/t15.jpg", alt: "Un contrat et un stylo plume", credit: "Blogtrepreneur, CC BY 2.0", page: "https://commons.wikimedia.org/wiki/File:Legal_Contract_%26_Signature_-_Warm_Tones.jpg" },
  t16: { src: "/img/lots/t16.jpg", alt: "Un couple marche main dans la main", credit: "Alice Donovan Rouse, CC0", page: "https://commons.wikimedia.org/wiki/File:Adult_couple_holding_hands.jpg" },
};

export type ShownPrize = Prize & { credit?: { text: string; page: string } };

/** A prize as the site shows it: its own photo, else the proposed one with its credit. */
export function withPhoto(p: Prize): ShownPrize {
  if (p.image) return p;
  const d = LOT_PHOTOS[p.id];
  return d ? { ...p, image: d.src, credit: { text: d.credit, page: d.page } } : p;
}
