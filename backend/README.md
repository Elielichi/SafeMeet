# SafeMeet API

## Arranque local

1. Copia `.env.example` como `.env` y ajusta los valores.
2. Inicia PostGIS/pgRouting y la API: `docker compose up --build -d`.
3. Importa la red vial peatonal de Lima en `ways` con `osm2pgrouting`. La tabla debe conservar `id`, `source`, `target`, `cost`, `reverse_cost`, `length_m` y `geom`.
4. Comprueba la API en `http://localhost:3001/health`.

## Endpoints

- `GET /health`
- `GET /api/geocoding/search?q=Parque+Kennedy`
- `POST /api/routes` con `{ origin, destination, filters }`, donde cada punto tiene `{ lat, lng }`.

La API no simula la ruta: ejecuta `pgr_dijkstra` sobre `ways`, incorpora penalizaciones de `citizen_reports` y devuelve una `Feature` GeoJSON con geometría, metros y segundos.

## Conectar la aplicación móvil

La app móvil usa `POST /api/routes` al calcular una ruta. Por defecto apunta a `http://10.0.2.2:3001` en el emulador Android y a `http://localhost:3001` en iOS Simulator y web.

Para un teléfono físico, crea `safemeet-mobile/.env` con la IP local del equipo que ejecuta Docker:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.25:3001
```

Reemplaza la IP por la de tu equipo y reinicia Expo después de cambiarla. El teléfono y el equipo deben estar en la misma red. La ruta real requiere que `ways` tenga la red vial importada; sin ella, la API responde que no encontró una ruta conectada.

## Importación de OSM

Descarga `peru-latest.osm.pbf` desde Geofabrik y filtra la red peatonal antes de importarla. En producción, la importación debe ejecutarse como un job separado y la topología se debe validar con `pgr_analyzeGraph`.
