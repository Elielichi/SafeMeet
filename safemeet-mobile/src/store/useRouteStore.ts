import { create } from 'zustand';
import type { Coordinates } from './useLocationStore';
import {
  calculateBackendSafeRoute,
  haversineMeters,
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
  refreshNavigationRoute: (currentCoords: Coordinates) => Promise<void>;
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

  refreshNavigationRoute: async (currentCoords) => {
    const { isNavigating, destination, routeResult } = get();
    if (!isNavigating || !destination) return;

    const remainingDirect = haversineMeters(currentCoords, {
      latitude: destination.latitude,
      longitude: destination.longitude,
    });

    if (remainingDirect <= 25 && routeResult) {
      set({
        origin: currentCoords,
        routeResult: {
          ...routeResult,
          safeCoordinates: [
            [currentCoords.longitude, currentCoords.latitude],
            [destination.longitude, destination.latitude],
          ],
          distanceMeters: Math.round(remainingDirect),
          estimatedMinutes: 0,
          nextInstruction: {
            distanceMeters: Math.round(remainingDirect),
            text: `Has llegado a ${destination.name}`,
          },
        },
      });
      return;
    }

    try {
      const updated = await calculateBackendSafeRoute(currentCoords, destination);
      if (get().isNavigating && get().destination?.id === destination.id) {
        set({
          origin: currentCoords,
          routeResult: updated,
        });
      }
    } catch {
      // Si falla red momentáneamente, al menos recalcular distancia y tiempo restantes localmente
      if (routeResult && get().isNavigating) {
        const estDist = Math.round(remainingDirect * 1.2);
        const estMin = Math.max(1, Math.ceil(estDist / 75));
        set({
          origin: currentCoords,
          routeResult: {
            ...routeResult,
            distanceMeters: estDist,
            estimatedMinutes: estMin,
            nextInstruction: {
              ...routeResult.nextInstruction,
              distanceMeters: Math.min(routeResult.nextInstruction.distanceMeters, estDist),
            },
          },
        });
      }
    }
  },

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
