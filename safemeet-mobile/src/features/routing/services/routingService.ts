import type { Coordinates } from '../../../store/useLocationStore';
import type { MapIncident } from '../../map/data/mockIncidents';
import { API_BASE_URL } from '../../../core/config/apiConfig';

export interface PlaceSuggestion {
  id: string;
  name: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  distanceMeters?: number;
}

export interface PenalizedSegment {
  id: string;
  coordinates: [number, number][];
  tags: string[];
  reportCount: number;
}

export interface SafeRouteResult {
  id: string;
  routeProvider: 'backend' | 'simulation';
  safeCoordinates: [number, number][];
  detourCoordinates: [number, number][];
  penalizedSegments: PenalizedSegment[];
  distanceMeters: number;
  estimatedMinutes: number;
  safetyScore: number;
  avoidedSegmentsCount: number;
  nextInstruction: {
    distanceMeters: number;
    text: string;
  };
}

export const LIMA_PLACES_CATALOG: PlaceSuggestion[] = [
  {
    id: 'pl_kennedy',
    name: 'Parque Kennedy',
    subtitle: 'Miraflores, Lima',
    latitude: -12.1211,
    longitude: -77.0293,
  },
  {
    id: 'pl_larco',
    name: 'Parque Kennedy — Av. José Larco',
    subtitle: 'Miraflores, Lima',
    latitude: -12.1195,
    longitude: -77.0289,
  },
  {
    id: 'pl_larcomar',
    name: 'Larcomar',
    subtitle: 'Malecón de la Reserva 610, Miraflores',
    latitude: -12.1319,
    longitude: -77.0304,
  },
  {
    id: 'pl_olivar',
    name: 'Parque El Olivar',
    subtitle: 'San Isidro, Lima',
    latitude: -12.1008,
    longitude: -77.0345,
  },
  {
    id: 'pl_ov_miraflores',
    name: 'Óvalo de Miraflores',
    subtitle: 'Av. Arequipa / Av. Pardo, Miraflores',
    latitude: -12.1192,
    longitude: -77.0291,
  },
  {
    id: 'pl_parque_amor',
    name: 'Parque del Amor',
    subtitle: 'Malecón Cisneros, Miraflores',
    latitude: -12.1268,
    longitude: -77.0369,
  },
  {
    id: 'pl_ulima',
    name: 'Universidad de Lima',
    subtitle: 'Av. Javier Prado Este 4600, Surco',
    latitude: -12.0846,
    longitude: -76.9714,
  },
  {
    id: 'pl_barranco',
    name: 'Puente de los Suspiros',
    subtitle: 'Barranco, Lima',
    latitude: -12.1492,
    longitude: -77.0226,
  },
  {
    id: 'pl_real_plaza',
    name: 'Real Plaza Salaverry',
    subtitle: 'Av. General Felipe Salaverry, Jesús María',
    latitude: -12.0897,
    longitude: -77.0524,
  },
  {
    id: 'pl_schell',
    name: 'Calle Schell',
    subtitle: 'Miraflores, Lima',
    latitude: -12.1206,
    longitude: -77.0315,
  },
];

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      sinDLng *
      sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export async function searchPlaces(
  query: string,
  userLocation: Coordinates
): Promise<PlaceSuggestion[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 3) return [];

  const localMatches = LIMA_PLACES_CATALOG.filter(
    (p) =>
      p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
  ).map((p) => ({
    ...p,
    distanceMeters: haversineMeters(userLocation, {
      latitude: p.latitude,
      longitude: p.longitude,
    }),
  }));

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1400);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=4&countrycodes=pe&q=${encodeURIComponent(
      query + ', Lima'
    )}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SafeMeetMobile/1.0 (ulima.edu.pe)' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = (await res.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
      }>;

      const osmMatches: PlaceSuggestion[] = data.map((item) => {
        const parts = item.display_name.split(',');
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        return {
          id: `osm_${item.place_id}`,
          name: parts[0]?.trim() || item.display_name,
          subtitle: parts.slice(1, 3).join(',').trim() || 'Lima, Perú',
          latitude: lat,
          longitude: lng,
          distanceMeters: haversineMeters(userLocation, {
            latitude: lat,
            longitude: lng,
          }),
        };
      });

      const merged = [...localMatches, ...osmMatches];
      const unique = merged.filter(
        (item, index, self) =>
          index ===
          self.findIndex(
            (t) => t.name.toLowerCase() === item.name.toLowerCase()
          )
      );
      return unique.slice(0, 6);
    }
  } catch {
    // Fallback silencioso a catálogo local de Lima
  }

  return localMatches.slice(0, 6);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseBackendCoordinates(geometry: unknown): [number, number][] {
  if (!isRecord(geometry) || !Array.isArray(geometry.coordinates)) {
    throw new Error('El backend devolvió una geometría de ruta inválida.');
  }

  const lines =
    geometry.type === 'LineString'
      ? [geometry.coordinates]
      : geometry.type === 'MultiLineString'
      ? geometry.coordinates
      : null;
  if (!lines) {
    throw new Error('El backend devolvió un tipo de geometría no compatible.');
  }

  const coordinates: [number, number][] = [];
  for (const line of lines) {
    if (!Array.isArray(line)) {
      throw new Error('El backend devolvió coordenadas de ruta inválidas.');
    }

    for (const point of line) {
      if (
        !Array.isArray(point) ||
        typeof point[0] !== 'number' ||
        typeof point[1] !== 'number' ||
        !Number.isFinite(point[0]) ||
        !Number.isFinite(point[1]) ||
        Math.abs(point[0]) > 180 ||
        Math.abs(point[1]) > 90
      ) {
        throw new Error('El backend devolvió coordenadas de ruta inválidas.');
      }

      const coordinate: [number, number] = [point[0], point[1]];
      const previous = coordinates[coordinates.length - 1];
      if (!previous || previous[0] !== coordinate[0] || previous[1] !== coordinate[1]) {
        coordinates.push(coordinate);
      }
    }
  }

  if (coordinates.length < 2) {
    throw new Error('El backend no encontró suficientes puntos para dibujar la ruta.');
  }
  return coordinates;
}

export async function calculateBackendSafeRoute(
  origin: Coordinates,
  destination: PlaceSuggestion
): Promise<SafeRouteResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/api/routes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: { lat: origin.latitude, lng: origin.longitude },
        destination: {
          lat: destination.latitude,
          lng: destination.longitude,
        },
        filters: {
          avoidUnsafe: true,
          avoidUnlit: true,
          avoidDirty: true,
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('El servidor de rutas tardó demasiado en responder.');
    }
    throw new Error(
      `No se pudo conectar con SafeMeet API en ${API_BASE_URL}. Verifica que el backend esté ejecutándose y que la URL sea accesible desde el dispositivo.`
    );
  } finally {
    clearTimeout(timeoutId);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('SafeMeet API devolvió una respuesta que no es JSON válido.');
  }

  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.message === 'string'
        ? payload.message
        : `SafeMeet API respondió con el estado ${response.status}.`;
    throw new Error(message);
  }

  if (!isRecord(payload) || payload.type !== 'Feature') {
    throw new Error('SafeMeet API devolvió datos de ruta incompletos.');
  }

  if (!isRecord(payload.properties)) {
    throw new Error('SafeMeet API devolvió datos de ruta incompletos.');
  }
  const { distance, duration, safetyScore } = payload.properties;
  if (
    typeof distance !== 'number' ||
    typeof duration !== 'number' ||
    typeof safetyScore !== 'number' ||
    !Number.isFinite(distance) ||
    !Number.isFinite(duration) ||
    !Number.isFinite(safetyScore)
  ) {
    throw new Error('SafeMeet API devolvió datos de ruta incompletos.');
  }

  const safeCoordinates = parseBackendCoordinates(payload.geometry);
  const firstPoint = safeCoordinates[0];
  const lastPoint = safeCoordinates[safeCoordinates.length - 1];
  const routeStart: Coordinates = {
    latitude: firstPoint[1],
    longitude: firstPoint[0],
  };
  const routeEnd: Coordinates = {
    latitude: lastPoint[1],
    longitude: lastPoint[0],
  };

  if (haversineMeters(origin, routeStart) > 10) {
    safeCoordinates.unshift([origin.longitude, origin.latitude]);
  }
  if (
    haversineMeters(routeEnd, {
      latitude: destination.latitude,
      longitude: destination.longitude,
    }) > 10
  ) {
    safeCoordinates.push([destination.longitude, destination.latitude]);
  }

  const penalizedSegments = Array.isArray(payload.properties.penalizedSegments)
    ? (payload.properties.penalizedSegments as PenalizedSegment[])
    : [];
  const avoidedSegmentsCount =
    typeof payload.properties.avoidedSegmentsCount === 'number'
      ? payload.properties.avoidedSegmentsCount
      : penalizedSegments.length;
  const backendNext = isRecord(payload.properties.nextInstruction)
    ? payload.properties.nextInstruction
    : null;

  return {
    id: `rt_backend_${Date.now()}`,
    routeProvider: 'backend',
    safeCoordinates,
    detourCoordinates: safeCoordinates,
    penalizedSegments,
    distanceMeters: Math.round(distance),
    estimatedMinutes: Math.max(1, Math.ceil(duration / 60)),
    safetyScore: Math.round(safetyScore),
    avoidedSegmentsCount,
    nextInstruction: {
      distanceMeters:
        backendNext && typeof backendNext.distanceMeters === 'number'
          ? backendNext.distanceMeters
          : Math.round(
              haversineMeters(
                { latitude: safeCoordinates[0][1], longitude: safeCoordinates[0][0] },
                {
                  latitude: safeCoordinates[1][1],
                  longitude: safeCoordinates[1][0],
                }
              )
            ),
      text:
        backendNext && typeof backendNext.text === 'string'
          ? backendNext.text
          : `Sigue la ruta segura hacia ${destination.name}`,
    },
  };
}

export function calculateSafeRoute(
  origin: Coordinates,
  destination: Coordinates,
  incidents: MapIncident[]
): SafeRouteResult {
  const directDistance = Math.max(180, haversineMeters(origin, destination));

  const dLat = destination.latitude - origin.latitude;
  const dLng = destination.longitude - origin.longitude;
  const len = Math.hypot(dLat, dLng) || 0.0001;

  const perpLat = -dLng / len;
  const perpLng = dLat / len;

  const midLat = (origin.latitude + destination.latitude) / 2;
  const midLng = (origin.longitude + destination.longitude) / 2;
  const corridorRadius = Math.max(500, directDistance * 0.7);

  const nearbyIncidents = incidents.filter(
    (inc) =>
      haversineMeters(
        { latitude: midLat, longitude: midLng },
        { latitude: inc.latitude, longitude: inc.longitude }
      ) <= corridorRadius
  );

  const dangerIncidents = nearbyIncidents.filter(
    (i) => i.category === 'insecurity'
  );
  const penalizedList = (
    dangerIncidents.length > 0 ? dangerIncidents : nearbyIncidents
  ).slice(0, 3);

  const penalizedSegments: PenalizedSegment[] = penalizedList.map((inc, idx) => {
    const segDelta = 0.00085;
    const isHorizontal = idx % 2 === 0;
    return {
      id: `pen_${inc.id}`,
      coordinates: isHorizontal
        ? [
            [inc.longitude - segDelta, inc.latitude],
            [inc.longitude + segDelta, inc.latitude],
          ]
        : [
            [inc.longitude, inc.latitude - segDelta],
            [inc.longitude, inc.latitude + segDelta],
          ],
      tags: [
        inc.tag === 'robo'
          ? 'Robo celular'
          : inc.tag === 'inseguro'
          ? 'Inseguro'
          : inc.tag === 'mal_iluminado'
          ? 'Mal iluminado'
          : 'Vía sucia',
      ],
      reportCount: inc.confirmations,
    };
  });

  const avoidanceOffset = Math.min(0.0022, Math.max(0.0009, len * 0.24));

  const wp1: [number, number] = [
    origin.longitude + dLng * 0.28 + perpLng * avoidanceOffset,
    origin.latitude + dLat * 0.28 + perpLat * avoidanceOffset,
  ];
  const wp2: [number, number] = [
    origin.longitude + dLng * 0.72 + perpLng * (avoidanceOffset * 0.85),
    origin.latitude + dLat * 0.72 + perpLat * (avoidanceOffset * 0.85),
  ];

  const safeCoordinates: [number, number][] = [
    [origin.longitude, origin.latitude],
    wp1,
    wp2,
    [destination.longitude, destination.latitude],
  ];

  const detourWp1: [number, number] = [
    origin.longitude + dLng * 0.35 - perpLng * (avoidanceOffset * 1.1),
    origin.latitude + dLat * 0.35 - perpLat * (avoidanceOffset * 1.1),
  ];
  const detourWp2: [number, number] = [
    origin.longitude + dLng * 0.78 - perpLng * (avoidanceOffset * 0.9),
    origin.latitude + dLat * 0.78 - perpLat * (avoidanceOffset * 0.9),
  ];

  const detourCoordinates: [number, number][] = [
    [origin.longitude, origin.latitude],
    detourWp1,
    detourWp2,
    [destination.longitude, destination.latitude],
  ];

  const routeDistanceMeters = Math.round(directDistance * 1.24);
  const estimatedMinutes = Math.max(2, Math.round(routeDistanceMeters / 75));

  return {
    id: `rt_${Date.now()}`,
    routeProvider: 'simulation',
    safeCoordinates,
    detourCoordinates,
    penalizedSegments,
    distanceMeters: routeDistanceMeters,
    estimatedMinutes,
    safetyScore: penalizedSegments.length > 0 ? 94 : 98,
    avoidedSegmentsCount: Math.max(1, penalizedSegments.length),
    nextInstruction: {
      distanceMeters: Math.min(180, Math.round(routeDistanceMeters * 0.22)),
      text: 'Continúa por vía iluminada hacia tu destino',
    },
  };
}
