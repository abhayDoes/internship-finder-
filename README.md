# InternRadar

A full-stack MERN job-hunt CRM for tracking internship applications across a Kanban pipeline (`Saved`, `Applied`, `OA`, `Interview`, `Offer`, `Rejected`), enriched with live company firmographics, open job listings, and people search via a server-side Crustdata API proxy.

---

## Architecture

```mermaid
flowchart LR
  Browser["React + Vite Client\n(TanStack Query, @hello-pangea/dnd, Axios)"]
  API["Express API Server\n(Helmet, CORS, Zod, JWT Auth, Rate Limiters)"]
  DB[("MongoDB\nUsers, Applications, CompanyCache (7d TTL)")]
  Crustdata["Crustdata API\n(https://api.crustdata.com, v2025-11-01)"]

  Browser -->|"HTTPS + Bearer JWT"| API
  API -->|"Mongoose CRUD & IDOR Checks"| DB
  API -->|"Cache Lookup / 7-day TTL Upsert"| DB
  API -->|"Server-side Proxy (crustdataClient.js)"| Crustdata
```

### Key Features
- **JWT Authentication**: Register, login, and `/api/users/me` with `bcryptjs` (cost 12), `HS256`-pinned JWTs, and `passwordHash` excluded (`select: false` + `toJSON` transform).
- **Scoped Applications Kanban Board**: Drag-and-drop across 6 stages (`Saved`, `Applied`, `OA`, `Interview`, `Offer`, `Rejected`) powered by `@hello-pangea/dnd` and TanStack Query optimistic updates with automatic rollback on API failure.
- **Crustdata Company Intelligence (Server-Side Proxy)**:
  - Debounced company name autocomplete (`GET /api/companies/autocomplete`)
  - Company enrichment panel (`GET /api/companies/enrich`) — industry, headcount, YoY growth, funding, and tech stack (when enabled on plan)
  - Open job listings (`GET /api/companies/jobs`) with role keyword filtering
  - People search (`GET /api/companies/people`) with title filtering (recruiters, engineers, managers) and one-click **Save as contact**
- **7-Day MongoDB TTL Cache**: `CompanyCache` automatically expires cached Crustdata lookups after 7 days (`604800s`) to conserve API credits.

---

## Tech Stack
- **Backend**: Node.js, Express, MongoDB (Mongoose), `jsonwebtoken`, `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, Morgan, Jest + Supertest + `mongodb-memory-server`
- **Frontend**: React 18 (Vite), React Router, TanStack Query, Axios, Tailwind CSS v4, `@hello-pangea/dnd`
- **DevOps**: Multi-stage `Dockerfile`, GitHub Actions CI (`.github/workflows/ci.yml`)

---

## Folder Structure

```text
internradar/
├── .env.example
├── .gitignore
├── .dockerignore
├── Dockerfile
├── .github/workflows/ci.yml
├── server/
│   ├── scripts/checkCrustdataEndpoints.js
│   ├── src/
│   │   ├── config/        # Zod env validation & Mongoose connection
│   │   ├── controllers/   # Thin HTTP handlers (auth, applications, companies)
│   │   ├── middleware/    # JWT auth, Zod validate, rate limiters, errorHandler
│   │   ├── models/        # User, Application, CompanyCache (7d TTL)
│   │   ├── routes/        # Express routers + Zod request schemas
│   │   ├── services/      # crustdataClient.js & crustdataService.js
│   │   ├── utils/         # AppError, asyncHandler, HS256 jwt helper
│   │   ├── app.js
│   │   └── server.js
│   └── tests/             # Jest + Supertest + mongodb-memory-server suites
└── client/
    └── src/
        ├── api/           # Axios instance, interceptors, endpoint modules
        ├── components/    # KanbanBoard, KanbanColumn, Card, Modal, CompanyDetailDrawer
        ├── context/       # AuthContext
        ├── hooks/         # useAuth, useApplications, useCompanies, useDebounce
        └── pages/         # LoginPage, RegisterPage, BoardPage
```

---

## API Overview

| Group | Endpoints | Auth |
| --- | --- | --- |
| Health | `GET /api/health` | Public |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` (rate-limited) | Public |
| Users | `GET /api/users/me` | Bearer JWT |
| Applications | `GET /api/applications`, `POST /api/applications`, `PATCH /api/applications/reorder`, `GET/PATCH/DELETE /api/applications/:id`, `POST /api/applications/:id/contacts`, `DELETE /api/applications/:id/contacts/:contactId` | Bearer JWT (owner only) |
| Companies Proxy | `GET /api/companies/autocomplete`, `GET /api/companies/enrich`, `GET /api/companies/jobs`, `GET /api/companies/people` | Bearer JWT + per-user rate limit |

---

## Setup Steps (Local Development)

### 1. Prerequisites
- Node.js 22+
- MongoDB running locally (e.g. `docker run -d --name internradar-mongo -p 27017:27017 mongo:7`) or a MongoDB Atlas URI
- A Crustdata API key (optional for running auth/Kanban CRUD or tests)

### 2. Environment Variables
Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

Update the values in `.env`:
- `MONGO_URI=mongodb://localhost:27017/internradar`
- `JWT_SECRET=<random string of at least 32 characters>`
- `CRUSTDATA_API_KEY=<your key>` (kept server-side only; never exposed to `client/`)
- `CLIENT_ORIGIN=http://localhost:5173`
- `VITE_API_URL=http://localhost:5000/api` (if port `5000` is busy on your OS, change both `PORT` and `VITE_API_URL`)

### 3. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 4. Inspect Your Crustdata Plan (Free Endpoint)
Before using Crustdata enrichment, verify which endpoints and fields your API key allows:
```bash
cd server
npm run crustdata:check
```

### 5. Start Backend & Frontend
In two terminals:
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
Open `http://localhost:5173` in your browser.

### 6. Run Tests
All backend tests run in-memory using `mongodb-memory-server` with Crustdata HTTP calls mocked (zero API credits spent):
```bash
cd server
npm test
```

### 7. Build & Run with Docker
```bash
docker build -t internradar .
docker run -p 5000:5000 --env-file .env internradar
```
When running in Docker alongside a local Mongo container, ensure `MONGO_URI` points to a reachable host (e.g. `host.docker.internal` or a shared Docker network).

---

## Design Decisions

1. **Server-Side Crustdata Gateway (`crustdataClient.js`) & Plan-Aware Queries**:
   All Crustdata requests go through a single module that injects `authorization: Bearer <key>` and `x-api-version: 2025-11-01`, enforces a 15s `AbortController` timeout, and maps upstream errors cleanly. Crucially, upstream `401` (bad server API key) is mapped to `502` rather than `401` so the frontend Axios interceptor never misinterprets an API key issue as an expired user JWT. Using `GET /account/endpoints`, we verified that `technographics` and `/live` endpoints are disabled on the starter plan, so the service uses `/company/enrich` (enabled field groups only), `/job/search`, and `/person/search`.

2. **7-Day MongoDB TTL Cache + Tab-Lazy Frontend Queries**:
   `CompanyCache` stores normalized payloads keyed by `(cacheType, cacheKey)` with a MongoDB TTL index (`expireAfterSeconds: 604800`). On the frontend, autocomplete is debounced (`350ms`), TanStack Query sets a 5-minute `staleTime`, and Jobs/People tabs only query when opened and explicitly searched—preventing accidental credit burn.

3. **Explicit `403` vs `404` IDOR Prevention**:
   Rather than combining `_id` and `userId` into a single `findOne` (which hides ownership violations behind `404`), `findOwnedApplication` fetches by ID first, returns `404` when absent, and returns `403` when owned by another user. `userId` is always taken from `req.user._id` on create and verified across every item in `PATCH /api/applications/reorder`.

4. **Per-User Rate Limiting & Auth Hardening**:
   On `/api/companies/*`, `requireAuth` runs *before* `express-rate-limit` so limits key on `user:<id>` rather than a shared campus/NAT IP. Login (`POST /api/auth/login`) has an IP rate limiter (10 attempts / 15 min), password length is bounded to `8..72` (matching bcrypt's 72-byte limit), unknown emails trigger a dummy cost-12 `bcrypt.compare` to reduce timing leaks, and JWTs pin `HS256` on both sign and verify.

5. **Optimistic Kanban Drag-and-Drop with Rollback**:
   `useReorderApplications` snapshots the TanStack Query `['applications']` cache in `onMutate`, applies the re-indexed column state immediately, and restores the snapshot in `onError` with a visible rollback banner if `PATCH /api/applications/reorder` fails. Dragging is disabled while a text filter is active so partial column indices are never persisted.
