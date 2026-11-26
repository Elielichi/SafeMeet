import { create } from 'zustand';
import {
  IncidentCategory,
  IncidentTag,
  MapIncident,
  MOCK_LIMA_INCIDENTS,
} from '../features/map/data/mockIncidents';

interface AddReportParams {
  tags: IncidentTag[];
  latitude: number;
  longitude: number;
  street?: string;
}

interface ReportState {
  incidents: MapIncident[];
  addReport: (params: AddReportParams) => MapIncident[];
  confirmIncident: (id: string) => void;
  dismissIncident: (id: string) => boolean; // returns true if removed
}

const TAG_META: Record<
  IncidentTag,
  { title: string; category: IncidentCategory }
> = {
  robo: { title: 'Robo celular reportado', category: 'insecurity' },
  inseguro: { title: 'Zona insegura reportada', category: 'insecurity' },
  mal_iluminado: { title: 'Tramo mal iluminado', category: 'road_state' },
  sucio: { title: 'Vía sucia u obstruida', category: 'road_state' },
};

export const useReportStore = create<ReportState>((set) => ({
  incidents: MOCK_LIMA_INCIDENTS,

  addReport: ({ tags, latitude, longitude, street }) => {
    const created: MapIncident[] = tags.map((tag, idx) => {
      const meta = TAG_META[tag];
      // Pequeño offset si se envían 2 etiquetas juntas para que ambas sean visibles
      const offset = idx * 0.00012;
      return {
        id: `inc_${Date.now()}_${idx}`,
        tag,
        category: meta.category,
        title: meta.title,
        street: street || 'Tu ubicación actual',
        latitude: latitude + offset,
        longitude: longitude + offset,
        confirmations: 1,
        reportedAgo: 'ahora mismo',
      };
    });

    set((state) => ({
      incidents: [...created, ...state.incidents],
    }));

    return created;
  },

  confirmIncident: (id) =>
    set((state) => ({
      incidents: state.incidents.map((inc) =>
        inc.id === id
          ? {
              ...inc,
              confirmations: inc.confirmations + 1,
              reportedAgo: 'confirmado recién',
            }
          : inc
      ),
    })),

  dismissIncident: (id) => {
    let removed = false;
    set((state) => {
      const next = state.incidents
        .map((inc) => {
          if (inc.id !== id) return inc;
          const nextConf = inc.confirmations - 1;
          if (nextConf <= 0) {
            removed = true;
            return null;
          }
          return { ...inc, confirmations: nextConf };
        })
        .filter((item): item is MapIncident => item !== null);

      return { incidents: next };
    });
    return removed;
  },
}));
