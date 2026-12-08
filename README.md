# SwiftParcel — Courier Booking & Tracking System

**Course:** ITUE301: Advanced Web Development Frameworks (Practical Exam — Set A)  
**Stack:** React (Vite + React Router) · Express.js · MongoDB (Mongoose) · JWT · Bcrypt · Node-Cache · Node.js Events  

---

## 1. Architecture Overview

SwiftParcel is a full-stack courier booking, tracking, and hub-operations platform:

- **Backend (`/backend`):** Modular REST API built with Express 5, Mongoose schemas with strict validation and compound indexing (`{ customerId: 1, createdAt: -1 }`), stateless JWT authentication (`authGuard`), role-based authorization (`authorize`), pre-DB request payload validation (`validateParcel`), global error mapping (`400`/`401`/`403`/`404`/`409` with zero stack trace exposure), in-memory caching (`node-cache`, 60s TTL + invalidation), and non-blocking event-driven SMS notification (`EventEmitter`).
- **Frontend (`/frontend`):** Responsive React + Vite SPA using `AuthContext` for session state, `NavBar` SPA routing (`<Link>`), `ProtectedRoute` guards, reusable presentational `ParcelCard` components, live render-derived fare estimation, client-side parcel status filtering, and route-level code splitting (`React.lazy` + `Suspense`) for `/agent`.

---

## 2. MongoDB & Environment Setup

### Prerequisites
- Node.js `v18+` (tested on `v24.15.0`)
- Local MongoDB (`mongod` running on `127.0.0.1:27017`) or MongoDB Atlas connection URI

### Configure Environment Variables
Never commit `.env` files. Copy the provided `.env.example` templates:

```bash
# Backend environment
cp backend/.env.example backend/.env

# Frontend environment
cp frontend/.env.example frontend/.env
```

Update `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
JWT_SECRET=<your_strong_random_secret>
CLIENT_ORIGIN=http://localhost:5173
```

Update `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000
```

---

## 3. Running the Application

### Backend (`/backend`)
```bash
cd backend
npm install
npm run seed    # Seeds 4 hubs (including 1 non-operational), sample customer/agent, and sample parcels
npm start       # Or: node server.js
```

### Frontend (`/frontend`)
```bash
cd frontend
npm install
npm run dev     # Starts Vite dev server at http://localhost:5173
```

To test the production bundle with code splitting:
```bash
cd frontend
npm run build
npm run preview -- --port 5173
```

---

## 4. Richardson Maturity Model Assessment

- **Maturity Level:** **Level 2 — Resources + HTTP Verbs + Status Codes**
- **Justification:** SwiftParcel exposes distinct domain resource URIs (`/api/v1/hubs`, `/api/v1/parcels`, `/api/v1/parcels/:id/cancel`, `/api/v1/parcels/:id/status`) manipulated using semantic HTTP verbs (`GET`, `POST`, `PATCH`) with accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It sits at Level 2 rather than Level 3 because JSON responses do not embed HATEOAS hypermedia `_links` for dynamic state transitions.

---

## 5. Lazy Loading Bundle Size Comparison (`AgentPanel`)

Measured via `vite build` before and after splitting `/agent` (`AgentPanel.jsx`) using `React.lazy` and `Suspense` (`fallback="Loading agent tools..."`):

| Build Configuration | Main JS Bundle (`dist/assets/index-*.js`) | Main Gzip Size | Split `AgentPanel` Chunk | Initial Load Reduction |
| --- | --- | --- | --- | --- |
| Before `React.lazy` (Static Import) | `285.22 kB` | `89.47 kB` | Included in main bundle | Baseline (`0 kB`) |
| After `React.lazy` + `Suspense` | `281.00 kB` | `88.82 kB` | `5.63 kB` (`1.89 kB` gzip) | `-4.22 kB` deferred until `/agent` |

Under Chrome DevTools **Slow 3G** throttling, initial customer navigation (`/`, `/book`, `/my-parcels`) never requests `AgentPanel-BcyC45kL.js`; only an authenticated `agent` visiting `/agent` renders the `"Loading agent tools..."` fallback while downloading the `5.63 kB` chunk on demand.

---

## 6. Hub Caching Performance (`GET /api/v1/hubs`)

Measured across 3 uncached requests (`X-Cache: MISS`, each preceded by cache invalidation via `PATCH /api/v1/hubs/:id`) followed by 3 consecutive cached requests (`X-Cache: HIT`, 60-second `node-cache` TTL):

| Run | `X-Cache` Header | Data Source | HTTP Status | Client Elapsed Time (ms) | Express Handler Time (ms) |
| --- | --- | --- | --- | --- | --- |
| 1 | `MISS` | MongoDB Query + Cache Fill | `200` | `6.50 ms` | `2.55 ms` |
| 2 | `MISS` | MongoDB Query + Cache Fill | `200` | `5.70 ms` | `2.15 ms` |
| 3 | `MISS` | MongoDB Query + Cache Fill | `200` | `5.40 ms` | `2.27 ms` |
| **MISS Average** | — | — | — | **`5.87 ms`** | **`2.32 ms`** |
| 4 | `HIT` | In-Memory `node-cache` | `200` | `4.10 ms` | `0.91 ms` |
| 5 | `HIT` | In-Memory `node-cache` | `200` | `3.10 ms` | `0.58 ms` |
| 6 | `HIT` | In-Memory `node-cache` | `200` | `2.80 ms` | `0.50 ms` |
| **HIT Average** | — | — | — | **`3.33 ms`** | **`0.66 ms`** |

**Interpretation:** Serving hub lookups from `node-cache` removes MongoDB network/deserialization overhead, cutting end-to-end latency by ~43% (`5.87 ms` -> `3.33 ms`) and server route execution time by ~72% (`2.32 ms` -> `0.66 ms`).

---

## 7. Horizontal Scaling Analysis (3 Instances Behind a Load Balancer)

Running 3 Express instances behind a load balancer works seamlessly for authentication because signed `Bearer` JWTs are stateless and verified identically on every node without sticky sessions. However, both `node-cache` and the `EventEmitter` bus reside inside each Node process's local memory, meaning `PATCH /api/v1/hubs/:id` on Instance A will not invalidate cached `hubs:all` entries on Instances B and C (leaving stale data until the 60s TTL expires), and background notifications remain tied to individual process lifetimes. To scale safely across multiple nodes, replace `node-cache` with a shared Redis cache + pub/sub invalidation and offload `'parcel-booked'` events to a durable external message queue.
