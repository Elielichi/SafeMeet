export const LIMA_DEFAULT_CENTER = {
  latitude: -12.1211, // Parque Kennedy, Miraflores, Lima
  longitude: -77.0293,
  zoom: 15.2,
} as const;

export const OPENFREEMAP_TILEJSON = 'https://tiles.openfreemap.org/planet';

/**
 * Estilo vectorial personalizado SafeMeet (Dark Mode First)
 * Basado en esquema OpenMapTiles servido por OpenFreeMap sin API Keys.
 */
export const SAFEMEET_MAP_STYLE = {
  version: 8,
  name: 'SafeMeet Dark',
  sources: {
    openmaptiles: {
      type: 'vector',
      url: OPENFREEMAP_TILEJSON,
    },
  },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: {
        'background-color': '#171123', // Midnight Violet
      },
    },
    {
      id: 'landuse-park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: {
        'fill-color': '#143D3E', // Stormy Teal dark
        'fill-opacity': 0.85,
      },
    },
    {
      id: 'landuse-grass',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', 'class', 'grass'],
      paint: {
        'fill-color': '#133536',
        'fill-opacity': 0.7,
      },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: {
        'fill-color': '#0D2633',
      },
    },
    {
      id: 'building',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-color': '#211634',
        'fill-outline-color': '#2B1D42',
        'fill-opacity': 0.85,
      },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'minor', 'service', 'path', 'track', 'pedestrian'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#322044',
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1, 15, 4, 18, 10],
      },
    },
    {
      id: 'road-secondary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'secondary', 'tertiary'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#3D2754',
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.5, 15, 6, 18, 14],
      },
    },
    {
      id: 'road-primary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'primary', 'trunk', 'motorway'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#4B3166',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 15, 8, 18, 18],
      },
    },
    {
      id: 'road-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
      minzoom: 13,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 11,
      },
      paint: {
        'text-color': '#A89BB8',
        'text-halo-color': '#171123',
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'place-label-park',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'poi',
      filter: ['==', 'class', 'park'],
      minzoom: 14,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
      },
      paint: {
        'text-color': '#A7D49B',
        'text-halo-color': '#171123',
        'text-halo-width': 1.5,
      },
    },
  ],
};
