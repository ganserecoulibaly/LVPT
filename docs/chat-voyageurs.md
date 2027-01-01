# Chat voyageurs — documentation technique

Bulle de chat « infos pratiques » (visa, déplacements, santé, argent…) affichée sur l'accueil et la page `/decouvrir` pour les visiteurs et sur le tableau de bord pour les inscrits.

Sur une fiche `/pays/…`, le pays de la page est joint à la question (`pourLeChat` dans `ChatVoyageurs.jsx`), sans être affiché au visiteur. Sans pays reconnu, le chat reçoit seulement la liste des pays qui ont une fiche : il demande le pays, ou nomme celui du lieu cité et la question est alors reposée avec ses fiches.

## Vue d'ensemble

```
Navigateur (ChatVoyageurs.jsx)
   │  supabase.functions.invoke('chat-voyageurs', { messages, visiteur })
   ▼
Edge Function chat-voyageurs (Deno)
   ├─ identifie la personne (compte, abonnement, administrateur) via le jeton
   ├─ applique les limites quotidiennes (fonction SQL chat_consommer)
   ├─ charge les fiches pays actives et compagnies (tables d_info_pays et d_info_compagnies)
   ├─ appelle l'API Anthropic (modèle Claude Haiku) avec :
   │     • des consignes qui contiennent les fiches
   │     • l'outil de recherche web, limité à diplomatie.gouv.fr et uber.com
   └─ renvoie { reponse, sources } (ou rend la question si l'appel échoue)
```

Le front ne contient aucune clé : la clé de l'API Anthropic n'existe que comme secret de l'Edge Function.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `src/components/ChatVoyageurs.jsx` | Bulle, catégories, historique, invitation à s'inscrire, gestion des erreurs 429 |
| `supabase/functions/chat-voyageurs/index.ts` | Edge Function : consignes, limites, appel Claude, mise en forme des sources |
| `supabase/chat_voyageurs_limites.sql` | Compteurs quotidiens et fonctions `chat_consommer` / `chat_rendre` |
| `supabase/chat_voyageurs_manques.sql` | Compteur des questions sans fiche et fonction `chat_noter_manques` |
| `supabase/info_pays.sql` | Table des fiches pays, règles d'accès |

## Secrets et déploiement

- Secret requis : `ANTHROPIC_API_KEY` (Supabase, Edge Functions, Secrets). `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis par Supabase.
- La fonction est déployée avec la vérification JWT activée (valeur par défaut, rien dans `config.toml`). Un visiteur sans compte envoie la clé publique du site : la fonction ne trouve alors aucun utilisateur et le traite comme visiteur.
- Origines autorisées (CORS) : `levoyagepourtous.com`, `www.levoyagepourtous.com` et `localhost:5173`. Pour un autre domaine, modifier `ALLOWED_ORIGINS`.
- Déploiement : `supabase functions deploy chat-voyageurs`, ou via l'outil MCP Supabase. Le fichier du dépôt est identique à la version en production (version 24) au 01/01/2027.

## Réglages dans le code

Dans `index.ts` :

| Constante | Valeur | Effet |
| --- | --- | --- |
| `MODE_TEST` | `false` | À `true`, seul un administrateur peut utiliser le chat |
| `LIMITE_VISITEUR` | 5 | Questions par jour pour un visiteur (par navigateur) |
| `LIMITE_INSCRIT` | 15 | Questions par jour pour un inscrit gratuit |
| `LIMITE_PAR_IP` | 30 | Questions par jour derrière une même connexion (visiteurs) |
| `LIMITE_SITE` | 300 | Plafond quotidien du site (visiteurs et inscrits gratuits) |
| `PLANS_PAYANTS` | `occasional`, `frequent` | Abonnés sans limite (comme les administrateurs) |
| `MODELE` | `claude-haiku-5-5` | Modèle utilisé |
| `MAX_MESSAGES` / `MAX_CARACTERES` | 20 / 1000 | Historique envoyé et longueur d'une question |

Dans `ChatVoyageurs.jsx` : `MODE_TEST` (à garder identique à celui de la fonction), `PAGES` (`/`, `/decouvrir` et `/dashboard`), `CATEGORIES` (boutons et pays proposés), `ECHANGES_AVANT_INVITATION`.

## Limites quotidiennes

- Les compteurs sont dans une table dédiée, remise à zéro chaque jour à minuit (heure de Paris), avec purge des lignes de plus de 2 jours.
- Clés de compteur : `inscrit:<id>`, `visiteur:<identifiant du navigateur>`, `ip:<empreinte>`, `site`.
- **L'adresse IP n'est jamais enregistrée** : seule une empreinte, recalculée chaque jour avec un secret différent, sert de clé.
- Une question est comptée avant l'appel à Claude. Si l'appel échoue, `chat_rendre` la rend à la personne (elle reste comptée pour le plafond du site).
- Les deux fonctions SQL ne sont exécutables que par la clé de service.

## Fiches pays

La fonction injecte dans les consignes toutes les fiches actives. Le modèle doit répondre uniquement avec la fiche quand elle existe, et ne chercher sur le web que sinon.

Colonnes : `pays`, `rubrique`, `nationalite` (null si valable pour tous), `contenu` (JSON), `source_url`, `sources` (liste de `{ nom, url, ville? }`), `verifie_le`, `actif`. Une seule fiche par couple pays / rubrique / nationalité.

Contenus en service :

| Rubrique | Nationalité | Clés de `contenu` |
| --- | --- | --- |
| `formalites` | `française` | `visa`, `duree`, `passeport`, `carte_identite`, `long_sejour`, et selon le pays `prix_visa`, `a_savoir` |
| `se_deplacer` | (vide) | `applis`, `taxis`, `en_ville`, `entre_villes`, `location_voiture`, et `aeroport` (texte) ou `aeroports` (une entrée par ville) |
| `argent` | (vide) | `monnaie`, `carte_ou_especes`, `retrait_change`, `pourboire`, `a_savoir` |
| `sante` | (vide) | `vaccins_obligatoires`, `vaccins_conseilles`, `paludisme`, `moustiques`, `eau_repas`, `assurance`, `fievre`, `urgence` |
| `securite` | (vide) | `niveau`, `zones_a_eviter`, `risques`, `lois`, `urgence` |
| `bebe` | (vide) | `papiers`, `sante`, `moustiques`, et `sur_place` ou `voiture` et `chaleur` |
| `telephone` | (vide) | `operateur`, `esim`, `compatibilite`, `reglage`, `appels`, `sim_locale` |
| `quand_partir` | (vide) | `meilleure_periode`, `a_eviter`, `a_savoir` |
| `fetes` | (vide) | `annee`, `dates` (une entrée par fête), `a_savoir`. À refaire chaque année |
| `pratique` | (vide) | `langue`, `decalage_horaire`, `prises`. Le décalage de l'Égypte contient des dates 2027 |
| `douane` | (vide) | `argent_liquide`, `alcool_tabac`, `medicaments`, `interdits`, `retour_france` |
| `probleme` | (vide) | `urgences`, `consulat`, `passeport_vole`, `carte_volee`, `avant_de_partir` |

Pour ajouter une fiche : insérer une ligne avec un administrateur (la table n'est accessible qu'aux administrateurs), en renseignant `verifie_le` et au moins une source. Une source rattachée à une `ville` ne s'affiche que quand la réponse concerne cette ville.

### Fiches compagnies

Table `d_info_compagnies`, accessible seulement aux administrateurs : `compagnie`, `rubrique`, `contenu` (JSON), `sources` (liste de `{ nom, url, champs? }`), `verifie_le`, `actif`. Une seule fiche par couple compagnie / rubrique. Si la lecture de cette table échoue, le chat répond encore sur les pays.

| Rubrique | Clés de `contenu` |
| --- | --- |
| `bagages` | `cabine`, `tarif_basic`, `soute`, `soute_par_destination` (départ de Paris, par ville, cabine et tarif), `flying_blue`, `bagage_en_plus`, `trop_lourd_ou_grand`, `bebe`, `poussette_cabine`, `liquides`, `batterie_externe`, `cigarette_electronique`, `bagage_manquant`, `bagage_abime`, `a_savoir` |
| `xp` | `bareme` (par distance et cabine), `par_destination`, `tarif_economy`, `correspondance`, `statuts`, `a_savoir` |

Compagnies en service : Air France, easyJet, Emirates, Etihad, Iberia, Qatar Airways, Ryanair, Transavia, Vueling. La fiche `xp` est désactivée (`actif` = false) : le chat ne répond pas sur les XP, le barème sert à EVA. Les sources sont uniquement les pages officielles de la compagnie. Une source avec `champs` ne s'affiche que si la réponse utilise un de ces champs. Le site d'Air France refuse les lectures automatiques : la mise à jour se fait depuis un vrai navigateur.

Dès qu'une fiche est utilisée, le modèle termine sa réponse par une ligne `FICHES: Pays/rubrique[/Ville]` (ou `Compagnie/rubrique[/champ]`). La fonction la retire du texte et affiche à la place les sources de la fiche sous la réponse.

## Consignes du modèle

Elles sont dans `construireConsignes()` : tutoiement, réponse dans la langue du visiteur, 120 mots maximum, formalités pour un Français par défaut, règles pour les mineurs, les bébés, la santé (France Diplomatie uniquement), Uber et les déplacements, refus des sujets hors voyage. Toute modification demande un redéploiement de la fonction.

## Confidentialité

- Le texte des questions n'est pas enregistré par LVPT. Il est envoyé à Anthropic pour produire la réponse.
- Seuls des compteurs sont stockés : les limites quotidiennes (clé, jour, nombre) et les questions sans fiche (mois, destination, sujet, nombre), sans lien avec le visiteur.
- Le chat se base sur des informations publiques : il ne remplace pas les sources officielles, ce que ses réponses rappellent en cas de doute.

## Bouton vers la recherche de vols

- Affiché une seule fois par conversation, sous la première réponse où une destination est reconnue (`src/data/destinationsChat.js`, sans appel à Claude).
- Ville citée : cette ville. Pays seul : sa capitale, sauf si elle n'a presque pas de vols internationaux (Abidjan, Genève, Dar es Salaam, Johannesburg).
- Pas de bouton après une question sur un vol de papiers, une perte, un accident, une urgence.
- Visiteur : formulaire de `/decouvrir` déplié. Personne connectée : même formulaire dans le tableau de bord. La destination passe par `location.state.destinationVol`.
- Pour un nouveau pays, l'ajouter dans `destinationsChat.js`.

## Message du Comptoir

- Après 3 réponses, remplace l'invitation générale si le pays dont on parle a des posts (vue `v_public_comptoir_pays`, script `supabase/v_public_comptoir_pays.sql`).
- La vue est lisible sans compte : pays, nombre de posts, titre du plus récent. Posts d'un admin ou modérés seulement, sans « Monde ».
- Visiteur : inscription, puis arrivée sur `/voyage-commun?pays=…` (`returnTo.js`). Personne connectée : lien direct.
- Pas de post pour le pays, ou vue indisponible : invitation générale.

## Demande d'itinéraire

- Reconnue dans la page (`demandeItineraire`), sans appel à Claude. Claude ne rédige pas de programme.
- Visiteur : encadré affiché tout de suite sous la réponse (3 derniers itinéraires avec un compte gratuit, abonnement pour tous), puis arrivée sur `/itineraires` après l'inscription. Personne connectée : lien direct.
- Sur cette réponse, ni bouton billet, ni autre invitation.

## Choix des fiches envoyées à Claude

- `choisirFiches` ne garde que les pays et compagnies cités par le visiteur dans la conversation. Dans le doute, toutes les fiches pays sont envoyées.
- Un pays est reconnu par son nom, les villes de son champ `aeroports` et la liste `AUTRES_NOMS`. **Pour un nouveau pays, compléter `AUTRES_NOMS`** avec les autres villes, les régions et le nom anglais.
- Ville présente dans plusieurs pays : l'inscrire dans chacun. Les fiches de tous ces pays sont envoyées, et Claude demande lequel si besoin.
- Pays sans fiche (Japon…) : aucune fiche, recherche sur France Diplomatie.
- Bagages sans compagnie citée : toutes les fiches compagnies.
- Les journaux de la fonction indiquent les fiches envoyées à chaque question.

## Sources de « En cas de problème »

Pour la rubrique `probleme`, le modèle cite chaque champ utilisé (`FICHES: Égypte/probleme/passeport_vole`). Une source qui a des `champs` ne s'affiche que si l'un d'eux est cité. Si aucun champ n'est cité, toutes les sources s'affichent. Une source sans `champs` s'affiche quand aucune source précise ne correspond.

Pour `se_deplacer`, le champ `location_voiture` est cité quand la réponse parle de voiture : ses sources s'ajoutent alors aux sources générales du pays. Une source de ville, elle, les remplace.

## Pages pays

Les mêmes fiches alimentent le site, par la vue publique `v_public_info_pays` (`supabase/v_public_info_pays.sql`) : tout ce qui est `actif` dans `d_info_pays` est donc visible par tous.

| Page | Fichier |
| --- | --- |
| `/pays` (liste) | `src/components/pays/ListePays.jsx` |
| `/pays/:slug` (fiche) | `src/components/pays/FichePays.jsx` |
| Globe de `/decouvrir` | `src/components/pays/GlobePays.jsx` (bibliothèque `cobe`) |
| Version pour les moteurs de recherche et les aperçus de lien | `api/seo/pays.js`, `api/seo/sitemap.js`, `vercel.json` |

- Un pays ajouté dans `d_info_pays` a sa page, sa place dans la liste, le globe et le plan du site sans toucher au code. Une rubrique absente ne s'affiche pas.
- `src/data/fichesPays.js` lit les textes : mois de `quand_partir`, dates de `fetes`, numéros de `urgences`, durée des trajets. Garder la forme des fiches existantes (« Novembre à mars. », « Police : 17. »).
- Données fixes des 196 pays : `src/data/pays.json` (capitale, fuseau, monnaie) et `public/formes-pays/` (contours, projet world-countries, licence ODbL).
- Les 3 boutons sous le globe : `MIS_EN_AVANT` dans `GlobePays.jsx`.
- Le bouton « Préparer mon voyage » (`NextTripCard.jsx`) s'affiche si le pays du vol a une fiche.

## Accès par EVA (n8n)

Le workflow « EVA - Outil Infos Voyage » lit les mêmes fiches (`actif` = true) en lecture seule, sans IA. EVA l'appelle avec l'outil `infos_voyage` (`pays`, `sujets`, `compagnie`) et écrit la réponse. Une fiche ajoutée ou corrigée dans Supabase sert donc au site et à EVA, sans rien changer dans n8n. Une nouvelle rubrique est à ajouter dans la liste `RUBRIQUES` du nœud « Choisir les fiches » et dans la description de `sujets` du nœud `infos_voyage`.

## Compteur des questions sans fiche

Table `s_chat_manque` (lecture réservée aux administrateurs) : `mois`, `destination` (pays ou compagnie), `sujet`, `repondu`, `nb`. `repondu` = true : le chat a répondu sans fiche (recherche ou information générale). false : il n'a pas pu répondre.

Le modèle ajoute une ligne `MANQUE: Japon/formalites/oui`, retirée avant l'affichage. `lireManques()` ne garde que des noms de listes connues (pays du monde, `COMPAGNIES`, `SUJETS`), sinon « Autre » / `autre` : le texte d'un visiteur ne peut donc pas être enregistré. Les questions d'un administrateur ne sont pas comptées.

```sql
select destination, sujet, repondu, sum(nb) as questions
from s_chat_manque group by 1, 2, 3 order by questions desc;
```
