# SafeMeet — Especificación de Arquitectura de Software y Plan de Release (Mobile iOS & Android)

> **Producto:** SafeMeet — Plataforma Móvil de Navegación Peatonal Segura y Organización Social  
> **Ámbito:** Multiplataforma (iOS & Android)  
> **Versión:** Release 1 — Producto Mínimo Viable (MVP) (8 Semanas)  
> **Filosofía Técnica:** 100% Código Abierto (Zero Vendor Lock-in / Sin costos de licencias comerciales)  
> **Stack Base:** MapLibre Mobile · OpenFreeMap · OpenStreetMap (Geofabrik Perú) · PostgreSQL/PostGIS · pgRouting  

---

## 📋 Tabla de Contenidos

1. [Visión General del Producto](#1-visión-general-del-producto)
2. [Evaluación y Recomendación de Arquitectura Móvil (iOS & Android)](#2-evaluación-y-recomendación-de-arquitectura-móvil-ios--android)
3. [Arquitectura del Sistema Global](#3-arquitectura-del-sistema-global)
4. [Arquitectura de Software del Cliente Móvil](#4-arquitectura-de-software-del-cliente-móvil)
5. [Alineación con el Plan de Release 1 (MVP — 8 Semanas)](#5-alineación-con-el-plan-de-release-1-mvp--8-semanas)
6. [Motor Geoespacial y Algoritmo de Enrutamiento Dinámico](#6-motor-geoespacial-y-algoritmo-de-enrutamiento-dinámico)
7. [Integración con Sensores y Capacidades Nativas](#7-integración-con-sensores-y-capacidades-nativas)
8. [Sistema de Diseño, Ergonomía Móvil y Tokens](#8-sistema-de-diseño-ergonomía-móvil-y-tokens)
9. [Contratos de API y Estructuras de Datos](#9-contratos-de-api-y-estructuras-de-datos)
10. [Estrategia de Transición y Próximos Pasos (Sin tocar código aún)](#10-estrategia-de-transición-y-próximos-pasos-sin-tocar-código-aún)

---

## 1. Visión General del Producto

### 1.1 Propósito
**SafeMeet** es una solución móvil diseñada para peatones urbanos en Lima que transforma la experiencia de desplazamiento diario. A diferencia de las aplicaciones de navegación vehicular convencionales (Waze, Google Maps) centradas en el tráfico automotriz y el tiempo mínimo, SafeMeet prioriza la **seguridad física, la iluminación y las condiciones del entorno peatonal**, combinando cartografía abierta, enrutamiento dinámico ponderado por riesgo y la inteligencia colectiva ciudadana (*crowdsourcing*).

### 1.2 Alcance del Release 1 (MVP)
Desarrollar la infraestructura base de enrutamiento dinámico seguro, captura de reportes ciudadanos rápidos y procesamiento para visualización geoespacial en tiempo real utilizando tecnologías Open Source.

```
                  ┌──────────────────────────────────────────────┐
                  │              SAFEMEET MOBILE APP             │
                  │              (iOS & Android)                 │
                  └──────┬────────────────────────────────┬──────┘
                         │                                │
          ┌──────────────▼─────────────┐   ┌──────────────▼─────────────┐
          │   ENRUTAMIENTO DINÁMICO    │   │     REPORTE CIUDADANO      │
          │         PEATONAL           │   │       (CROWDSOURCING)      │
          │  - Ruta segura (Celadon)   │   │  - FAB táctil (<= 3 toques)│
          │  - Desvío de peligro (>95%)│   │  - Etiquetas de riesgo     │
          │  - Alertas de redirección  │   │  - Validación comunitaria  │
          └────────────────────────────┘   └────────────────────────────┘
```

---

## 2. Evaluación y Recomendación de Arquitectura Móvil (iOS & Android)

Para que SafeMeet opere como una aplicación móvil fluida tanto en **iOS** como en **Android**, se evaluaron las principales alternativas de arquitectura multiplataforma teniendo en cuenta las restricciones del proyecto (presupuesto $0 / free tier, equipo de 7 personas, 8 semanas de sprint, necesidad de mapa vectorial y GPS en movimiento):

### 2.1 Matriz Comparativa de Enfoques Móviles

| Criterio | Opción A: React Native + Expo (Recomendada) | Opción B: Capacitor 6+ sobre React Web (Alternativa Híbrida) | Opción C: Flutter (Dart) |
|---|---|---|---|
| **Rendimiento de Mapa** | **Excelente (60-120 fps)** vía `@maplibre/maplibre-react-native` (Metal / OpenGL nativo) | **Aceptable / Limitado** vía WebView + WebGL (sufre con polilíneas densas y zoom rápido) | **Excelente** vía `maplibre_gl` en Flutter engine |
| **Consumo de Batería y GPS** | **Bajo / Optimizado** con APIs nativas de geolocalización continua | **Medio-Alto** (el WebView mantiene hilos activos y consumo WebGL) | **Bajo / Optimizado** |
| **Rastreo en Segundo Plano** | Nativo (`expo-location` background task) | Requiere plugins nativos de Capacitor (complejo en iOS por suspensión de WebView) | Nativo (`geolocator` background) |
| **Curva y Reutilización de Código** | **Muy Alta**: Aprovecha TypeScript, Zustand, TanStack Query y lógica existente en `/safe-meet` | **Inmediata**: Empaqueta el código actual de React + Tailwind + Vite directamente | **Baja**: Obliga a reescribir todo en Dart, descartando el avance de React |
| **Ergonomía Táctil y Gestos** | Gestos nativos fluidos (BottomSheets, Pan responder, FABs elásticos) | Simulación web (sujeta a rebotes de scroll y conflictos de gestos con el mapa) | Gestos nativos fluidos |
| **Tiempo de Salida a Producción** | Rápido (soporte Expo Prebuild para iOS y Android sin tocar código nativo) | Muy rápido para prototipo inicial | Lento por reescritura total |

### 2.2 Dictamen de Arquitectura Recomendada

#### 🏆 Arquitectura Principal: **React Native (Expo SDK) + MapLibre Native**
Es la opción arquitectónica óptima y definitiva para SafeMeet:
- **Renderizado de Mapa Nativo:** `@maplibre/maplibre-react-native` interactúa directamente con los frameworks gráficos nativos de Apple (Metal) y Android (OpenGL/Vulkan), asegurando que el mapa vectorial servido por **OpenFreeMap** cargue en menos de 2 segundos sin sobrecalentar el dispositivo ni congelar la UI.
- **Geolocalización Precisa y Notificaciones:** Manejo de permisos nativos de localización fina (`NSLocationWhenInUseUsageDescription`, `ACCESS_FINE_LOCATION`) y tareas de fondo para alertar al peatón cuando un nuevo peligro aparece a menos de 100 metros de su trayectoria.
- **Estilos Unificados:** Adopción de **NativeWind (Tailwind para React Native)** para mantener la misma paleta institucional (#171123, #127475, #D3D949, #CC4113).

#### 🔄 Estrategia Pragmática de Dos Fases (Para el Roadmap del Equipo)
1. **Fase 1 (Sprints 1 y 2 - Validación Rápida):** Mantener el núcleo de vistas y lógica de negocio en la estructura actual basada en componentes modulares, permitiendo probar flujos en Web y empaquetar una build de prueba híbrida con **Capacitor** para verificar permisos en dispositivos físicos Android e iOS de los desarrolladores.
2. **Fase 2 (Sprints 3 y 4 - Consolidación Móvil):** Desplegar la versión nativa en **Expo / React Native**, garantizando las métricas exigidas en el Release (mapa < 2 s, cálculo < 3 s, sync < 1.5 s).

---

## 3. Arquitectura del Sistema Global

```mermaid
flowchart TD
    subgraph CLIENT_MOBILE["Cliente Móvil (iOS & Android)"]
        UI["UI Capa de Presentación (NativeWind + Safe Area)"]
        STORE["Estado Global (Zustand: useRoute, useAuth, useReport)"]
        MAP_ENGINE["Motor Gráfico: MapLibre Native"]
        GPS_SRV["Servicio Nativo de Ubicación (GPS / Brújula)"]
        CACHE["Caché Local Offline (MMKV / SQLite)"]
    end

    subgraph CDN_TILES["Infraestructura de Cartografía Libre"]
        OFM["Servidor OpenFreeMap (Vector Tiles Planet)"]
        NOMINATIM["Nominatim / Photon (Geocodificación OSM)"]
    end

    subgraph BACKEND_SERVICES["Backend API (Node.js Fastify / Python FastAPI)"]
        GATEWAY["API Gateway / Middleware Auth JWT"]
        ROUTE_MOD["Módulo de Enrutamiento (Penalizaciones Dinámicas)"]
        REPORT_MOD["Módulo de Crowdsourcing & Validación"]
        EMERGENCY_MOD["Módulo de Contactos y Botón de Pánico"]
    end

    subgraph DATABASE_GEO["Base de Datos Geoespacial"]
        PG["PostgreSQL 15+"]
        GIS["Extensión PostGIS (GIST Indexes, ST_DWithin)"]
        PGR["Extensión pgRouting (pgr_dijkstra / pgr_astar)"]
        WAYS["Grafo Red Vial Lima (OSM / Geofabrik)"]
        REPORTS["Tabla de Incidencias & Decaimiento Temporal"]
    end

    UI --> STORE
    STORE --> MAP_ENGINE
    GPS_SRV --> STORE
    MAP_ENGINE -.->|Descarga teselas vectoriales| OFM
    UI -.->|Búsqueda de direcciones| NOMINATIM
    
    STORE <==>|HTTPS / WSS GeoJSON| GATEWAY
    GATEWAY --> ROUTE_MOD
    GATEWAY --> REPORT_MOD
    GATEWAY --> EMERGENCY_MOD

    ROUTE_MOD <--> PGR
    ROUTE_MOD <--> GIS
    REPORT_MOD <--> REPORTS
    PGR --- WAYS
    GIS --- WAYS
```

---

## 4. Arquitectura de Software del Cliente Móvil

Siguiendo el principio de **Clean Architecture** orientada a características (*Feature-First*):

```text
safemeet-mobile/
├── assets/                       # Íconos vectoriales SVG, sonidos de alerta, fuentes
├── src/
│   ├── app/                      # Configuración de entrada, Providers, Navegación
│   │   ├── navigation/           # React Navigation / Expo Router (Stack peatón, Tabs)
│   │   └── providers/            # QueryClientProvider, ThemeProvider, LocationProvider
│   │
│   ├── core/                     # Capa transversal y utilidades
│   │   ├── config/               # Variables de entorno (API_URL, OFM_TILE_URL)
│   │   ├── constants/            # Colores institucionales, claves de almacenamiento
│   │   ├── theme/                # Tokens de diseño Tailwind / NativeWind
│   │   └── utils/                # Cálculos de distancia Turf.js, formateadores
│   │
│   ├── features/                 # Módulos de dominio desacoplados
│   │   ├── auth/                 # HU-4.1 (Registro) y HU-4.2 (Login)
│   │   │   ├── components/       # Formularios dark mode, inputs con validación
│   │   │   ├── hooks/            # useAuth, useSessionToken
│   │   │   └── services/         # authService (JWT, refresh token)
│   │   │
│   │   ├── map/                  # HU-1.4 (Rastreo) y HU-1.5 (Interacción)
│   │   │   ├── components/       # MapView, UserPuckMarker, IncidentCluster
│   │   │   ├── hooks/            # useUserLocation, useHeadingOrientation
│   │   │   └── layers/           # Capas GeoJSON (Rutas, Peligros, Heatmap)
│   │   │
│   │   ├── routing/              # HU-1.1 (Origen/Destino), HU-1.2 (Cálculo), HU-1.3 (Alerta)
│   │   │   ├── components/       # RouteSearchSheet, RerouteAlertModal, RouteSummaryCard
│   │   │   ├── hooks/            # useSafeRouting, useRouteDeviationWatcher
│   │   │   └── services/         # pgRoutingService, nominatimService
│   │   │
│   │   ├── reporting/            # HU-2.1 (FAB), HU-2.2 (Etiquetas), HU-2.4 (Validación)
│   │   │   ├── components/       # QuickReportFAB, TagSelectionSheet, ConfirmIncidentModal
│   │   │   ├── hooks/            # useCrowdReport, useNearbyIncidents
│   │   │   └── services/         # reportsService
│   │   │
│   │   └── emergency/            # HU-4.3 (Contactos) y Botón de Pánico
│   │       ├── components/       # PanicButtonFAB, EmergencyContactsList, SOSCountdownModal
│   │       ├── hooks/            # usePanicTrigger, useLiveShareLink
│   │       └── services/         # emergencyService, nativeShareService
│   │
│   ├── services/                 # Clientes de red y hardware nativo
│   │   ├── apiClient.ts          # Axios / Fetch con interceptor JWT
│   │   ├── locationService.ts    # Envoltorio de CoreLocation / FusedLocationProvider
│   │   ├── hapticService.ts      # Vibración táctil diferenciada (aviso, peligro, éxito)
│   │   └── storageService.ts     # Persistencia cifrada en dispositivo
│   │
│   └── store/                    # Stores reactivos ligeros (Zustand)
│       ├── useAuthStore.ts
│       ├── useRouteStore.ts
│       ├── useReportStore.ts
│       └── useEmergencyStore.ts
```

---

## 5. Alineación con el Plan de Release 1 (MVP — 8 Semanas)

Basado en el Release Plan oficial del proyecto, los 4 Sprints se definen con sus Historias de Usuario, criterios de aceptación móviles y métricas esperadas del Definition of Done (DoD):

```mermaid
gantt
    title Cronograma de Sprints — Release 1 MVP (8 Semanas)
    dateFormat  YYYY-MM-DD
    section Sprint 1
    Infraestructura Mapa & Autenticación :s1, 2026-09-01, 14d
    section Sprint 2
    Motor de Rutas & Evasión pgRouting  :s2, after s1, 14d
    section Sprint 3
    Crowdsourcing FAB & Reporte Rápido  :s3, after s2, 14d
    section Sprint 4
    Contactos SOS, Integración & Deploy :s4, after s3, 14d
```

### 🗓️ Sprint 1 (Semanas 01 - 02): Arquitectura del Mapa Vectorial y Autenticación
* **Objetivo:** Establecer la arquitectura del mapa vectorial Open Source y autenticación de usuarios.
* **Historias de Usuario:**
  - **HU-4.1 (Registro):** Formulario optimizado para móviles con validación de correo/teléfono y contraseña segura.
  - **HU-4.2 (Login):** Autenticación segura mediante JWT, almacenamiento de sesión en almacenamiento seguro móvil y redirección fluida a la vista de mapa.
  - **HU-1.4 (Rastrear ubicación en tiempo real):** Manejo de permisos de GPS en primer plano (`WhenInUse`), cálculo continuo de coordenadas del peatón y renderizado del marcador (*puck*) con flecha de orientación en MapLibre.
  - **HU-1.5 (Interactuar con la vista de mapa):** Gestos táctiles nativos (pan, pinch-to-zoom, rotación a dos dedos) sobre teselas de OpenFreeMap centradas en Lima Metropolitana.
* **Resultados Esperados / Criterios DoD:**
  - Pantallas de autenticación funcionales con manejo de errores de red.
  - **Mapa base cargando en < 2 segundos** en dispositivos móviles con conexión 4G estándar.
  - Actualización fluida de la posición del peatón sin parpadeos de pantalla.

### 🗓️ Sprint 2 (Semanas 03 - 04): Núcleo de Cálculo de Rutas y Visualización de Tramos Penalizados
* **Objetivo:** Desarrollar el núcleo de cálculo de rutas y visualización de tramos penalizados con pgRouting.
* **Historias de Usuario:**
  - **HU-1.1 (Definir origen y destino de ruta):** Barra de búsqueda con autocompletado geoespacial (Nominatim/Photon) y selección de punto mediante toque prolongado en el mapa.
  - **HU-1.2 (Calcular ruta peatonal segura):** Envío de coordenadas al backend con pgRouting, recibiendo el GeoJSON con la ruta más segura disponible (distancia, tiempo a pie y puntuación de seguridad).
  - **HU-1.3 (Recibir alerta de redirección):** Detección automática en el cliente móvil si el peatón se desvía o si aparece un nuevo reporte de riesgo en los siguientes 150 metros de su trayecto, desplegando un diálogo de redirección en 1 toque.
  - **HU-1.4 (Identificar rutas peligrosas):** Visualización diferenciada en el mapa con polilíneas: **Celadon** (`#A7D49B`) para la ruta recomendada y tramos en **Red Ochre** (`#CC4113`) para las calles penalizadas que fueron evitadas.
* **Resultados Esperados / Criterios DoD:**
  - **Cálculo de rutas seguras y alternativas en < 3 segundos**.
  - **Más del 95% de precisión** en el desvío automático de zonas catalogadas como de alto riesgo.

### 🗓️ Sprint 3 (Semanas 05 - 06): Reporte Ciudadano Rápido (Crowdsourcing)
* **Objetivo:** Habilitar el reporte rápido de incidentes mediante etiquetas para alimentar el mapa en tiempo real.
* **Historias de Usuario:**
  - **HU-2.1 (Acceso al menú de reporte mediante FAB):** Botón flotante accesible ergonómicamente con el pulgar en la esquina inferior derecha (`#D3D949` Lemon Lime) con animación háptica.
  - **HU-2.2 (Calificación rápida de tramo con etiquetas):** Menú desplegable táctil tipo *Bottom Sheet* con etiquetas predefinidas (`[Inseguro]`, `[Mal iluminado]`, `[Sucio]`, `[Robo celular]`), completando el reporte en **<= 3 toques**.
  - **HU-2.4 (Validación comunitaria de reportes en la zona):** Visualización de marcadores de incidentes cercanos con botones rápidos de validación ("Sigue ocurriendo" vs. "Ya no está") para ponderar el peso de la arista.
* **Resultados Esperados / Criterios DoD:**
  - **Registro de reportes en <= 3 toques** de pantalla.
  - **Sincronización de marcadores de incidentes en el mapa en < 1.5 segundos**.

### 🗓️ Sprint 4 (Semanas 07 - 08): Contactos de Emergencia, Integración y Cierre de Release
* **Objetivo:** Cerrar los flujos del Release 1, realizar pruebas de rendimiento y desplegar en entorno *free tier*.
* **Historias de Usuario:**
  - **HU-4.3 (Contactos de emergencia):** Pantalla de gestión de contactos de confianza (nombre y teléfono celular) y generación de enlace seguro para compartir la ruta en tiempo real vía WhatsApp / SMS mediante el Share Sheet nativo del sistema operativo.
  - **Botón de Pánico (SOS Peatonal):** Acceso rápido con cuenta regresiva de 3 segundos para evitar falsos positivos y notificación inmediata de ubicación a contactos de emergencia.
  - **Pruebas de Integración y Rendimiento:** Validación integral en dispositivos Android e iOS reales bajo condiciones de red intermitente.
* **Resultados Esperados / Criterios DoD:**
  - Todas las métricas de rendimiento del Release cumplidas (Mapa < 2s, Rutas < 3s, Reportes < 1.5s).
  - Rendimiento verificado con simulación de 20 peticiones concurrentes con respuesta en < 5s.
  - Cobertura de pruebas unitarias y de integración > 85%, con tasa de fallos críticos < 1%.
  - Despliegue en entorno *free tier* (PostGIS cloud + Backend containerizado con HTTPS).

---

## 6. Motor Geoespacial y Algoritmo de Enrutamiento Dinámico

### 6.1 Modelo de Datos en PostGIS
El backend almacena la topología de la red vial peatonal de Lima importada desde Geofabrik con `osm2pgrouting`:

```sql
-- Estructura de aristas viales
CREATE TABLE ways (
    gid BIGSERIAL PRIMARY KEY,
    osm_id BIGINT,
    source BIGINT,
    target BIGINT,
    length_m DOUBLE PRECISION,
    cost_base DOUBLE PRECISION,
    reverse_cost_base DOUBLE PRECISION,
    the_geom GEOMETRY(LineString, 4326)
);
CREATE INDEX ways_the_geom_idx ON ways USING GIST (the_geom);
CREATE INDEX ways_source_idx ON ways (source);
CREATE INDEX ways_target_idx ON ways (target);

-- Tabla de reportes ciudadanos georreferenciados
CREATE TABLE citizen_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    tag VARCHAR(30) NOT NULL, -- 'inseguro', 'mal_iluminado', 'sucio', 'robo'
    location GEOMETRY(Point, 4326) NOT NULL,
    associated_way_id BIGINT REFERENCES ways(gid),
    upvotes INT DEFAULT 1,
    downvotes INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX reports_location_idx ON citizen_reports USING GIST (location);
CREATE INDEX reports_way_idx ON citizen_reports (associated_way_id);
```

### 6.2 Función de Penalización Dinámica con Decaimiento Temporal
Para que una calle no quede penalizada para siempre tras un reporte, se aplica un factor de decaimiento temporal exponencial (*half-life* de 6 horas):

$$\text{CostoFinal}(e) = \text{Longitud}(e) \times \left(1 + \sum_{r \in R(e)} W_{\text{tag}}(r) \cdot e^{-\lambda (t_{\text{actual}} - t_r)} \cdot \frac{\text{upvotes}_r}{\text{upvotes}_r + \text{downvotes}_r + 1}\right)$$

Donde los pesos base $W_{\text{tag}}$ están calibrados:
- `robo` / `inseguro`: $+300\%$ de costo ($W = 3.0$)
- `mal_iluminado`: $+150\%$ de costo ($W = 1.5$)
- `sucio`: $+50\%$ de costo ($W = 0.5$)

### 6.3 Consulta de Enrutamiento Peatonal Seguro (pgRouting)
```sql
CREATE OR REPLACE FUNCTION get_safe_pedestrian_route(
    origin_lng DOUBLE PRECISION,
    origin_lat DOUBLE PRECISION,
    dest_lng DOUBLE PRECISION,
    dest_lat DOUBLE PRECISION,
    penalty_multiplier DOUBLE PRECISION DEFAULT 1.0
)
RETURNS TABLE (
    seq INT,
    node BIGINT,
    edge BIGINT,
    cost DOUBLE PRECISION,
    geom GEOMETRY
) AS $$
DECLARE
    v_source BIGINT;
    v_target BIGINT;
BEGIN
    -- Vértice más cercano al origen
    SELECT id INTO v_source FROM ways_vertices_pgr 
    ORDER BY the_geom <-> ST_SetSRID(ST_MakePoint(origin_lng, origin_lat), 4326) LIMIT 1;

    -- Vértice más cercano al destino
    SELECT id INTO v_target FROM ways_vertices_pgr 
    ORDER BY the_geom <-> ST_SetSRID(ST_MakePoint(dest_lng, dest_lat), 4326) LIMIT 1;

    RETURN QUERY
    WITH dynamic_weights AS (
        SELECT 
            w.gid AS id,
            w.source,
            w.target,
            (w.length_m * (1.0 + COALESCE(rep.penalty_score, 0.0) * penalty_multiplier)) AS cost,
            (w.length_m * (1.0 + COALESCE(rep.penalty_score, 0.0) * penalty_multiplier)) AS reverse_cost,
            w.the_geom
        FROM ways w
        LEFT JOIN (
            SELECT 
                associated_way_id,
                SUM(CASE 
                    WHEN tag = 'robo' OR tag = 'inseguro' THEN 3.0
                    WHEN tag = 'mal_iluminado' THEN 1.5
                    WHEN tag = 'sucio' THEN 0.5
                    ELSE 0.2 END * (upvotes::float / (upvotes + downvotes + 1))) AS penalty_score
            FROM citizen_reports
            WHERE expires_at > NOW()
            GROUP BY associated_way_id
        ) rep ON w.gid = rep.associated_way_id
    )
    SELECT 
        d.seq, 
        d.node, 
        d.edge, 
        d.cost, 
        w.the_geom AS geom
    FROM pgr_dijkstra(
        'SELECT id, source, target, cost, reverse_cost FROM dynamic_weights',
        v_source,
        v_target,
        directed := false
    ) d
    LEFT JOIN ways w ON d.edge = w.gid
    ORDER BY d.seq;
END;
$$ LANGUAGE plpgsql;
```

---

## 7. Integración con Sensores y Capacidades Nativas

Al ejecutarse en un entorno móvil, SafeMeet requiere una arquitectura robusta para interactuar con el hardware del dispositivo sin agotar la batería:

### 7.1 Geolocalización de Alta Eficiencia (GPS)
- **Modo en Espera / Exploración de Mapa:** Actualizaciones de ubicación con precisión estándar (10-15 metros) cada 5 segundos para ahorrar batería.
- **Modo Navegación Peatonal Activa:** Alta precisión (`kCLLocationAccuracyBest` en iOS, `PRIORITY_HIGH_ACCURACY` en Android) con filtro de distancia (*distanceFilter*) de 3 metros y lectura de magnetómetro para rotar el mapa según hacia dónde camine el usuario.
- **Rastreo en Segundo Plano:** Activación condicional mediante notificación persistente en Android ("SafeMeet está guiando tu camino seguro") para recalcular la ruta si el usuario apaga la pantalla temporalmente.

### 7.2 Permisos Requeridos en Manifiestos Nativos
* **iOS (`Info.plist`):**
  - `NSLocationWhenInUseUsageDescription`: "SafeMeet requiere tu ubicación para mostrarte en el mapa y calcular rutas seguras a tu destino."
  - `NSLocationAlwaysAndWhenInUseUsageDescription`: "Requerido para alertarte de peligros y permitir el seguimiento de emergencia en segundo plano."
* **Android (`AndroidManifest.xml`):**
  - `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`
  - `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`
  - `VIBRATE` (para alertas hápticas de peligro)

### 7.3 Motor de Respuesta Háptica (*Haptics*)
- **Toque en FAB / Botón de Reporte:** Impacto suave (*Light Impact*).
- **Entrada a Tramo Inseguro o Alerta de Redirección:** Secuencia de advertencia doble (*Heavy Impact / Double Buzz*).
- **Activación de Botón de Pánico:** Pulso continuo durante la cuenta regresiva.

---

## 8. Sistema de Diseño, Ergonomía Móvil y Tokens

### 8.1 Ergonomía en Pantallas Táctiles (Zona del Pulgar)
En smartphones, más del 70% de las interacciones se realizan con una sola mano. Por ello:
- **FAB de Reporte y Botón SOS:** Situados en la esquina inferior derecha e izquierda dentro de la **"Thumb Zone"** natural.
- **Búsqueda y Filtros:** Se inician desde una barra flotante accesible o *Bottom Sheet* deslizable, nunca forzando al usuario a alcanzar la parte superior de la pantalla con una mano mientras camina de noche.
- **Áreas Mínimas de Toque:** Todo botón o tag interactivo cuenta con un área táctil mínima de 48 x 48 dp.

```
       ┌─────────────────────────────┐
       │      [ Barra Superior ]     │  Zona difícil (Alcance forzado)
       │                             │
       │                             │
       │                             │
       │                             │
       │        VISTA DEL MAPA       │  Zona neutra (Visualización)
       │                             │
       │                             │
       │                             │
       │  [SOS]               [FAB]  │  Zona óptima (Thumb Zone natural)
       │  ┌───────────────────────┐  │
       │  │   Bottom Sheet Rutas  │  │  Interacción cómoda en movimiento
       └─────────────────────────────┘
```

### 8.2 Paleta de Colores Institucional

```
🌑 Fondo Base      → #171123  Midnight Violet (fondo principal anti-fatiga nocturna)
🟪 Contenedores    → #372248  Dark Amethyst (tarjetas, modales, bottom sheets)
🟪 Bordes          → #4A3359  Dark Amethyst Light (divisores sutiles)
🌊 Marca / Nav     → #127475  Stormy Teal (identidad visual, enlaces, rutas neutras)
🍋 Acción / Acento → #D3D949  Lemon Lime (FAB principal, baricentro, alertas de atención)
✅ Ruta Segura     → #A7D49B  Celadon (polilínea segura, zonas validadas)
🔴 Peligro / SOS   → #CC4113  Red Ochre (tramos penalizados, botón de pánico, reportes críticos)
```

---

## 9. Contratos de API y Estructuras de Datos

Los endpoints que conectan la aplicación móvil con el backend siguen el estándar REST/JSON con geometrías en GeoJSON estricto:

### 9.1 Autenticación (`/api/v1/auth`)
* `POST /api/v1/auth/register`: `{ email, phone, password, full_name }` $\rightarrow$ `{ userId, token, refreshToken }`
* `POST /api/v1/auth/login`: `{ identifier, password }` $\rightarrow$ `{ token, refreshToken, user: { id, name, phone } }`

### 9.2 Rutas Peatonales (`/api/v1/routes`)
* `POST /api/v1/routes/calculate`:
  ```json
  // Request
  {
    "origin": { "lat": -12.0854, "lng": -77.0345 },
    "destination": { "lat": -12.0921, "lng": -77.0289 },
    "avoidTags": ["robo", "inseguro", "mal_iluminado"],
    "safetyPriority": "high" // "high" | "balanced"
  }
  ```
  ```json
  // Response (GeoJSON FeatureCollection)
  {
    "type": "FeatureCollection",
    "features": [
      {
        "type": "Feature",
        "geometry": {
          "type": "LineString",
          "coordinates": [[-77.0345, -12.0854], [-77.0332, -12.0870], ...]
        },
        "properties": {
          "routeId": "rt_8f93a10",
          "distanceMeters": 1420,
          "estimatedMinutes": 18,
          "safetyScore": 94,
          "avoidedIncidentsCount": 4,
          "type": "safe"
        }
      },
      {
        "type": "Feature",
        "geometry": {
          "type": "LineString",
          "coordinates": [[-77.0345, -12.0854], [-77.0310, -12.0865], ...]
        },
        "properties": {
          "routeId": "rt_penalized_01",
          "distanceMeters": 1100,
          "estimatedMinutes": 14,
          "safetyScore": 45,
          "penalties": { "inseguro": 2, "mal_iluminado": 1 },
          "type": "penalized"
        }
      }
    ]
  }
  ```

### 9.3 Reporte Ciudadano (`/api/v1/reports`)
* `POST /api/v1/reports`:
  ```json
  {
    "tag": "mal_iluminado",
    "coordinates": { "lat": -12.0861, "lng": -77.0338 },
    "comment": "Luminarias rotas en la cuadra 4"
  }
  ```
* `POST /api/v1/reports/:id/validate`: `{ "action": "confirm" | "discard" }`

### 9.4 Contactos de Emergencia (`/api/v1/emergency`)
* `GET /api/v1/emergency/contacts`: Lista de contactos guardados.
* `POST /api/v1/emergency/share-session`: Genera token de seguimiento público efímero:
  ```json
  {
    "shareUrl": "https://safemeet.app/live/track-9fa8172c",
    "expiresAt": "2026-11-24T22:30:00Z"
  }
  ```

---

## 10. Estrategia de Transición y Próximos Pasos (Sin tocar código aún)

Para asegurar el éxito del equipo de 7 integrantes y cumplir con las 8 semanas del Release 1 MVP sin retrabajos ni desperdicio de código:

```mermaid
flowchart LR
    A[1. Validar Arquitectura & Mockups] --> B[2. Configurar Entorno Base Móvil]
    B --> C[3. Sprint 1: Mapa & Auth]
    C --> D[4. Sprint 2: pgRouting]
    D --> E[5. Sprint 3: Crowdsourcing]
    E --> F[6. Sprint 4: SOS & Despliegue]
```

### 📋 Checklist de Prerrequisitos de Planificación
1. **Validación de Mockups con el Equipo:** Confirmar que los mockups creados (`HU-1.1` hasta `HU-4.3`) respetan las áreas seguras de pantalla (*Safe Area Insets* para notch de iPhone y barra de gestos de Android).
2. **Homologación de Estilos OpenFreeMap:** Seleccionar el estilo base vector de OpenFreeMap (`liberty` o estilo oscuro) y pre-configurar el archivo JSON de estilo con los colores institucionales (#171123, #372248, #127475).
3. **Aprovisionamiento de Base de Datos Geoespacial:** Preparar la instancia Docker con `postgis/postgis:15-3.4` y `pgrouting` localmente o en un contenedor *free tier* (ej. Neon / Supabase con PostGIS activado), con la descarga del `.osm.pbf` de Lima desde Geofabrik.
4. **Decisión del Entorno de Ejecución:** El equipo usará **React Native con Expo** como estándar móvil, reutilizando todos los modelos de TypeScript, contratos de servicio y lógica de estado Zustand ya concebida, asegurando 60 fps en el renderizado de mapa y acceso nativo a GPS.
