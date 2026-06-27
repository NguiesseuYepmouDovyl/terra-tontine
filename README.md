# 🌱 Terra Tontine

Plateforme full-stack de gestion de tontines communautaires : cycles d'épargne, prêts avec amortissement, enchères, caisse de solidarité, vie communautaire et score de fiabilité des membres.

- **Front-end** : HTML + Tailwind (CSS pré-compilé) + Web Components vanilla — charte Material 3 « terre & vert », thèmes clair/sombre, i18n FR/EN.
- **Back-end** : NestJS (TypeScript) + PostgreSQL + Prisma.
- **Sécurité** : JWT double jeton en cookies HttpOnly, Argon2id, Helmet, CORS strict, rate limiting, RBAC.
- **Devise** : FCFA (XAF) par défaut.

---

## 🚀 Démarrage rapide (Docker)

```bash
# À la racine du projet
docker compose up --build
```

Cela lance trois services :

| Service   | URL                          | Description                    |
|-----------|------------------------------|--------------------------------|
| Front-end | http://localhost:8080        | Interface (Nginx)              |
| API       | http://localhost:3000/api    | Back-end NestJS                |
| PostgreSQL| localhost:5432               | Base de données                |

Au démarrage du conteneur API, le schéma est initialisé automatiquement : les
migrations Prisma sont appliquées si elles existent, sinon le schéma est
synchronisé via `prisma db push`. Pour un suivi de migrations en production,
générez une migration initiale : `npx prisma migrate dev --name init`.

### Charger les données de démonstration

Le seed n'est pas exécuté automatiquement (image de production épurée). Une fois la stack lancée :

```bash
cd backend
npm install
# pointe vers la base dockerisée
$env:DATABASE_URL="postgresql://terra:terra_secret@localhost:5432/terra_tontine?schema=public"  # PowerShell
npm run db:seed
```

### Comptes de démonstration (mot de passe : `Password123`)

| E-mail                        | Rôle      |
|-------------------------------|-----------|
| admin@terratontine.cm         | ADMIN     |
| tresorier@terratontine.cm     | TRESORIER |
| membre1@terratontine.cm       | MEMBRE    |
| membre2@terratontine.cm       | MEMBRE    |

---

## 🛠️ Développement local (sans Docker)

**Prérequis** : Node 20+, PostgreSQL 14+.

```bash
cd backend
cp .env.example .env        # adapter DATABASE_URL et les secrets JWT
npm install
npx prisma migrate dev      # crée le schéma + migrations
npm run db:seed             # données de démo
npm run start:dev           # API sur http://localhost:3000/api
```

Front-end : le CSS est **pré-compilé avec Tailwind** (pas de CDN). Après un clone
ou toute modification de classes :

```bash
cd frontend
npm install
npm run build:css     # génère assets/css/tailwind.css (ou npm run watch:css en dev)
```

Puis servir le dossier `frontend/` avec n'importe quel serveur statique
(ex. `npx serve frontend`) et ouvrir `index.html`. Renseigner si besoin
`window.TERRA_API_URL` avant de charger `client.js`.

---

## 🔐 Sécurité

- **Authentification JWT double jeton** : Access (15 min) + Refresh (7 j), tous deux
  en **cookies `HttpOnly` + `Secure` + `SameSite=Strict`**. Rotation du refresh token
  (le hash seul est stocké en base, jamais le token brut).
- **Hachage des mots de passe** : Argon2id.
- **Helmet** (en-têtes HTTP), **CORS strict** (origine front uniquement, cookies autorisés).
- **Rate limiting** : 100 req/min global, **5 tentatives/min sur `/auth/login`**.
- **Validation** : `class-validator` + `ValidationPipe` (whitelist + rejet des champs inconnus).
- **RBAC** : rôles `MEMBRE` / `TRESORIER` / `ADMIN`. Les routes sensibles
  (Configuration & Sanctions) sont réservées aux rôles privilégiés via `@Roles()` + `RolesGuard`.

---

## 🧮 Score de Fiabilité

Calculé sur la **ponctualité des paiements** (contributions de cycles + échéances de prêts) :

```
score = 100 − (tauxRetard × 30) − (tauxManqué × 60) − impactPénalités + bonusAncienneté
        borné à [0, 100]
```

Recalculé automatiquement à chaque paiement et à chaque sanction.
Voir `backend/src/reliability/reliability.service.ts`.

---

## 📁 Structure

```
Terra Tontine/
├─ frontend/
│  ├─ index.html                  redirige vers la connexion
│  ├─ pages/                      11 pages (dashboard, members, loans, …)
│  └─ assets/
│     ├─ css/theme.css
│     └─ js/
│        ├─ tailwind-config.js     charte graphique unique
│        ├─ api/client.js          client fetch + cookies + auto-refresh
│        ├─ components/sidebar.js   <terra-sidebar> (navigation centralisée)
│        └─ pages/login.js
├─ backend/
│  ├─ prisma/schema.prisma         modèle de données (montants Decimal, ACID)
│  ├─ prisma/seed.ts
│  └─ src/
│     ├─ main.ts                   sécurité (helmet, cors, cookies, validation)
│     ├─ auth/                     JWT, Argon2id, rotation, cookies
│     ├─ common/                   guards (JWT, RBAC), décorateurs, filtre
│     ├─ users/ cycles/ loans/ auctions/ solidarity/ community/ settings/ reports/ reliability/
│     └─ prisma/
├─ scripts/                        outils de découpage/harmonisation du front
├─ docker-compose.yml
└─ README.md
```

---

## 🔌 Aperçu de l'API (`/api`)

| Domaine        | Routes principales |
|----------------|--------------------|
| Auth           | `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` · `GET /auth/me` |
| Users          | `GET /users` · `GET /users/:id` · `PATCH /users/:id/role` |
| Cycles         | `POST /cycles` · `GET /cycles` · `POST /cycles/:id/join` · `POST /cycles/:id/activate` · `POST /cycles/contributions/:id/pay` |
| Prêts          | `POST /loans/preview` · `POST /loans` · `POST /loans/:id/approve` · `POST /loans/:id/installments/:iid/pay` |
| Enchères       | `GET /auctions` · `POST /auctions/:id/bids` · `POST /auctions/:id/award` |
| Solidarité     | `GET /solidarity/fund` · `POST /solidarity/claims` · `POST /solidarity/claims/:id/decide` |
| Communauté     | `GET/POST /community/posts` · `GET/POST /community/meetings` · `POST /community/meetings/:id/attend` · `GET/POST /community/polls` · `POST /community/polls/:id/vote` |
| Config/Sanctions | `GET /settings/config` · `PATCH /settings/config` · `POST /settings/penalties` |
| Rapports       | `GET /reports/dashboard` · `GET /reports/summary` · `GET /reports/transactions` |
| Fiabilité      | `GET /reliability/me` · `POST /reliability/recalculate` |

---

## ✨ Fonctionnalités

- **Cycles de tontine** : création, adhésion, activation (génération de l'échéancier), cotisation
  avec **validation par le trésorier** (déclaration → validation), **versement du pot** et rotation
  automatique du bénéficiaire jusqu'à la clôture.
- **Prêts** : simulateur d'amortissement, demande, approbation/décaissement, échéancier et remboursements.
- **Enchères**, **Caisse de solidarité** (abondement + demandes d'aide), **Sanctions**.
- **Vie communautaire** : comptes rendus (PV), **assemblées** (présence) et **votes** (un bulletin par membre).
- **Score de fiabilité**, **rapports financiers** (grand livre + indicateurs), thèmes clair/sombre, FR/EN.

Le seed (`npm run db:seed`) crée un jeu de données réaliste : 18 comptes
(`admin@`, `tresorier@`, `membre1@`…`membre16@`), 16 cycles, prêts, enchères, aides,
sanctions, assemblées et votes — tous interreliés.

## 📌 Pistes d'amélioration

- Tests e2e automatisés (Jest + Supertest) et pipeline CI/CD.
- Montée NestJS 11 (correction des vulnérabilités transitives) et Redis pour le rate limiter multi-instance.
