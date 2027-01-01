# WORK

Plateforme carrière pour l'Algérie : offres d'emploi, matching candidat ↔ poste, agent carrière, CV, messagerie et communautés.
Interface en 3 langues (français, anglais, arabe avec mise en page de droite à gauche), salaires en dinars, régions et wilayas algériennes.

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Architecture](#architecture)
3. [Modèle de données](#modèle-de-données)
4. [Algorithmes clés](#algorithmes-clés)
5. [Sécurité](#sécurité)
6. [Qualité et tests](#qualité-et-tests)
7. [Installation locale](#installation-locale)
8. [Scripts](#scripts)
9. [Déploiement](#déploiement)
10. [Choix techniques](#choix-techniques)

---

## Fonctionnalités

| Parcours                     | Ce que fait l'utilisateur                                                                                                                                                        |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Candidat**                 | Crée son profil, construit et publie son CV, reçoit des offres classées par compatibilité, postule et suit ses candidatures.                                                     |
| **Agent carrière**           | Calcule un score de préparation (0–100) et propose les missions qui l'augmentent le plus (compléter le profil, combler une compétence manquante, relancer une candidature…).     |
| **Recruteur**                | Crée sa page entreprise, demande sa vérification, invite son équipe, publie des offres, planifie les entretiens et suit les candidatures (statuts, historique, statistiques).    |
| **Université**               | Tient la page de son établissement, annonce des salons de l'emploi en son nom et ouvre des communautés pour ses étudiants.                                                       |
| **Studio IA**                | Relit un CV, rédige une lettre, prépare un entretien, mesure l'écart de compétences et décrypte une annonce. Sans clé configurée, l'outil le dit au lieu d'inventer une réponse. |
| **CV**                       | Plusieurs CV en français, anglais ou arabe (de droite à gauche), avec historique des versions et export PDF.                                                                     |
| **Réseau**                   | Fil d'actualité, abonnements, messagerie temps réel, communautés avec salons et rôles (propriétaire, admin, modérateur, membre).                                                 |
| **Coach / feuille de route** | Plan d'apprentissage semaine par semaine vers un objectif de poste.                                                                                                              |

Les modules secondaires (événements, marketplace freelance, idées de projets, tendances) restent accessibles par URL mais ne sont pas mis en avant dans la navigation : le périmètre principal est le parcours « trouver un poste et s'y préparer ».

---

## Architecture

Monorepo npm workspaces :

```
work/
├─ apps/
│  ├─ web/        Next.js 15 (App Router), React 19, Tailwind, next-intl, TanStack Query, Zustand
│  └─ api/        Express, Mongoose (MongoDB), Redis, BullMQ, Socket.io, Zod
├─ packages/
│  └─ types/      Types TypeScript partagés front ↔ API (@work/types)
├─ docker-compose.yml   MongoDB + Redis pour le développement
└─ render.yaml          Déploiement de l'API (Render Blueprint)
```

```mermaid
flowchart LR
  subgraph Client
    B[Navigateur]
  end
  subgraph Web["apps/web · Next.js"]
    P[Pages App Router] --> Q[TanStack Query]
    Q --> AX[Client axios + refresh JWT]
    P --> S[Socket.io client]
  end
  subgraph API["apps/api · Express"]
    R[Routes /api/v1] --> MW[Middlewares : auth, RBAC, validation Zod, rate limit]
    MW --> M[Modules métier]
    M --> DB[(MongoDB)]
    M --> RD[(Redis)]
    M --> J[BullMQ : digests, rappels, scores]
    WS[Socket.io] --> RD
  end
  B --> P
  AX -->|HTTPS + Bearer| R
  S -->|WebSocket + JWT| WS
```

**Organisation de l'API.** Chaque domaine est un module autonome dans `apps/api/src/modules/<domaine>/` :
`*.model.ts` (schéma Mongoose), `*.service.ts` (logique métier), `*.routes.ts` (HTTP + validation), `*.test.ts` / `*.int.test.ts` (tests).
Toutes les réponses suivent la même enveloppe : `{ success, data, error, meta }` (`src/utils/response.ts`).

**Temps réel.** Socket.io authentifié par JWT ; salons `user:{id}` (notifications) et `room:{id}` (conversations) ; l'adaptateur Redis, quand il est disponible, permet plusieurs instances de l'API.

**Redis est facultatif.** Sessions, compteurs OTP et jetons à usage unique passent par une petite interface clé-valeur (`src/config/redis.ts`). Au démarrage, l'API utilise Redis s'il répond ; sinon elle bascule sur MongoDB (`src/config/mongoStore.ts`, index TTL) et exécute les tâches de fond avec des minuteurs internes. `/health` indique le stockage actif.

**Internationalisation.** Tous les textes de l'interface sont dans `apps/web/messages/{fr,ar,en,es,de}.json` (même jeu de clés dans les 5 fichiers). La langue vient du cookie `work-locale` ou de l'en-tête `Accept-Language` ; l'arabe passe la page en `dir="rtl"` avec la police IBM Plex Sans Arabic.

---

## Modèle de données

```mermaid
erDiagram
  USER ||--o| PROFILE : "a"
  USER ||--o{ CV : "écrit"
  USER ||--o{ APPLICATION : "envoie"
  USER }o--o{ COMPANY : "membre de"
  COMPANY ||--o{ JOB : "publie"
  JOB ||--o{ APPLICATION : "reçoit"
  COMPANY ||--o{ REVIEW : "est notée"
  USER ||--o{ POST : "publie"
  USER }o--o{ COMMUNITY : "membership (rôle)"
  COMMUNITY ||--o{ CHANNEL : "contient"
  USER ||--o{ ROADMAP : "suit"
  USER ||--|| GAMIFICATION : "XP, niveau, badges"
```

| Collection                    | Champs importants                                                                          | Index                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `users`                       | email (unique), handle (unique), role, skills, passwordHash                                | email, handle                                                               |
| `jobs`                        | companyId, title, type, experienceLevel, region, salaryMin/Max (DZD), skills, `skillsNorm` | texte (titre, description, compétences), `skillsNorm`, `status + createdAt` |
| `applications`                | jobId, userId, status, `timeline[]`                                                        | unique `(jobId, userId)`                                                    |
| `companies`                   | slug (unique), members, verified                                                           | slug, members                                                               |
| `cvs`                         | userId, sections[], slug public                                                            | userId                                                                      |
| `communities` / `memberships` | slug, rôle du membre                                                                       | `(communityId, userId)` unique                                              |

`skillsNorm` est une copie normalisée (minuscules, sans doublons) des compétences, tenue à jour par des hooks Mongoose ; le matching l'interroge pour être insensible à la casse sans perdre l'écriture d'origine affichée au candidat.

---

## Algorithmes clés

### Score de préparation (agent carrière)

`apps/api/src/modules/agent/readiness.ts` — fonctions pures, testées unitairement.

| Dimension | Poids | Calcul                                                                                                                   |
| --------- | ----- | ------------------------------------------------------------------------------------------------------------------------ |
| Profil    | 25 %  | Points par élément : photo 10, titre 15, bio 10, ville 10, compétences 25 (plafond à 8), parcours 20, e-mail vérifié 10. |
| Preuves   | 25 %  | CV existant 50 + CV modifié depuis moins de 60 jours 20 + avancement de la feuille de route × 30.                        |
| Marché    | 30 %  | Meilleur score de compatibilité parmi les offres ouvertes.                                                               |
| Dynamique | 20 %  | Candidatures actives (60 pts à 5) + étape entretien 25 + offre 15 − 10 par candidature inactive (max 3).                 |

Score global = somme pondérée, arrondie, bornée à [0, 100]. Paliers : fondations < 40 ≤ en construction < 70 ≤ prêt < 85 ≤ remarquable.

### Missions

`apps/api/src/modules/agent/missions.ts`. Chaque règle déclare **quand** elle s'applique et **à quoi ressembleraient les signaux une fois la mission faite** (`simulate`). L'impact affiché est `score(après) − score(avant)` calculé avec le même modèle : aucun chiffre n'est inventé. Les missions sont triées par impact (avec une priorité pour les urgences, ex. un entretien en cours), puis limitées à 6.

### Matching candidat ↔ offre

`apps/api/src/modules/match/match.service.ts`.

| Critère      | Poids | Calcul                                                                                                     |
| ------------ | ----- | ---------------------------------------------------------------------------------------------------------- |
| Compétences  | 45 %  | 70 % × (compétences couvertes / demandées) + 30 % × min(couvertes, 6) / 6                                  |
| Expérience   | 18 %  | 100 − 18 × écart de niveau (stagiaire → principal)                                                         |
| Localisation | 12 %  | Télétravail 100 ; sinon 100 − km / 6, plancher à 20, selon la distance entre chefs-lieux ; lieu inconnu 70 |
| Fraîcheur    | 10 %  | 100 jusqu'à 14 jours, puis décroissance linéaire jusqu'à 90 jours                                          |
| Intérêts     | 15 %  | 25 points par compétence déjà présente dans les candidatures passées                                       |

Le résultat contient le détail par critère, les compétences couvertes/manquantes et des raisons lisibles. Si une clé de modèle de langage est configurée, les meilleurs résultats sont réordonnés par similarité vectorielle et reçoivent une explication rédigée ; sinon le classement déterministe ci-dessus est utilisé tel quel.

---

### Wilayas : une seule source de vérité

`packages/types/wilayas.js` contient les 58 wilayas (code, noms français et arabe, coordonnées du chef-lieu) et les fonctions associées ; l'API et le site utilisent le même fichier.

- **Localisation comprise** : « Hassi Messaoud » devient la wilaya 30, en français, en arabe, avec ou sans accents. Le champ `wilaya` d'une offre est recalculé à chaque enregistrement.
- **Marché** : `GET /wilayas` donne par wilaya le nombre d'offres ouvertes et le salaire médian.
- **Rayon** : `GET /jobs?wilaya=31&radius=100` cherche dans toutes les wilayas à moins de 100 km.
- **Alertes** : `PUT /wilayas/31/watch`. À la publication, `announcedAt` est posé de façon atomique : une offre modifiée ou rouverte ne notifie jamais deux fois.

### Plaque de membre

`apps/api/src/modules/plates`. Format réel des plaques algériennes : rang sur 5 chiffres, catégorie et année, wilaya (`00042 126 31`). Le rang vient d'un compteur atomique par wilaya et par année, un index unique garantit l'absence de doublon, et deux demandes simultanées du même membre reçoivent la même plaque.

### Recherche et pagination des offres

`apps/api/src/modules/jobs/jobs.query.ts`. Chaque mot tapé doit commencer un mot de l'offre (titre, compétences, lieu) ou du nom de l'entreprise, sans tenir compte des accents : « dev oran » trouve « Développeur Mobile » à Oran. Le curseur combine la valeur de tri et l'identifiant, donc aucune offre n'est sautée ni répétée, même à salaire égal ou absent.

## Sécurité

- **Authentification** : JWT d'accès (15 min) + jeton de rafraîchissement (7 j) en cookie `httpOnly`, rotation au rafraîchissement ; mots de passe hachés avec bcrypt (coût 12). OTP par e-mail optionnel à la connexion.
- **Autorisation** : RBAC par rôle (`requireRole`) et par propriété de la ressource ; matrice de permissions des communautés (`lib/communityPermissions.ts` côté web, vérifiée côté API).
- **Validation** : schémas Zod sur toutes les entrées ; listes blanches sur les `PATCH` pour empêcher l'assignation de masse (propriétaire, badge vérifié, compteurs) ; identifiants malformés → 400.
- **Session première partie** : le navigateur appelle l'API sur le domaine du site (`/api/v1`, relayé par `next.config.mjs`). Le cookie n'est donc pas tiers : Safari le conserve, et `SameSite=Lax` empêche les autres sites de l'envoyer. Les onglets renouvellent la session à tour de rôle, et une panne réseau ne déconnecte personne.
- **Protection** : Helmet, CORS restreint à l'origine du site, uploads signés côté serveur (dossier validé). Limitation de débit par compte à la connexion, par personne ensuite, par adresse pour les visiteurs.
- **IA** : la clé reste sur le serveur, chaque membre a un quota quotidien (`AI_DAILY_LIMIT`) et choisit si l'IA peut lire son profil et si ses conversations sont gardées.
- **Données de démonstration** : `npm run seed` refuse d'effacer une base en ligne et d'y créer des comptes avec le mot de passe public.
- **Secrets** : uniquement en variables d'environnement (`.env` ignoré par git, modèle dans `.env.example`), validés au démarrage.

---

## Qualité et tests

| Niveau      | Outil                                   | Portée                                                                                                                             |
| ----------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Unitaires   | Vitest                                  | Algorithmes (readiness, missions, matching), utilitaires, stores, hooks, client HTTP                                               |
| Intégration | Vitest + Supertest + MongoDB en mémoire | Chaque route de l'API : succès, 400, 401, 403, 404, règles de propriété                                                            |
| End-to-end  | Playwright                              | Inscription, connexion + candidature, offre et entretien côté recruteur, CV, communautés, Studio IA, université, langues, sessions |

- Couverture minimale imposée : **80 %** des lignes (`npm run test:coverage` échoue en dessous).
- Les tests E2E démarrent leur propre API sur une base MongoDB en mémoire avec les données de démonstration : aucun service externe n'est nécessaire.
- CI GitHub Actions (`.github/workflows/ci.yml`) : lint + Prettier → typecheck + tests avec couverture + build de production → E2E.
- Hooks git : ESLint/Prettier sur les fichiers modifiés avant chaque commit, typecheck avant chaque push.

---

## Installation locale

Prérequis : Node.js ≥ 20.19, Docker (pour MongoDB ; Redis est facultatif).

```bash
cp .env.example .env
docker compose up -d mongo redis
npm install
npm run seed
npm run dev
```

- Web : http://localhost:3000 — API : http://localhost:4000/api/v1
- Comptes de démonstration (mot de passe `password123`) : `demo@work.app` (candidat), `yanis@work.app` (recruteur chez Rihla), `meriem@work.app` (recruteuse chez Atlas Télécom). Ces entreprises sont inventées et affichées comme « Exemple ».

> **Windows + OneDrive** : OneDrive peut corrompre `node_modules` et `.next`. Le script `predev` vide `.next` à chaque démarrage ; le plus sûr reste de placer le dépôt hors d'OneDrive (ex. `C:\dev\work`).

---

## Scripts

| Commande                                | Rôle                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`                           | API + web en parallèle                                                  |
| `npm run build`                         | Build de production (web + API)                                         |
| `npm run typecheck`                     | Vérification TypeScript de tout le monorepo                             |
| `npm run lint` / `npm run format:check` | ESLint / Prettier                                                       |
| `npm run test`                          | Tests unitaires et d'intégration                                        |
| `npm run test:coverage`                 | Idem avec rapport de couverture et seuil de 80 %                        |
| `npm run test:e2e`                      | Tests Playwright (démarre API + web automatiquement)                    |
| `npm run seed` / `npm run seed:reset`   | Données de démonstration (entreprises, offres, profils algériens)       |
| `npm run migrate:skills`                | Remplit `skillsNorm` sur les offres créées avant son introduction       |
| `npm run demo:label`                    | Marque « Exemple » les entreprises d'une ancienne base de démonstration |

---

## Déploiement

Pas à pas complet dans **[DEPLOYMENT.md](DEPLOYMENT.md)**. En résumé :

| Composant          | Service                          |
| ------------------ | -------------------------------- |
| Web (`apps/web`)   | Vercel                           |
| API (`apps/api`)   | Render (Blueprint `render.yaml`) |
| Base de données    | MongoDB Atlas                    |
| Redis (facultatif) | Upstash                          |
| Médias             | Cloudinary (uploads signés)      |

---

## Choix techniques

| Choix                              | Pourquoi                                                                                                                                                                                                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo + types partagés**      | Le front et l'API utilisent les mêmes types (`@work/types`) : un changement de contrat casse la compilation des deux côtés au lieu de casser en production.                                                                 |
| **MongoDB**                        | Documents imbriqués naturels pour les CV (sections variables), les historiques de candidature et les profils ; index texte pour la recherche d'offres.                                                                      |
| **Agent déterministe**             | Le score et les missions sont des fonctions pures : explicables, testables, reproductibles et gratuits à exécuter. Le modèle de langage n'est qu'un complément optionnel (explications, assistant).                         |
| **Redis + BullMQ**                 | Tâches différées (digests, rappels d'événements) hors du cycle requête/réponse, et partage de l'état Socket.io entre instances.                                                                                             |
| **next-intl**                      | Messages ICU (pluriels arabes à 6 formes), rendu serveur et client avec les mêmes fichiers.                                                                                                                                 |
| **Identité visuelle « Registre »** | Palette inspirée de l'Algérie (bleu Casbah, rouge tampon, cèdre, chaux), typographies IBM Plex Sans / Archivo, interface sobre sans animations décoratives. Jetons de design centralisés dans `apps/web/styles/tokens.css`. |
