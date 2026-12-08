<p align="center">
  <img src="client/public/launchpad-logo.jpg" alt="Launchpad logo" width="88" height="88" />
</p>

<h1 align="center">Launchpad</h1>

<p align="center">
  A full-stack MERN internship discovery platform and Kanban application tracker built for engineering, product, and design applicants in India.
</p>

---

## Demo Screenshots

### Landing Experience & Interactive 3D Pipeline Radar
![Launchpad 3D Landing Hero](./docs/screenshots/landing-hero.png)

### Discover & Application Tracking Showcase

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Discover Internships Feed</strong><br /><br />
      <img src="./docs/screenshots/discover-feed.png" alt="Discover Internships Feed" />
    </td>
    <td width="50%" align="center">
      <strong>Structured Role Highlights Drawer</strong><br /><br />
      <img src="./docs/screenshots/job-detail-drawer.png" alt="Job Detail Drawer" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>6-Stage Application Kanban Board</strong><br /><br />
      <img src="./docs/screenshots/kanban-board.png" alt="Kanban Application Board" />
    </td>
    <td width="50%" align="center">
      <strong>Company Intelligence &amp; People Drawer</strong><br /><br />
      <img src="./docs/screenshots/company-intel-drawer.png" alt="Company Intelligence Drawer" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>Interactive Landing Sandbox</strong><br /><br />
      <img src="./docs/screenshots/landing-workspace.png" alt="Landing Interactive Workspace" />
    </td>
    <td width="50%" align="center">
      <strong>3D Split Sign-In Experience</strong><br /><br />
      <img src="./docs/screenshots/login-3d.png" alt="3D Split Sign-In Page" />
    </td>
  </tr>
</table>

---

## Architecture

```mermaid
flowchart LR
  Browser["React + Vite Client\n(Landing, 3D Auth, Discover Feed, Kanban Board, Drawers)"]
  API["Express API Server\n(Helmet, CORS, Zod, JWT Auth, Rate Limiters)"]
  Sync["Scheduled / Manual Sync\n(node-cron, npm run sync:jobs)"]
  DB[("MongoDB\nUsers, Applications, Jobs, SyncLogs, CompanyCache (7d TTL)")]
  Crustdata["Crustdata API\n(https://api.crustdata.com, v2025-11-01)"]

  Browser -->|"HTTPS + Bearer JWT"| API
  API -->|"Discover Facets & Scoped CRUD"| DB
  API -->|"On-Demand Company Proxy + 7d Cache"| Crustdata
  Sync -->|"Budgeted /job/search + Whole-Word Filter"| Crustdata
  Sync -->|"Upsert India Roles, Close Stale, Write SyncLog"| DB
```

### Key Features
- **Synced Discover Internships (`/discover`)**: Browse locally synced Engineering, Product, and Design internships across India with submit-controlled filters, live facet counts (`Remote`, `Hybrid`, `On-site`, company size, posted window), student shorthand query expansion (`swe`, `fe`, `be`, `fs`, `ml`, `ai`, `ds`, `pm`), plain-text excerpts, structured Quick Highlights (`formatJobDescription.js`), pagination, and one-click duplicate-safe **Save to board** (`POST /api/jobs/:id/save`).
- **6-Stage Application Board (`/board`)**: Drag-and-drop applications across `Saved`, `Applied`, `OA`, `Interview`, `Offer`, and `Rejected` using `@hello-pangea/dnd` with TanStack Query optimistic updates and automatic rollback on failure.
- **3D Orbital Radar Landing & Auth (`/welcome`, `/login`, `/register`)**: Perspective-projected interactive 3D radar sphere (`RadarScene3D.jsx`) with drag-to-orbit inertia, pointer tilt parallax, stage targeting, `prefers-reduced-motion` fallback, and an interactive multi-tab sandbox on the landing page.
- **Crustdata Company Intelligence Proxy**: Server-side debounced company autocomplete, enrichment, open roles, and people search with **Save as contact** — cached in `CompanyCache` with a 7-day MongoDB TTL index and per-user rate limiting.
- **Scheduled & Budgeted Sync**: `node-cron` scheduler and `npm run sync:jobs` sync from Crustdata `POST /job/search` scoped to `SYNC_COUNTRY` and `SYNC_CATEGORIES`, bounded by `SYNC_MAX_REQUESTS` and `SYNC_PAGE_SIZE`, with whole-word internship matching and automatic closing of stale listings.
- **Hardened JWT Auth**: `bcryptjs` (cost 12 + dummy compare), `HS256`-pinned JWT verification, rate-limited login, and persistent session hydration (`AuthContext.jsx`).

---

## Tech Stack
- **Backend**: Node.js, Express, MongoDB (Mongoose), `jsonwebtoken`, `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, Morgan, `node-cron`, Jest + Supertest + `mongodb-memory-server`
- **Frontend**: React 18 (Vite), React Router, TanStack Query, Axios, Tailwind CSS v4, `@hello-pangea/dnd`, custom 3D Canvas renderer (`RadarScene3D`)
- **DevOps**: Multi-stage `Dockerfile`, GitHub Actions CI (`.github/workflows/ci.yml`)

---

## Folder Structure

```text
launchpad/
├── .env.example
├── .gitignore
├── .dockerignore
├── Dockerfile
├── .github/workflows/ci.yml
├── docs/screenshots/          # Application screenshots for documentation
├── server/
│   ├── scripts/
│   │   ├── checkCrustdataEndpoints.js
│   │   └── syncJobs.js        # Manual internship sync runner
│   ├── src/
│   │   ├── config/            # Zod env validation & Mongoose connection
│   │   ├── controllers/       # auth, applications, companies, jobs
│   │   ├── jobs/              # node-cron jobSyncScheduler
│   │   ├── middleware/        # JWT requireAuth, Zod validate, rate limiters, errorHandler
│   │   ├── models/            # User, Application, Job, SyncLog, CompanyCache
│   │   ├── routes/            # Express routers + Zod schemas
│   │   ├── services/          # crustdataClient, crustdataService, jobSyncService
│   │   ├── utils/             # AppError, asyncHandler, HS256 jwt helper
│   │   ├── app.js
│   │   └── server.js
│   └── tests/                 # Jest + Supertest + mongodb-memory-server suites (9 suites, 57 tests)
└── client/
    ├── public/
    │   └── launchpad-logo.jpg # Brand mark & favicon
    └── src/
        ├── api/               # Axios client, interceptors, auth/applications/companies/jobs APIs
        ├── components/        # Navbar, RadarScene3D, AuthShell3D, KanbanBoard, Drawers, Modal
        ├── context/           # AuthContext
        ├── hooks/             # useAuth, useApplications, useCompanies, useJobs, useDebounce
        ├── pages/             # LandingPage, DiscoverPage, BoardPage, LoginPage, RegisterPage
        └── utils/             # formatJobDescription.js
```

---

## API Overview

| Group | Endpoints | Auth |
| --- | --- | --- |
| Health | `GET /api/health` | Public |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` (rate-limited) | Public |
| Users | `GET /api/users/me` | Bearer JWT |
| Jobs Discover | `GET /api/jobs` (with `facets` & `excerpt`), `GET /api/jobs/:id`, `POST /api/jobs/:id/save` | Bearer JWT |
| Applications | `GET /api/applications`, `POST /api/applications`, `PATCH /api/applications/reorder`, `GET/PATCH/DELETE /api/applications/:id`, `POST /api/applications/:id/contacts`, `DELETE /api/applications/:id/contacts/:contactId` | Bearer JWT (owner only) |
| Companies Proxy | `GET /api/companies/autocomplete`, `GET /api/companies/enrich`, `GET /api/companies/jobs`, `GET /api/companies/people` | Bearer JWT + per-user rate limit |

---

## Setup Steps (Local Development)

### 1. Prerequisites
- Node.js 22+
- MongoDB local container or MongoDB Atlas URI (both `mongodb+srv://` and legacy multi-host `mongodb://` URIs are supported; URL-encode special characters such as `@` as `%40` in passwords)
- A Crustdata API key (optional for running auth, Kanban CRUD, or tests)

### 2. Environment Variables
Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

Update `.env`:
- `PORT=5000` (use `5001` on Windows if port `5000` is occupied by system services)
- `MONGO_URI=mongodb://localhost:27017/internradar` (or your MongoDB Atlas URI)
- `JWT_SECRET=<random string of at least 32 characters>`
- `CRUSTDATA_API_KEY=<your key>` (server-side only; never exposed to `client/`)
- `SYNC_COUNTRY=India`
- `SYNC_CATEGORIES=Engineering,Engineering and Information Technology,Product,Design`
- `CLIENT_ORIGIN=http://localhost:5173`
- `VITE_API_URL=http://localhost:5000/api` (match `PORT`)

### 3. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 4. Verify Crustdata Plan & Sync Internships
```bash
cd server
npm run crustdata:check
npm run sync:jobs
```

### 5. Start Backend & Frontend
```bash
# Terminal 1 (Backend)
cd server
npm run dev
```
```bash
# Terminal 2 (Frontend)
cd client
npm run dev
```
Open `http://localhost:5173` in your browser. Signed-out visitors see the 3D Launchpad landing page; signing in opens **Find Internships** (`/discover`) first, and clicking the **Launchpad** logo opens the landing showcase (`/welcome`).

### 6. Run Tests & Production Build
All backend tests run in-memory using `mongodb-memory-server` with Crustdata HTTP calls mocked:
```bash
cd server && npm test
cd ../client && npm run build
```

### 7. Build & Run with Docker
```bash
docker build -t launchpad .
docker run -p 5000:5000 --env-file .env launchpad
```

---

## Design Decisions

1. **Server-Side Crustdata Gateway (`crustdataClient.js`)**: Injects `authorization: Bearer <key>` and `x-api-version: 2025-11-01` server-side with a 15s `AbortController` timeout and maps upstream `401` responses to `502` so client JWT sessions never break on API key misconfiguration.
2. **7-Day MongoDB TTL Cache + Submit-Controlled Filtering**: `CompanyCache` stores normalized payloads for 7 days (`expireAfterSeconds: 604800`), while `/discover` computes sidebar facet counts directly from MongoDB and refreshes queries strictly on filter submission (`Apply` / `Search`).
3. **404 IDOR Prevention & Strict `PATCH` Whitelist**: `findOwnedApplication` queries `{ _id, userId }` and returns `404` for unauthorized or non-existent IDs; `Application` enforces a partial unique index on `{ userId, sourceJobId }` to prevent duplicate saves from the Discover feed.
4. **Budgeted India Sync & Whole-Word Filtering**: `jobSyncService.js` respects `SYNC_MAX_REQUESTS`, `SYNC_PAGE_SIZE`, `SYNC_COUNTRY`, and `SYNC_CATEGORIES`, post-filters titles with `\b(intern|internship|interns|co-op)\b` to reject false matches like `"internal"` or `"international"`, and expands student search acronyms (`swe`, `fe`, `be`, `ml`, etc.) in `jobController.js`.
5. **Per-User Rate Limiting & Auth Session Resilience**: Auth routes use IP rate limiting and cost-12 `bcryptjs` hashing with `HS256`-pinned JWTs; `AuthContext.jsx` persists profile metadata alongside the token and clears sessions only on explicit `401`/`403` verification failures rather than transient network restarts.
6. **Optimistic Kanban Drag-and-Drop**: `useReorderApplications` snapshots the TanStack Query `['applications']` cache in `onMutate` and restores it cleanly with a rollback notice if `PATCH /api/applications/reorder` fails.
