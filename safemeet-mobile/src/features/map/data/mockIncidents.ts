export type IncidentCategory = 'insecurity' | 'road_state';
export type IncidentTag = 'robo' | 'inseguro' | 'mal_iluminado' | 'sucio';

export interface MapIncident {
  id: string;
  tag: IncidentTag;
  category: IncidentCategory;
  title: string;
  street: string;
  latitude: number;
  longitude: number;
  confirmations: number;
  reportedAgo: string;
}

/**
 * Incidentes iniciales alrededor de Parque Kennedy / Miraflores (Lima)
 * para visualización e inspección en Sprint 1 antes de conectar backend en Sprint 3.
 */
export const MOCK_LIMA_INCIDENTS: MapIncident[] = [
  {
    id: 'inc_01',
    tag: 'robo',
    category: 'insecurity',
    title: 'Robo de celular reportado',
    street: 'Av. José Larco cdra. 4',
    latitude: -12.1194,
    longitude: -77.0289,
    confirmations: 4,
    reportedAgo: 'hace 12 min',
  },
  {
    id: 'inc_02',
    tag: 'inseguro',
    category: 'insecurity',
    title: 'Zona poco transitada / sospechosa',
    street: 'Calle Schell cdra. 2',
    latitude: -12.1207,
    longitude: -77.0315,
    confirmations: 2,
    reportedAgo: 'hace 25 min',
  },
  {
    id: 'inc_03',
    tag: 'mal_iluminado',
    category: 'road_state',
    title: 'Poste de luz apagado',
    street: 'Calle Berlín cdra. 3',
    latitude: -12.1219,
    longitude: -77.0306,
    confirmations: 5,
    reportedAgo: 'hace 40 min',
  },
  {
    id: 'inc_04',
    tag: 'mal_iluminado',
    category: 'road_state',
    title: 'Tramo con baja iluminación',
    street: 'Calle Tarata',
    latitude: -12.1205,
    longitude: -77.0276,
    confirmations: 3,
    reportedAgo: 'hace 18 min',
  },
  {
    id: 'inc_05',
    tag: 'sucio',
    category: 'road_state',
    title: 'Vereda obstruida / desmonte',
    street: 'Calle Alcanfores cdra. 2',
    latitude: -12.1232,
    longitude: -77.0288,
    confirmations: 2,
    reportedAgo: 'hace 1 h',
  },
  {
    id: 'inc_06',
    tag: 'robo',
    category: 'insecurity',
    title: 'Arrebato en paradero',
    street: 'Av. Arequipa cdra. 51',
    latitude: -12.1235,
    longitude: -77.0303,
    confirmations: 6,
    reportedAgo: 'hace 8 min',
  },
];
