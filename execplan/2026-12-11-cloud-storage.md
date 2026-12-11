# Keep CityPizza360 uploads in cloud storage

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept current as work proceeds.

## Purpose / Big Picture

After this change, product and promotion images and private Yape receipts will remain available after the free backend restarts. The local development workflow will continue to use disk storage when cloud storage credentials are absent. In a hosted deployment, the backend will use Supabase Storage with a public bucket for catalog images and a private bucket for receipts. A user can verify the behavior by uploading a product image, viewing it from the public catalog, uploading a Yape receipt, and reading it from the cashier/admin screen after restarting the API.

## Progress

- [x] (2026-12-11) Inspected current file upload paths, role guards, catalog import package, and local static serving.
- [x] (2026-12-11) Added a shared Supabase Storage adapter with local development fallback and a production configuration guard.
- [x] (2026-12-11) Routed product, promotion, and receipt uploads through the adapter while preserving the private receipt endpoint's Admin/Cajero authorization.
- [x] (2026-12-11) Updated catalog import/export to move the committed catalog photos to/from Supabase Storage.
- [x] (2026-12-11) Documented bucket names, secret variables, and the one-time cloud catalog import.
- [x] (2026-12-11) Backend build passed and 126 unit tests passed. End-to-end tests could not run because local PostgreSQL is not available at `localhost:5432`.
- [ ] Create the two Supabase buckets, complete Render variables, deploy API, and import the catalog.

## Surprises & Discoveries

- Product and promotion images are stored under `City-pizza-backend/uploads/productos`; Yape receipts are stored under `uploads-private/comprobantes`. Render Free has an ephemeral filesystem, so both paths lose uploaded content on restarts.
- The frontend helper `City-pizza-frontend/src/lib/imagenes.ts` already accepts absolute HTTP URLs, so public Supabase image URLs need no frontend changes.
- The catalog import package stores its images under `City-pizza-backend/prisma/catalogo/fotos` and currently copies them to local disk while assigning `/uploads/productos/...` URLs. The importer must support the same public bucket or the cloud database will point at missing files.
- The private receipt controller already requires Admin/Cajero authentication. The storage bucket must remain private and the service must continue proxying bytes through that guarded controller.
- Observation: Supabase has introduced `sb_secret_` API keys alongside legacy `service_role` keys. The API adapter now supports both and sends current secret keys using the `apikey` header only.
  Evidence: the storage unit test verifies `sb_secret_` requests omit the legacy bearer header.
- Observation: The end-to-end suite cannot initialize without a local PostgreSQL server.
  Evidence: `PrismaClientInitializationError: Can't reach the database server at localhost:5432`.

## Decision Log

- Decision: Use Supabase Storage REST endpoints with Node's built-in `fetch`, avoiding a new runtime dependency.
  Rationale: The application already uses Node 22, and authenticated object upload, download, and deletion can be performed with the service key without exposing that key to the frontend.
  Date/Author: 2026-12-11 / Codex.
- Decision: Use `citypizza-public` for public catalog/promotion media and `citypizza-private` for Yape receipts.
  Rationale: Public product images must load in the customer storefront, while payment receipts must never have a public URL.
  Date/Author: 2026-12-11 / Codex.
- Decision: Keep local disk behavior when cloud storage variables are absent outside production.
  Rationale: Existing local development and tests should remain usable without a Supabase project.
  Date/Author: 2026-12-11 / Codex.
- Decision: Prefer `SUPABASE_SECRET_KEY`, while retaining `SUPABASE_SERVICE_ROLE_KEY` as a compatible legacy variable.
  Rationale: Supabase is moving to the shorter `sb_secret_` keys; supporting both avoids locking the deploy process to the legacy key format.
  Date/Author: 2026-12-11 / Codex.

## Outcomes & Retrospective

The backend now stores hosted product images and promotions in a public Supabase bucket, and stores Yape receipts in a private bucket read only through the guarded API. Local development remains disk-backed. The backend compiles and the unit suite passes (126 tests). Full e2e validation is pending a reachable test PostgreSQL database. The live deployment still needs the user-created buckets, Render secrets, and one-time catalog import.

## Context and Orientation

The backend is NestJS 10 with Prisma 6 in `City-pizza-backend`. `src/main.ts` serves local product files publicly. `src/api/catalogo/controllers/catalogo.controller.ts` currently writes product uploads to disk; `src/api/promociones/services/promociones.service.ts` writes promotion uploads to disk; `src/api/pedidos/services/pedidos.service.ts` writes private Yape receipts and serves them through a guarded controller. `prisma/catalogo.cjs` imports/export the committed menu and photos. `City-pizza-frontend/src/lib/imagenes.ts` resolves either absolute image URLs or backend-relative `/uploads/...` URLs.

Supabase Storage is object storage: files are named objects in buckets. The public bucket allows unauthenticated reads of catalog images. The private bucket allows only the backend service key to access receipts. The service key is a secret and belongs only in Render environment variables or a private local environment file, never in browser code or Git.

## Plan of Work

Add `src/config/storage/storage.service.ts` and `storage.module.ts`. The service uploads, downloads, and deletes objects using Supabase Storage's HTTP API when `SUPABASE_URL` and either `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` are present. It returns public URLs for catalog media and opaque `sb:` references for receipts. Without those variables in local/test mode, it keeps using the current local folders. A partial configuration or production without cloud credentials fails clearly instead of silently storing data on an ephemeral disk.

Update the catalog upload interceptor to use in-memory uploads and pass bytes to the storage service. Update promotion upload and the catalog service similarly. Update order creation and receipt replacement/reading so private receipts use the private bucket while preserving transaction rollback cleanup and the existing cashier/admin authorization. Preserve support for legacy local receipt references for current development data.

Update `prisma/catalogo.cjs` to upload manifest photos to `citypizza-public` when cloud storage is configured and to preserve its existing local mode otherwise. This lets the team populate the newly migrated cloud database with the repository's catalog and images without rerunning imports on every server restart.

Update the README with the two bucket names, public/private setting, storage variables, one-time catalog import step, and Render command values. Do not place actual credentials in the repository.

## Concrete Steps

All commands run from `City-pizza-backend` unless stated otherwise.

    npm run build
    npm test -- --runInBand
    npm run test:e2e -- --runInBand

When deployment credentials are configured locally in a private environment, run `npm run catalogo:importar` once after Prisma migrations and before testing the public menu. Expected result: the import summary reports the number of manifest products, promotions, and images; the database image URLs use Supabase's public object URL.

## Validation and Acceptance

The backend build must pass. Focused tests must show local fallback upload/read/delete works and private receipt references remain inaccessible through any public URL. Existing backend unit and end-to-end suites must pass. With Supabase credentials and buckets, importing the catalog must make each committed photo load from the public bucket; a new Yape receipt must be readable only through the existing authorized controller.

## Idempotence and Recovery

Cloud object uploads use upsert semantics and stable object paths for manifest photos, so repeated imports replace the same object instead of creating duplicates. Admin uploads use unique names. Receipt writes use unique IDs. If a database update fails after an object upload, remove the newly uploaded object. If a receipt replacement fails, keep the old database reference and delete only the new object. If cloud configuration is incomplete, stop with an actionable error. Local mode remains the recovery path for development and tests.

## Artifacts and Notes

The required Render secrets will be `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or the legacy `SUPABASE_SERVICE_ROLE_KEY`), plus optional bucket overrides. The secret key must not have a `VITE_` prefix and must never be added to the frontend.

## Interfaces and Dependencies

The storage service will expose methods equivalent to `subirImagenPublica(path, bytes, contentType): Promise<string>`, `eliminarImagenPublica(reference): Promise<void>`, `guardarComprobante(path, bytes, contentType): Promise<string>`, `leerComprobante(reference): Promise<Buffer>`, and `eliminarComprobante(reference): Promise<void>`. It uses built-in `fetch` and `ConfigService`, with no new package dependency.
