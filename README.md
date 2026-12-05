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
| `DATA_DIR` | non | Dossier des données (par défaut `./data`) |

Sans `SMTP_URL`, aucun email ne part : chaque email (et son PDF joint) est écrit dans `data/outbox`.

## Données

Les inscriptions, commandes, contenus et photos envoyées sont stockés dans `data/`
(`db.json` et `uploads/`). Ce dossier n'est pas versionné. Il faut un serveur avec un disque
persistant, ou remplacer `src/lib/db.ts` et `src/lib/uploads.ts` par une base de données et un
stockage de fichiers avant un hébergement sans disque (Vercel).
