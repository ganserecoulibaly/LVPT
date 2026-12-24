# Le Voyage Pour Tous (LVPT)

Application web de **Le Voyage Pour Tous** : un carnet de voyage communautaire (itinéraires, carnet gastronomique, bons plans, séjours, dépenses…), des ateliers payants et des abonnements. Production : https://levoyagepourtous.com

## Stack technique

| Couche | Technologie |
| --- | --- |
| Front | [Vite](https://vitejs.dev/) + [React 18](https://react.dev/) (SPA), [React Router 7](https://reactrouter.com/), routes chargées à la demande (`lazy`) |
| Style | [Tailwind CSS 3](https://tailwindcss.com/), icônes [lucide-react](https://lucide.dev/) |
| Base de données / Auth | [Supabase](https://supabase.com/) (PostgreSQL + RLS, Auth e-mail et Google) |
| Back-end | Edge Functions Supabase (Deno / TypeScript) |
| Paiement | [Stripe](https://stripe.com/) (abonnements, ateliers à l'unité, portail client) |
| E-mails | [Resend](https://resend.com/) |
| Hébergement | [Vercel](https://vercel.com/) (déploiement automatique à chaque push sur `main`) |
| Anti-robots | Cloudflare Turnstile (inscription / connexion) |
| Formulaires visiteurs | Web3Forms (demandes vol / hébergement) |
| Notifications admin | ntfy (topics `lvpt-business` et autres) |
| Réservation ateliers | Calendly (date choisie lue via l'API, si le secret est défini) |
| IA | API Anthropic (assistant « Chat voyageurs », modèle Claude Haiku) |
| Mesure d'audience | Google Analytics, Hotjar, Metricool — chargés uniquement après consentement cookies |

## Installation

```bash
# 1. Installe les dépendances
npm install

# 2. Crée un fichier .env à la racine (voir « Variables d'environnement »)

# 3. Lance le serveur de développement
npm run dev
```

Le site sera disponible sur **http://localhost:5173**

## Build pour la production

```bash
npm run build     # génère dist/ (+ dist/stats.html, rapport de taille des bundles)
npm run preview   # sert dist/ en local
```

## Variables d'environnement

### Front (fichier `.env`, préfixe `VITE_`)

| Variable | Rôle |
| --- | --- |
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clé publique (publishable) Supabase |
| `VITE_TURNSTILE_SITE_KEY` | Clé de site Cloudflare Turnstile |
| `VITE_WEB3FORMS_KEY` | Clé Web3Forms (formulaire vol / hébergement) |

### Edge Functions (secrets Supabase)

`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_VOYAGEUR_MENSUEL`, `STRIPE_PRICE_VOYAGEUR_ANNUEL`, `STRIPE_PRICE_GRAND_MENSUEL`, `STRIPE_PRICE_GRAND_ANNUEL`, `RESEND_API_KEY`, `NTFY_URL`, `NTFY_TOKEN`, `APP_URL`, `LVPT_WEBHOOK_SECRET`, `CALENDLY_TOKEN` (optionnel), `ANTHROPIC_API_KEY`. `SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournies par Supabase.

## Pages et routes

### Publiques
| Route | Contenu |
| --- | --- |
| `/` | Page d'accueil (hero, formulaire vol / hébergement, modules, inscription). Le menu contient le lien **Découvrir** |
| `/decouvrir` | Page publique : itinéraire vedette (jour 1 seulement), 3 posts du Comptoir (Conseil / Bon plan / Arnaque), formulaire vol / hébergement, inscription. Alimentée par des vues Supabase en lecture seule |
| `/mentions-legales`, `/cgu`, `/cgv`, `/confidentialite`, `/cookies` | Pages légales |

Un utilisateur connecté qui ouvre `/` ou `/decouvrir` est redirigé vers `/dashboard`.

### Réservées aux utilisateurs connectés (`ProtectedRoute`)
`/dashboard`, `/vols-hebergements`, `/itineraires` (+ `/:id`), `/spa-bien-etre`, `/voyage-commun` (+ `/:id`, le « Comptoir »), `/mes-contenus`, `/sejours`, `/depenses`, `/playlist`, `/activites`, `/carnet-gastronomique` (+ `/:id`), `/ateliers` (+ `/:id`, `/confirmation`), `/miles-vs-euros`, `/guide`.

## Structure du projet

```
src/
├── App.jsx                 # Routes, page d'accueil, chargement à la demande
├── main.jsx                # Point d'entrée React
├── index.css               # Styles globaux + Tailwind
├── components/
│   ├── Navbar.jsx          # Barre de navigation publique (accueil, pages légales)
│   ├── Sidebar.jsx         # Navigation du Dashboard
│   ├── Hero.jsx, Services.jsx, HowItWorks.jsx, ComingSoon.jsx,
│   │   Testimonials.jsx, WaitlistForm.jsx, Footer.jsx   # Sections de l'accueil
│   ├── PageDecouvrir.jsx   # Page publique /decouvrir
│   ├── FlightHotelSearch.jsx  # Formulaire vol / hébergement (Web3Forms + ntfy)
│   ├── AuthModal.jsx       # Inscription / connexion (e-mail, Google, Turnstile)
│   ├── ChatVoyageurs.jsx   # Bulle de chat « infos pratiques » (accueil et tableau de bord)
│   ├── atelier/            # Ateliers : liste, détail, confirmation de paiement
│   ├── legal/              # Pages légales + mise en page partagée
│   ├── attribution.js      # Provenance du visiteur (utm / referrer), soumise au consentement
│   ├── CookieConsent.jsx, AnalyticsTracker.jsx, AttributionSync.jsx
│   └── …                   # Un composant par module (Itineraires, Gastronomie, Sejours, Depenses…)
├── data/                   # Données statiques (aéroports, visas, météo, prises, urgences, guide…)
└── services/stripe.js      # Appels aux fonctions de paiement

docs/chat-voyageurs.md      # Documentation technique du chat voyageurs
api/share/voyage-commun.js  # Fonction Vercel : aperçu de lien (Open Graph) des posts du Comptoir
vercel.json                 # Redirige les robots (WhatsApp, Facebook, X…) vers api/share ; sinon SPA

supabase/
├── config.toml
├── *.sql                   # Scripts SQL (permissions d'édition, notifications, inscription, chat voyageurs)
└── functions/              # Edge Functions (voir ci-dessous) + _shared/
```

## Back-end : Edge Functions

| Fonction | Rôle | Accès |
| --- | --- | --- |
| `create-checkout-session` | Paiement d'un abonnement (Stripe Checkout) | Connecté |
| `create-atelier-checkout` | Paiement unique d'un atelier | Connecté |
| `create-portal-session` | Portail client Stripe | Connecté |
| `change-subscription-plan` | Changement de formule | Connecté |
| `cancel-subscription` | Résiliation | Connecté |
| `stripe-webhook` | Réception des événements Stripe (signature vérifiée) | Public (`verify_jwt: false`) |
| `atelier-date-choisie` | Enregistre la date Calendly d'un atelier payé et notifie l'admin | Connecté |
| `nouvelle-inscription` | Notification (ntfy) à chaque inscription | Webhook |
| `notify-recherche` | Notification (ntfy) à chaque demande vol / hébergement, avec la provenance ; validation stricte et limite d'envois | Public (`verify_jwt: false`) |
| `chat-voyageurs` | Assistant IA : répond d'abord avec les fiches pays de la base, sinon recherche limitée à diplomatie.gouv.fr et uber.com ; répond dans la langue du visiteur ; limites quotidiennes par visiteur, inscrit et site | Public (visiteurs et inscrits) |
| `delete-account` | Suppression du compte et des données | Connecté |

## Base de données (Supabase)

- **Row Level Security** sur toutes les tables de contenu : un utilisateur ne lit / modifie que ce qu'il a le droit de voir.
- **Contenu communautaire** : posts du Comptoir (avec modération), itinéraires et étapes, plats, lieux, activités, spas, commentaires, votes, favoris.
- **Vues publiques** pour la page `/decouvrir` (accès anonyme en lecture seule, colonnes limitées, aucun accès direct aux tables) :
  - une vue « itinéraire vedette » : un itinéraire (≥ 5 étapes, le plus récent, tirage au hasard à date égale), **jour 1 uniquement** ;
  - une vue « posts vedettes » : le dernier post modéré pour chaque catégorie (Conseil, Bon plan, Arnaque).
- **Provenance** : la source d'inscription (utm / referrer, après consentement) est enregistrée avec le profil.

## Chat voyageurs

Bulle de chat d'informations pratiques (formalités, déplacements, santé, argent sur place), ouverte aux visiteurs et aux inscrits. Elle répond d'abord avec des fiches pays vérifiées stockées en base, puis, à défaut, avec une recherche web limitée à France Diplomatie et Uber. Des limites quotidiennes s'appliquent (visiteur, inscrit gratuit, plafond du site) ; les abonnés payants n'en ont pas. L'adresse IP n'est jamais enregistrée. Le détail (réglages, limites, format des fiches, déploiement) est dans [`docs/chat-voyageurs.md`](docs/chat-voyageurs.md).

## Intégrations et conformité

- **Consentement cookies** : Google Analytics, Hotjar, Metricool et le suivi de provenance ne se chargent qu'après accord du visiteur.
- **Aperçus de liens** : un post du Comptoir partagé sur WhatsApp, X, Facebook, Telegram… affiche titre, type et lieu (la description complète reste réservée aux inscrits).
- **Sécurité** : Turnstile à l'inscription, secrets uniquement côté Edge Functions, clé publique seule dans le navigateur.

## Déploiement

- **Front** : un push sur `main` déclenche un déploiement Vercel.
- **Edge Functions** : déployées sur Supabase (`supabase functions deploy <nom>` ou via l'outil MCP) ; `stripe-webhook` et `notify-recherche` sans vérification JWT.
- **Base de données** : migrations appliquées sur le projet Supabase.
