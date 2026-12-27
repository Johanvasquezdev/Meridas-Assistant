# Méridas v1 production release

This is the actual product, not the portfolio preview. Preserve the original database and use a separate target. Never seed sample/demo records into production.

## Build and release
Use the repository root as build context and the appropriate Dockerfile path:
- Backend: `backend/Dockerfile`, one replica initially (in-memory per-tenant rate limit).
- Frontend: `frontend/Dockerfile`, Next.js production build.
- Backend readiness: `GET /health` (200 only while DB is reachable).
- Frontend readiness: `GET /`.
- Backend migration command from container working directory: `npm run migrate:deploy`.
- Before applying migrations to a restored database lacking Prisma history: if restoring the known older schema, apply the tested `20261226000000_legacy_schema_compatibility/migration.sql` in a transaction (additive only). Verify Prisma schema diff returns no difference, then baseline `20260929010000_init` and `20261226000000_legacy_schema_compatibility` as applied. Deploy the additive search repair migration next. Never reset the database or run destructive schema sync.

## Environment variable names
Backend:
- Required: `DATABASE_URL`, `JWT_SECRET`, `CLERK_SECRET_KEY`, `FRONTEND_URL`, `GEMINI_API_KEY` (or `GOOGLE_AI_API_KEY`).
- Optional: `CLERK_AUTHORIZED_PARTIES` (exact comma-separated origins; defaults to FRONTEND_URL), `CORS_ALLOWED_ORIGINS`, `ALLOW_WORKSPACE_PROVISIONING` (leave false for private release), `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`.
- Chat provider: `COHERE_API_KEY` / `GROQ_API_KEY` / `OPENAI_API_KEY` optional if Gemini is configured; optional chat model variables. Embedding model/dimensions MUST match migrated vectors.
- Voice: `ELEVENLABS_API_KEY` and related model/voice ID options only if approved.
- Only configure `PINECONE_API_KEY` / `PINECONE_INDEX_NAME` if its existing data was separately migrated and tenant namespaces verified. PostgreSQL is the fallback.
- No `DEFAULT_TENANT_ID`, Stripe, Brevo, or public webhook configuration.

Frontend: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` at build; `CLERK_SECRET_KEY` server runtime; optional `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`. Never expose secrets in NEXT_PUBLIC variables.

## Admission and operational gates
Use same verified Clerk instance as migrated users, with restricted enrollment. Existing account identity is resolved only by immutable Clerk subject. If legacy subjects cannot be matched, explicitly verify and map them individually before granting access. Do not infer identity or tenant membership from email. Rotate prior ingress keys with weak or uncertain provenance after coordinating dependent integrations. Direct browser widget embedding is disabled until a dedicated scoped credential is implemented; REST server-side integration remains available. Legacy payment, marketing notifications, trial cron and unsigned Clerk webhook are not activated. Do not send actual work content to an AI provider without confirming sensitive data handling and provider authorization.

## Validation
- `npm run prisma:generate --workspace backend`
- `npm run build --workspace backend`
- `npm run test --workspace backend -- --runInBand`
- `npm run build --workspace frontend` with actual public production build configuration.
- For the disposable test database ONLY, `node backend/scripts/production-smoke.cjs` validates readiness, unauthorized rejection, two-tenant document isolation, exact CORS, and disabled outbound routes. Requires dedicated loopback PostgreSQL user meridas_test on port 55489 and applied migrations. 
- Before enabling public traffic: live restricted Clerk login, migrated tenant-specific data access, synthetic document ingestion and grounded response test, verify real provider budgets/models, ensure monitoring and backups. No real users or sensitive work records in test fixtures.
