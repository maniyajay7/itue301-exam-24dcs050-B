# SwiftParcel - Courier Booking and Tracking System

Course: ITUE301 - Advanced Web Development Frameworks (Practical Exam Set A)
Stack: React (Vite, React Router), Express.js, MongoDB (Mongoose), JWT, Bcrypt, node-cache, Node.js events

## Setup and Run

Requirements: Node.js v18+ and local MongoDB (`127.0.0.1:27017`) or an Atlas URI.

Create `.env` files from the provided examples before running (`.env` stays untracked):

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

Run backend:
```bash
cd backend
npm install
npm run seed
npm start
```
The Express server runs at `http://localhost:5000` (or via `node server.js`).

Run frontend:
```bash
cd frontend
npm install
npm run dev
```

Production build check:
```bash
cd frontend
npm run build
npm run preview -- --port 5173
```

## Richardson Maturity Model Level

The SwiftParcel API sits at Level 2 (Resources, HTTP Verbs, and Status Codes). Every feature maps to clear resource URLs (`/api/v1/hubs`, `/api/v1/parcels`, `/api/v1/parcels/:id/cancel`, `/api/v1/parcels/:id/status`), uses appropriate HTTP methods (`GET`, `POST`, `PATCH`), and returns distinct status codes such as `201`, `400`, `401`, `403`, `404`, and `409`. It does not reach Level 3 because JSON responses omit HATEOAS hypermedia `_links`.

## Lazy Loading Bundle Size (`AgentPanel`)

Measured with `npm run build` (`vite build`) before and after code-splitting `/agent` (`AgentPanel.jsx`) using `React.lazy` and `Suspense`:

| Build Mode | Main JS Bundle | Main Gzip | `AgentPanel` Chunk | Initial Load Change |
| --- | --- | --- | --- | --- |
| Static Import (Before) | 285.22 kB | 89.47 kB | Bundled in main | Baseline |
| `React.lazy` + `Suspense` (After) | 281.07 kB | 88.83 kB | 5.63 kB (1.88 kB gzip) | -4.15 kB deferred |

With Chrome DevTools set to Slow 3G, regular customer flows (`/`, `/book`, `/my-parcels`) never download the `AgentPanel` chunk. It only fetches when an agent opens `/agent`, showing `"Loading agent tools..."` while loading.

## Hub Cache Benchmark (`GET /api/v1/hubs`)

Measured across 3 cache-invalidated MISS requests (evicted via `PATCH /api/v1/hubs/:id`) and 3 HIT requests served from `node-cache` (60s TTL):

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

Caching hub lists in memory avoids hitting MongoDB on repeat requests. Client round-trip latency dropped from `5.87 ms` to `3.33 ms` on average, and server route execution fell from `2.32 ms` to `0.66 ms`.

## Scaling Across 3 Instances Behind a Load Balancer

Auth keeps working behind a round-robin load balancer across 3 Express instances because JWT tokens carry stateless claims verified locally on every instance with `JWT_SECRET` (no sticky sessions needed). Caching and background events break across instances because both `node-cache` and Node's `EventEmitter` live inside a single process heap: clearing `hubs:all` on Server 1 leaves stale data inside Servers 2 and 3 until the 60s TTL expires. Running 3 instances cleanly requires moving the hub cache to Redis and dispatching booking SMS jobs through a shared queue.

## Security Controls and Implementation Notes

Security measures:
- Passwords are hashed with bcrypt (10 rounds), marked `select: false` in Mongoose, and stripped from response objects.
- Public signup ignores any client-provided `role` and sets `'customer'`, while agent routes require `authorize('agent')`.
- Controllers and `validateParcel` enforce primitive types (`string`, finite `number`, valid `ObjectId`) before DB queries, blocking NoSQL operator payloads like `{$ne: ''}` with `400`.
- Parcel fees compute server-side only, ignoring client `charge` or `status` fields.
- JWTs expire in 1 hour, require `JWT_SECRET` in `.env` at boot, and pair with owner checks (`403` when non-owners attempt parcel cancellation).
- Express sets `helmet` headers, disables `x-powered-by`, restricts CORS origins, caps JSON bodies at `16kb`, and strips stack traces in `errorHandler`.

Implementation highlights:
- Strict middleware ordering (`requestLogger -> cors -> express.json -> routers -> notFoundHandler -> errorHandler`), split one middleware per file.
- Compound index `{ customerId: 1, createdAt: -1 }` on parcels and `.lean()` queries on read paths.
- Immediate `hubs:all` cache eviction when an agent updates hub availability.
- Asynchronous `'parcel-booked'` event listener running simulated 2-second SMS dispatch inside `try/catch` without blocking the `201` response.
- Presentational `ParcelCard`, render-computed fare preview, client-side filtering without re-fetches, and lazy route splitting on `/agent`.
