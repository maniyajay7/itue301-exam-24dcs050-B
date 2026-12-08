# SwiftParcel - Courier Booking & Tracking System

Course: ITUE301 - Advanced Web Development Frameworks (Practical Exam, Set A)
Stack: React (Vite, React Router), Express.js, MongoDB (Mongoose), JWT, Bcrypt, node-cache, Node.js events

## Prerequisites

- Node.js v18+
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)

## Environment Setup

Copy the example environment templates and configure local values (`.env` files are gitignored):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

`backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
JWT_SECRET=your_random_jwt_secret
CLIENT_ORIGIN=http://localhost:5173
```

`frontend/.env`:
```env
VITE_API_URL=http://localhost:5000
```

## Running the Application

Backend:
```bash
cd backend
npm install
npm run seed
npm start
```
The API listens on `http://localhost:5000` (also runnable directly with `node server.js`).

Frontend:
```bash
cd frontend
npm install
npm run dev
```
Production bundle & preview:
```bash
cd frontend
npm run build
npm run preview -- --port 5173
```

## Richardson Maturity Model Level

Level 2 (Resources + HTTP Verbs + Status Codes).

SwiftParcel structures domain resources behind explicit URIs (`/api/v1/hubs`, `/api/v1/parcels`, `/api/v1/parcels/:id/cancel`, `/api/v1/parcels/:id/status`) manipulated using semantic HTTP verbs (`GET`, `POST`, `PATCH`) and accurate response codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It does not implement Level 3 because payloads do not return HATEOAS hypermedia links.

## Lazy Loading Bundle Comparison (`AgentPanel`)

Measured via `npm run build` (`vite build`) before and after converting `/agent` (`AgentPanel.jsx`) to `React.lazy` with `Suspense`:

| Build Mode | Main JS Bundle | Main Gzip | `AgentPanel` Chunk | Initial Load Change |
| --- | --- | --- | --- | --- |
| Static Import (Before) | 285.22 kB | 89.47 kB | Bundled in main | Baseline |
| `React.lazy` + `Suspense` (After) | 281.07 kB | 88.83 kB | 5.63 kB (1.88 kB gzip) | -4.15 kB deferred |

Under Slow 3G throttling in Chrome DevTools, the lazy `AgentPanel` chunk (`AgentPanel-*.js`) is not requested during customer workflows (`/`, `/book`, `/my-parcels`). It loads on demand only when an authenticated agent opens `/agent`, displaying `"Loading agent tools..."` while the chunk downloads.

## Hub Cache Timing (`GET /api/v1/hubs`)

Measured across 3 cache-invalidated MISS runs (reset via `PATCH /api/v1/hubs/:id`) and 3 subsequent HIT runs served from `node-cache` (60s TTL):

| Run | `X-Cache` Header | Source | Status | Client Time | Express Handler Time |
| --- | --- | --- | --- | --- | --- |
| 1 | MISS | MongoDB query + cache write | 200 | 6.50 ms | 2.55 ms |
| 2 | MISS | MongoDB query + cache write | 200 | 5.70 ms | 2.15 ms |
| 3 | MISS | MongoDB query + cache write | 200 | 5.40 ms | 2.27 ms |
| MISS Average | - | - | - | 5.87 ms | 2.32 ms |
| 4 | HIT | `node-cache` memory | 200 | 4.10 ms | 0.91 ms |
| 5 | HIT | `node-cache` memory | 200 | 3.10 ms | 0.58 ms |
| 6 | HIT | `node-cache` memory | 200 | 2.80 ms | 0.50 ms |
| HIT Average | - | - | - | 3.33 ms | 0.66 ms |

Interpretation: Reading serialized hub records from in-memory `node-cache` removes MongoDB network and query overhead, dropping end-to-end latency by ~43% (5.87 ms to 3.33 ms) and server route execution time by ~72% (2.32 ms to 0.66 ms).

## Stateless Scaling Across 3 Instances

JWT authentication works without sticky sessions across 3 load-balanced instances because each API server verifies Bearer tokens independently using the shared `JWT_SECRET`. However, `node-cache` and the in-process `EventEmitter` bus store state in individual process memory, so a hub update (`PATCH /api/v1/hubs/:id`) on Instance 1 will not clear cached `hubs:all` data on Instances 2 and 3 until their 60s TTL expires. Scaling cleanly requires replacing `node-cache` with a shared Redis store and publishing `parcel-booked` jobs to a shared queue.

## Security Controls & Key Implementations

Security controls:
- Bcrypt password hashing (cost 10) with `password` excluded at schema level (`select: false`) and stripped from responses.
- Forced customer role assignment in `POST /api/v1/auth/register`, ignoring any client-supplied role.
- Strict primitive type validation on inputs (`typeof x === 'string'`, `Number.isFinite`, `ObjectId.isValid`) to prevent NoSQL operator injection and reject invalid requests prior to DB calls.
- Server-side tariff calculation ignoring client-provided `charge` or `status` fields.
- Stateless JWT authentication (`1h` expiry, fail-fast secret check on startup, frontend expiry validation), role-based route protection (`authorize`), and ownership checks on parcel cancellation (`403` for non-owners).
- HTTP hardening (`helmet`, `x-powered-by` disabled, explicit CORS whitelist, `16kb` JSON payload limit) and global error mapping with zero stack traces leaked in responses.

Key implementations:
- Modular separation across models, custom middleware (`requestLogger`, `authGuard`, `authorize`, `validateParcel`, `notFoundHandler`, `errorHandler`), controllers, routes, and event listeners.
- Compound index `{ customerId: 1, createdAt: -1 }` and `.lean()` reads on list endpoints.
- Non-blocking `EventEmitter` notification listener logging `[NOTIFY] done` ~2 seconds after the HTTP `201` response completes.
- Client-side status filtering and pure presentational `ParcelCard` state isolation.
