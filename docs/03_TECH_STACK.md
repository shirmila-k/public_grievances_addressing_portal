# CivicSignal — Technology Stack and Engineering Standards

## 1. Stack selection principles

Select technologies that the team can build, debug, and deploy within the hackathon. Prefer a small, consistent TypeScript stack for the MVP. Add Python/AI or real-time infrastructure only when a concrete feature requires it.

## 2. Recommended MVP stack

| Layer | Choice | Reason |
|---|---|---|
| Frontend | React + TypeScript + Vite | Fast development, reusable UI, type safety |
| Styling | Tailwind CSS | Consistent responsive styling |
| UI components | shadcn/ui + Radix UI | Accessible, customizable primitives |
| Routing | React Router | Page and protected-route navigation |
| Forms | React Hook Form | Form state and errors |
| Validation | Zod | Shared runtime schemas and inferred TypeScript types |
| Server state | TanStack Query | Fetching, caching, retries, invalidation |
| HTTP client | Fetch API or Axios | API communication; choose one consistently |
| Backend | Node.js + TypeScript + Express | Familiar REST API stack |
| API validation | Zod | Validate params, query, body, and environment |
| Database | PostgreSQL | Relational case, user, department, and audit data |
| ORM | Prisma | Type-safe queries and migrations |
| Authentication | Supabase Auth or managed OIDC | Avoid building password/reset infrastructure under time pressure |
| File storage | Private Supabase Storage bucket or equivalent | Evidence stored outside the relational database |
| Maps | Leaflet + OpenStreetMap tiles, if needed | Approximate issue location |
| Testing | Vitest, Supertest, Playwright | Unit, API integration, and end-to-end tests |
| API documentation | OpenAPI/Swagger | Shared API contract |
| Version control | Git + GitHub | Branching and collaboration |
| Frontend hosting | Vercel or equivalent | Simple static frontend deployment |
| Backend hosting | Render/Railway or equivalent | Hosted API service |
| Monitoring | Provider logs + error reporting | Diagnose failures |

**Important:** Supabase Auth is optional. If used, decide whether it is the only identity provider. Do not implement a second, conflicting JWT/session system.

## 3. Optional technologies — only when justified

| Need | Option | Add when |
|---|---|---|
| AI categorization | Gemini API or another approved LLM API | Human-reviewed suggestions add measurable value |
| Python service | FastAPI | A Python-only model or processing library is required |
| Geospatial queries | PostGIS | Nearby reports and spatial clustering are core features |
| Background jobs | BullMQ + Redis or managed queue | Notifications, scanning, or AI tasks take too long for a request |
| Malware scanning | ClamAV or managed scanning service | Evidence uploads are enabled beyond a demo |
| Email | Resend or another provider | Email notifications are part of the tested workflow |
| Real-time updates | Server-Sent Events or Socket.IO | Live updates are genuinely needed |
| Search | PostgreSQL full-text search | Basic case search becomes insufficient |

Avoid microservices, Kubernetes, Redis, and complex event streaming for the initial MVP unless there is a proven need.

## 4. Repository structure

Recommended monorepo:

```text
civicsignal/
├── docs/
│   ├── 01_PROJECT_OVERVIEW.md
│   ├── 02_REQUIREMENTS.md
│   ├── 03_TECH_STACK.md
│   ├── 04_SYSTEM_ARCHITECTURE.md
│   ├── 05_DATABASE_AND_API_DESIGN.md
│   └── 06_DEVELOPMENT_ROADMAP.md
├── apps/
│   ├── web/                 # React application
│   └── api/                 # Express API
├── packages/
│   └── contracts/           # Shared Zod schemas and API types
├── infra/
│   └── database/            # Optional SQL/seed resources
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

For a small hackathon repo, `frontend/` and `backend/` are also acceptable. Keep shared schemas in a package only if both apps can import it cleanly.

## 5. Engineering conventions

### TypeScript
- Enable `strict: true`.
- Avoid `any`; use `unknown` for untrusted input.
- Infer types from Zod schemas where practical.
- Keep domain types separate from database-generated types.

### API
- Prefix endpoints with `/api/v1`.
- Use consistent HTTP status codes.
- Validate request body, params, and query on the server.
- Return a consistent error shape.
- Never expose stack traces or internal database errors to clients.

### Validation
- Use Zod at every untrusted boundary: HTTP input, environment variables, external API responses, and shared forms.
- Frontend validation improves user experience; backend validation is mandatory for security.
- Do not rely on TypeScript types alone: types are erased at runtime.

### Database
- Use migrations; do not rely on manually changing production tables.
- Use foreign keys and appropriate indexes.
- Use transactions for multi-step case changes.
- Store timestamps in UTC; display in the user's locale.
- Store uploaded file metadata in PostgreSQL, not the file bytes.

### Security
- Enforce authorization on the backend for every case operation.
- Prefer managed authentication.
- Use secure, HTTP-only cookies where cookie-based sessions are used; configure SameSite and Secure appropriately.
- If bearer tokens are used, avoid long-lived tokens in browser localStorage where possible.
- Apply CORS allowlists, Helmet, rate limiting, request size limits, and secure headers.
- Use parameterized ORM queries; never concatenate untrusted SQL.
- Keep evidence private; use short-lived signed URLs after authorization.
- Redact personal information from logs.

## 6. Suggested packages

### Frontend
- `react`, `react-dom`, `typescript`, `vite`
- `react-router-dom`
- `tailwindcss`
- `react-hook-form`, `zod`, `@hookform/resolvers`
- `@tanstack/react-query`
- `lucide-react`
- `leaflet`, `react-leaflet` only if map display is required

### Backend
- `express`
- `zod`
- `@prisma/client`, `prisma`
- `helmet`
- `cors`
- `express-rate-limit`
- `pino` or `winston`
- `cookie-parser` only if cookie-based auth requires it
- `multer` only if uploads are proxied through the API; direct-to-private-storage uploads may be preferable
- `supertest`, `vitest`

Pin compatible versions and commit the lockfile. Check current package documentation before installation.

## 7. Environment configuration

Example keys (values must be supplied locally or by the deployment provider):

```env
NODE_ENV=development
PORT=4000
WEB_ORIGIN=http://localhost:5173
DATABASE_URL=
DIRECT_URL=
AUTH_PROVIDER_URL=
AUTH_PROVIDER_PUBLIC_KEY=
AUTH_PROVIDER_SERVER_KEY=
STORAGE_BUCKET=evidence-private
AI_PROVIDER_API_KEY=
```

Do not expose server keys or database credentials through variables prefixed with `VITE_`. Only public, intentionally browser-safe values may be exposed to the frontend. Never commit real `.env` files.

## 8. Quality gates

Before merging a feature:
- TypeScript type-check passes.
- Lint and formatting pass.
- Unit/API tests pass.
- Authorization tests cover allowed and denied roles.
- No secrets are committed.
- No sensitive details appear in logs.
- UI has loading, empty, success, and error states.
- API contract and docs are updated.
