# SafeMeet API

## Arranque local

1. Copia `.env.example` como `.env` y ajusta los valores (`JWT_SECRET`, `DATABASE_URL`).
2. Inicia PostGIS/pgRouting y la API: `docker compose up --build -d`.
3. Ejecuta las migraciones y el seed inicial de Miraflores:
   - `npm run db:migrate`
   - `npm run db:seed`
4. Comprueba la API en `http://localhost:3001/health` y la documentación OpenAPI en `http://localhost:3001/docs`.

## Endpoints (Release 1)

### Salud y Geocodificación
- `GET /health`
- `GET /docs` (Swagger / OpenAPI 3.0)
- `GET /api/geocoding/search?q=Parque+Kennedy`

### Sprint 1 — Autenticación y Perfil
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/verify`
- `POST /api/v1/auth/resend-code`
- `POST /api/v1/auth/login`
- `GET /api/v1/profile` / `PATCH /api/v1/profile`

### Sprint 2 — Enrutamiento Peatonal Seguro (pgRouting)
- `POST /api/routes` y `POST /api/v1/routes/calculate`
- `POST /api/v1/routes/check-hazards`

### Sprint 3 — Crowdsourcing y Validación Comunitaria
- `GET /api/v1/reports`
- `POST /api/v1/reports`
- `POST /api/v1/reports/:id/validate`

### Sprint 4 — Contactos de Emergencia, Seguimiento y SOS
- `GET /api/v1/emergency/contacts`
- `POST /api/v1/emergency/contacts`
- `DELETE /api/v1/emergency/contacts/:id`
- `POST /api/v1/emergency/share-session`
- `PATCH /api/v1/emergency/share-session/:token`
- `GET /api/v1/emergency/share-session/:token`
- `POST /api/v1/emergency/panic`

## Pruebas
- Unitarias: `npm test`
- Verificación DoD (20 concurrentes < 5 s contra servidor activo): `node scripts/verify-dod.mjs`

## Importación completa de Lima (OSM)
Usa `scripts/import-lima-osm.sh` para descargar `peru-latest.osm.pbf` desde Geofabrik, filtrar vías peatonales con `osmium` e importarlas con `osm2pgrouting`.
