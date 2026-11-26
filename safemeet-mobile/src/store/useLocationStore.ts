import { create } from 'zustand';
import { LIMA_DEFAULT_CENTER } from '../core/config/mapConfig';

export type LocationPermissionStatus = 'undetermined' | 'granted' | 'denied';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

interface LocationState {
  currentLocation: Coordinates;
  hasRealGpsFix: boolean;
  heading: number;
  accuracy: number | null;
  permissionStatus: LocationPermissionStatus;
  isTracking: boolean;
  gpsError: string | null;

  setLocation: (coords: Coordinates, accuracy?: number | null) => void;
  setHeading: (heading: number) => void;
  setPermissionStatus: (status: LocationPermissionStatus) => void;
  setTracking: (tracking: boolean) => void;
  setGpsError: (error: string | null) => void;
}

export const useLocationStore = create<LocationState>((set) => ({
  currentLocation: {
    latitude: LIMA_DEFAULT_CENTER.latitude,
    longitude: LIMA_DEFAULT_CENTER.longitude,
  },
  hasRealGpsFix: false,
  heading: 0,
  accuracy: null,
  permissionStatus: 'undetermined',
  isTracking: false,
  gpsError: null,

  setLocation: (coords, accuracy = null) =>
    set({
      currentLocation: coords,
      hasRealGpsFix: true,
      accuracy,
      gpsError: null,
    }),

  setHeading: (heading) => set({ heading }),

  setPermissionStatus: (permissionStatus) => set({ permissionStatus }),

  setTracking: (isTracking) => set({ isTracking }),

  setGpsError: (gpsError) => set({ gpsError }),
}));
