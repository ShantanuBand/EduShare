# 13. Performance and Load Testing Report

## 1. Frontend & Page Load Metrics
- **Production Bundle (`pnpm run build`)**:
  - Backend: `dist/index.cjs` `1.6mb` (built in `827ms`)
  - Frontend: `dist/public/index.html` `0.81 kB`, CSS `107.17 kB` (`18.96 kB` gzip), JS `1,349.92 kB` (`380.92 kB` gzip) (built in `2.00s`)
- **Playwright Measured Page Loads (`tests/e2e-playwright.mjs`)**:
  - Auth redirect (`/login`) load: `721ms`
  - Authenticated Home (`/`) load: `223ms`

## 2. API Endpoint Timings (`tests/api-integration.test.js`)
- `GET /api/healthz`: `43.71ms`
- `GET /api/resources?search=...`: `824.53ms`
- `GET /api/files/:id`: `829.89ms`
- `GET /api/academics/hierarchy`: `1630.19ms`
- `GET /api/dashboard`: `3104.41ms`
- `POST /api/upload` (valid PDF): `3677.15ms`

## 3. Controlled Concurrency Load Benchmark (`tests/master-security-api-db.test.js`)
Tested alternating `GET /api/resources?limit=12` and `GET /api/healthz` against local backend (`:5056`) connected to remote Neon PostgreSQL (`us-east-2`):

| Concurrency | Total Requests | HTTP 200 | 5xx Errors | Total Wall Time | Median (p50) | p95 | p99 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 concurrent | 10 | 10 | 0 | `2504.02ms` | `1111.27ms` | `2503.76ms` | `2503.76ms` |
| 50 concurrent | 50 | 50 | 0 | `5542.84ms` | `1655.71ms` | `5258.05ms` | `5528.68ms` |
| 100 concurrent | 100 | 100 | 0 | `11114.36ms` | `3044.44ms` | `10295.24ms` | `11092.81ms` |

*(500-user load was intentionally capped at 100 concurrent requests to respect local Windows host and Neon pooler limits without causing external DB throttling.)*

## 4. Bottleneck Analysis
- Elevated p50/p95 latency (~1.1s–3.0s at 10–100 concurrency) is primarily due to cross-continent network round-trips to Neon cloud Postgres (`us-east-2`) and non-cached `GET /api/resources` query joins. Co-locating backend and DB in the same region and adding short-TTL response caching for public `/resources` & `/academics/hierarchy` is recommended for higher scale.
