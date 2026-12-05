# Nuit de la Traversée

Site de la soirée gospel du 31 décembre : programme, Village des Saveurs, tombola, inscription
(avec PDF et QR code), infos pratiques, FAQ, et un espace organisateur.

Next.js 16 · React 19 · Tailwind CSS 4 · three.js

## Lancer en local

```bash
npm install
cp .env.example .env.local   # puis remplir ADMIN_PASSWORD et ADMIN_SESSION_SECRET
npm run dev
```

- Site : http://localhost:3000
- Espace organisateur : http://localhost:3000/organisateur (mot de passe : `ADMIN_PASSWORD`)

## Réglages (variables d'environnement)

| Variable | Obligatoire | Rôle |
|---|---|---|
| `ADMIN_PASSWORD` | oui | Mot de passe de l'espace organisateur |
| `ADMIN_SESSION_SECRET` | oui | Clé de signature des sessions (32 caractères aléatoires ou plus) |
| `SITE_URL` | en ligne | Adresse publique du site, utilisée dans les emails et les liens PDF |
| `SMTP_URL` | pour envoyer les emails | Serveur d'envoi, ex. `smtps://utilisateur:motdepasse@smtp.fournisseur.com:465` |
| `MAIL_FROM` | conseillé | Expéditeur, ex. `Nuit de la Traversée <contact@votre-domaine.fr>` |
| `STRIPE_SECRET_KEY` | non | Active la vente des tickets en ligne. Sans elle, la page Tombola renvoie vers Contact |
| `STRIPE_WEBHOOK_SECRET` | avec Stripe | Confirme les paiements reçus par `/api/stripe/webhook` |
| `DATABASE_URL` | sur Vercel | Base Postgres (Neon). Vide : données dans `./data` |
| `BLOB_READ_WRITE_TOKEN` | sur Vercel | Stockage des photos envoyées (Vercel Blob). Vide : `./data/uploads` |
| `DATA_DIR` | non | Dossier des données locales (par défaut `./data`) |

Sans `SMTP_URL`, aucun email ne part : chaque email (et son PDF joint) est écrit dans `data/outbox`.

## Données

- **En ligne** (`DATABASE_URL` défini) : tout le contenu, les inscriptions et les commandes sont dans
  une table Postgres `ndlt_store`, créée automatiquement. Chaque modification passe par une
  transaction verrouillée : deux personnes ne peuvent pas prendre la même place ni le même ticket.
  Les photos envoyées depuis l'espace organisateur vont sur Vercel Blob.
- **En local** (sans `DATABASE_URL`) : tout est dans `data/db.json` et `data/uploads/`
  (non versionnés).

## Déployer sur Vercel

1. Sur vercel.com : **Add New… → Project**, importer ce dépôt GitHub (Next.js est détecté).
2. Avant le premier déploiement, onglet **Storage** du projet :
   - **Create Database → Neon (Postgres)** et la relier au projet : `DATABASE_URL` est ajoutée.
   - **Create → Blob** et la relier au projet : `BLOB_READ_WRITE_TOKEN` est ajoutée.
3. **Settings → Environment Variables** : `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `SITE_URL`
   (l'adresse du site), et pour les emails `SMTP_URL` et `MAIL_FROM`.
4. **Deploy**. Ensuite, chaque push sur `main` redéploie le site.

La base est remplie au premier passage avec le contenu par défaut. Pour y copier les données
locales actuelles (contenus, inscriptions, photos) :

```bash
npm i -g vercel && vercel link
vercel env pull .env.production.local
node --env-file=.env.production.local scripts/import-data.mjs
```

Le script refuse d'écraser une base qui contient déjà des inscriptions ou des commandes
(ajouter `--force` pour le faire quand même).
