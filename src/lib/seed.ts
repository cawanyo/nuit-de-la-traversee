import type { Db } from "./types";

// Everything here is a starting point. Organizers edit it from /organisateur.
// Values marked "à confirmer" are placeholders until the organizing team validates them.
export const seed: Db = {
  event: {
    name: "Nuit de la Traversée",
    subtitle: "31 décembre Gospel",
    date: "2026-12-31",
    doorsOpen: "19:30",
    start: "20:30",
    end: "02:00",
    venueName: "Salle à confirmer",
    street: "Adresse à confirmer",
    city: "Ville à confirmer",
    access: "Accès de plain-pied, salle accessible aux personnes à mobilité réduite (à confirmer).",
    transport: [
      "Métro et bus : lignes à confirmer",
      "Retour de nuit : navettes et bus de nuit à préciser",
    ],
    parking: "Parking à proximité, places limitées. Le covoiturage est encouragé.",
    contactEmail: "contact@nuitdelatraversee.example",
    contactPhone: "Numéro communiqué prochainement",
    capacity: 600,
  },
  programme: [
    { id: "p1", time: "19:30", title: "Ouverture des portes", description: "Accueil, vestiaire et ouverture du Village des Saveurs." },
    { id: "p2", time: "20:30", title: "Louange d'ouverture", description: "Le chœur de la soirée ouvre la nuit." },
    { id: "p3", time: "21:15", title: "Chorales invitées", description: "Trois formations se succèdent sur scène." },
    { id: "p4", time: "22:30", title: "Message de fin d'année", description: "Un temps de parole pour relire l'année écoulée." },
    { id: "p5", time: "23:30", title: "Veillée de prière", description: "La salle se recueille avant minuit." },
    { id: "p6", time: "23:59", title: "Compte à rebours", description: "Toute la salle compte ensemble.", highlight: true },
    { id: "p7", time: "00:00", title: "La Traversée", description: "Louange de minuit pour entrer dans 2027.", highlight: true },
    { id: "p9", time: "01:00", title: "Partage au Village", description: "Le Village reste ouvert jusqu'à la fermeture." },
  ],
  caterer: {
    name: "Le Traiteur de la Traversée",
    description: "Une cuisine maison : entrées, plats chauds, desserts et boissons servis toute la soirée.",
    image: "",
    preorderOpen: true,
    pickupNote: "Retrait au stand du traiteur pendant la soirée, sur présentation du reçu. Règlement sur place.",
  },
  // Example menu: names and prices to be set by the organizers.
  menu: [
    { id: "d1", course: "entree", name: "Velouté de saison", description: "Servi chaud, crème et croûtons.", priceCents: 500, available: true },
    { id: "d2", course: "entree", name: "Salade festive", description: "Jeunes pousses, agrumes et noix.", priceCents: 600, available: true },
    { id: "d3", course: "plat", name: "Poulet rôti aux herbes", description: "Pommes grenaille et jus de cuisson.", priceCents: 1200, available: true },
    { id: "d4", course: "plat", name: "Bœuf mijoté", description: "Cuit longuement, légumes du marché.", priceCents: 1400, available: true },
    { id: "d5", course: "plat", name: "Assiette végétarienne", description: "Légumes rôtis, céréales et sauce maison.", priceCents: 1100, available: true },
    { id: "d6", course: "dessert", name: "Bûche du Nouvel An", description: "Chocolat et praliné.", priceCents: 500, available: true },
    { id: "d7", course: "dessert", name: "Salade de fruits frais", description: "Fruits de saison.", priceCents: 400, available: true },
    { id: "d8", course: "boisson", name: "Jus de bissap", description: "Fleurs d'hibiscus, maison. 33 cl.", priceCents: 300, available: true },
    { id: "d9", course: "boisson", name: "Jus de gingembre", description: "Maison, bien frais. 33 cl.", priceCents: 300, available: true },
    { id: "d10", course: "boisson", name: "Soda", description: "Canette 33 cl.", priceCents: 250, available: true },
    { id: "d11", course: "boisson", name: "Eau minérale", description: "Bouteille 50 cl.", priceCents: 150, available: true },
    { id: "d12", course: "boisson", name: "Café ou thé", description: "Servi chaud.", priceCents: 200, available: true },
  ],
  formulas: [
    { id: "fm1", name: "Entrée + Plat", description: "Une entrée et un plat au choix.", priceCents: 1600, courses: ["entree", "plat"], dishIds: [], available: true },
    { id: "fm2", name: "Plat + Dessert", description: "Un plat et un dessert au choix.", priceCents: 1500, courses: ["plat", "dessert"], dishIds: [], available: true },
    { id: "fm3", name: "Menu de la Traversée", description: "Entrée, plat, dessert et une boisson au choix.", priceCents: 2200, courses: ["entree", "plat", "dessert", "boisson"], dishIds: [], available: true },
  ],
  faq: [
    { id: "f1", question: "L'inscription est-elle obligatoire ?", answer: "Oui. Elle nous permet de préparer l'accueil et les places. Elle se fait en deux minutes, sans créer de compte, et vous recevez une confirmation par email." },
    { id: "f2", question: "Puis-je venir avec des enfants ?", answer: "Oui, les familles sont les bienvenues. Indiquez simplement le nombre total de personnes dans le formulaire d'inscription." },
    { id: "f4", question: "Comment fonctionne la pré-commande au Village ?", answer: "Choisissez vos plats ou une formule sur la page Village des Saveurs. Vous recevez un reçu à présenter au stand du traiteur, et vous réglez sur place." },
    { id: "f5", question: "Jusqu'à quelle heure dure la soirée ?", answer: "La soirée se termine vers 2 h. Le Village reste ouvert jusqu'à la fermeture des portes." },
    { id: "f6", question: "Comment modifier ou annuler mon inscription ?", answer: "Répondez à l'email de confirmation ou écrivez-nous depuis la page Contact en indiquant votre nom et votre email." },
  ],
  registrations: [],
  preorders: [],
};
