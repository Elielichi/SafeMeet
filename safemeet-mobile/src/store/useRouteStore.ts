import { create } from 'zustand';
import type { Coordinates } from './useLocationStore';
import {
  calculateBackendSafeRoute,
  PlaceSuggestion,
  SafeRouteResult,
} from '../features/routing/services/routingService';

export interface RerouteAlert {
  id: string;
  title: string;
  distanceMeters: number;
  extraMinutes: number;
  reportedAgo: string;
}

interface RouteState {
  originLabel: string;
  origin: Coordinates | null;
  destination: PlaceSuggestion | null;
  routeResult: SafeRouteResult | null;
  isCalculating: boolean;
  isNavigating: boolean;
  rerouteAlert: RerouteAlert | null;

  setOrigin: (coords: Coordinates, label?: string) => void;
  setDestination: (place: PlaceSuggestion | null) => void;
  computeRoute: (
    originCoords: Coordinates,
    destinationPlace: PlaceSuggestion
  ) => Promise<SafeRouteResult>;
  startNavigation: () => void;
  stopNavigation: () => void;
  triggerRerouteAlert: (alert: RerouteAlert) => void;
  acceptDetour: () => void;
  dismissRerouteAlert: () => void;
  clearRoute: () => void;
}

export const useRouteStore = create<RouteState>((set, get) => ({
  originLabel: 'Mi ubicación actual',
  origin: null,
  destination: null,
  routeResult: null,
  isCalculating: false,
  isNavigating: false,
  rerouteAlert: null,

  setOrigin: (coords, label = 'Mi ubicación actual') =>
    set({ origin: coords, originLabel: label }),

  setDestination: (place) => set({ destination: place }),

  computeRoute: async (originCoords, destinationPlace) => {
    set({
      isCalculating: true,
      origin: originCoords,
      destination: destinationPlace,
      routeResult: null,
    });

    try {
      const result = await calculateBackendSafeRoute(
        originCoords,
        destinationPlace
      );
      set({
        isCalculating: false,
        routeResult: result,
      });
      return result;
    } catch (error) {
      set({ isCalculating: false });
      throw error;
    }
  },

  startNavigation: () => set({ isNavigating: true }),

  stopNavigation: () => set({ isNavigating: false, rerouteAlert: null }),

  triggerRerouteAlert: (alert) => {
    if (!get().isNavigating) return;
    set({ rerouteAlert: alert });
  },

  acceptDetour: () => {
    const current = get().routeResult;
    if (!current) {
      set({ rerouteAlert: null });
      return;
    }
    set({
      rerouteAlert: null,
      routeResult: {
        ...current,
        safeCoordinates: current.detourCoordinates,
        estimatedMinutes: current.estimatedMinutes + 2,
        distanceMeters: current.distanceMeters + 140,
        avoidedSegmentsCount: current.avoidedSegmentsCount + 1,
        nextInstruction: {
          distanceMeters: 95,
          text: 'Desvío seguro activado por calle alterna',
        },
      },
    });
  },

  dismissRerouteAlert: () => set({ rerouteAlert: null }),

  clearRoute: () =>
    set({
      destination: null,
      routeResult: null,
      isNavigating: false,
      rerouteAlert: null,
    }),
}));
