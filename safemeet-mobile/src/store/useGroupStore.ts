import { create } from 'zustand';
import { API_BASE_URL } from '../core/config/apiConfig';
import type { Coordinates } from './useLocationStore';
import type { MapIncident } from '../features/map/data/mockIncidents';
import { haversineMeters } from '../features/routing/services/routingService';

export interface GroupParticipant {
  id: string;
  name: string;
  isOrganizer: boolean;
  locationMode: 'gps' | 'manual' | 'pending';
  consentGranted: boolean;
  latitude: number | null;
  longitude: number | null;
  updatedAt: string;
}

export interface GroupMidpoint {
  latitude: number;
  longitude: number;
  originalLatitude?: number;
  originalLongitude?: number;
  adjustedForRisk: boolean;
  shiftDistanceMeters?: number;
  radiusMeters?: number;
  reason?: string;
  participantEtas?: Array<{
    participantId: string;
    name: string;
    minutes: number;
  }>;
}

export type VenueCategory = 'cafe' | 'restaurant' | 'mall';

export interface GroupVenue {
  id: string;
  name: string;
  category: VenueCategory;
  categoryLabel: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  isSafe: boolean;
}

export interface GroupRoom {
  id: string;
  code: string;
  title: string;
  organizerName: string;
  inviteUrl: string;
  status: 'active' | 'closed';
  midpoint: GroupMidpoint | null;
  selectedPlace?: GroupVenue | null;
  participants: GroupParticipant[];
  expiresAt: string;
}

interface GroupState {
  activeRoom: GroupRoom | null;
  myParticipantId: string | null;
  venues: GroupVenue[];
  venueCategory: VenueCategory;
  venueRadiusMeters: number;
  selectedVenue: GroupVenue | null;
  isLoadingVenues: boolean;
  isLoading: boolean;
  isSyncing: boolean;
  lastSyncedSeconds: number;
  error: string | null;

  createRoom: (params: {
    organizerName: string;
    location: Coordinates;
    consentGranted?: boolean;
  }) => Promise<GroupRoom>;
  previewRoom: (code: string) => Promise<GroupRoom>;
  joinRoom: (params: {
    code: string;
    name: string;
    location: Coordinates | null;
    consentGranted: boolean;
    locationMode: 'gps' | 'manual';
  }) => Promise<GroupRoom>;
  syncRoom: () => Promise<void>;
  calculateMidpoint: (incidents: MapIncident[]) => Promise<GroupMidpoint | null>;
  fetchVenues: (
    category: VenueCategory,
    radiusMeters: number,
    incidents: MapIncident[]
  ) => Promise<GroupVenue[]>;
  selectVenue: (venue: GroupVenue | null) => void;
  confirmVenue: (venue: GroupVenue) => Promise<GroupVenue>;
  addDemoParticipants: (center: Coordinates) => void;
  setActiveRoom: (room: GroupRoom | null) => void;
  leaveOrDissolveRoom: () => Promise<'left' | 'dissolved'>;
  leaveRoom: () => void;
}

function makeLocalCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SAFE-${suffix}`;
}

export const useGroupStore = create<GroupState>((set, get) => ({
  activeRoom: null,
  myParticipantId: null,
  venues: [],
  venueCategory: 'cafe',
  venueRadiusMeters: 500,
  selectedVenue: null,
  isLoadingVenues: false,
  isLoading: false,
  isSyncing: false,
  lastSyncedSeconds: 0,
  error: null,

  createRoom: async ({ organizerName, location, consentGranted = true }) => {
    set({ isLoading: true, error: null });
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${API_BASE_URL}/api/v1/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizerName,
          latitude: location.latitude,
          longitude: location.longitude,
          consentGranted,
          locationMode: 'gps',
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        set({
          activeRoom: data.room,
          myParticipantId: data.participantId,
          isLoading: false,
          lastSyncedSeconds: 0,
        });
        return data.room as GroupRoom;
      }
    } catch {
      // Fallback local para pruebas en Expo Go sin backend activo
    }

    const code = makeLocalCode();
    const myId = `part_${Date.now()}`;
    const localRoom: GroupRoom = {
      id: `room_${Date.now()}`,
      code,
      title: `Encuentro de ${organizerName}`,
      organizerName,
      inviteUrl: `https://safemeet.app/sala/${code}`,
      status: 'active',
      midpoint: null,
      participants: [
        {
          id: myId,
          name: organizerName,
          isOrganizer: true,
          locationMode: consentGranted ? 'gps' : 'pending',
          consentGranted,
          latitude: consentGranted ? location.latitude : null,
          longitude: consentGranted ? location.longitude : null,
          updatedAt: new Date().toISOString(),
        },
      ],
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    };

    set({
      activeRoom: localRoom,
      myParticipantId: myId,
      isLoading: false,
      lastSyncedSeconds: 0,
    });
    return localRoom;
  },

  previewRoom: async (rawCode) => {
    const code = rawCode.trim().toUpperCase();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(code)}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || 'Sala no encontrada o expirada.');
      }
      return data.room as GroupRoom;
    } catch (err) {
      clearTimeout(timeoutId);
      // Si es el mismo código local activo o código demo SAFE-4K7Q
      const current = get().activeRoom;
      if (current && current.code === code) return current;
      if (code === 'SAFE-4K7Q') {
        return {
          id: `demo_${code}`,
          code,
          title: 'Encuentro de Marco',
          organizerName: 'Marco',
          inviteUrl: `https://safemeet.app/sala/${code}`,
          status: 'active',
          midpoint: null,
          participants: [
            {
              id: 'demo_org',
              name: 'Marco',
              isOrganizer: true,
              locationMode: 'gps',
              consentGranted: true,
              latitude: -12.1211,
              longitude: -77.0293,
              updatedAt: new Date().toISOString(),
            },
          ],
          expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        };
      }
      throw new Error('Sala no encontrada o expirada');
    }
  },

  joinRoom: async ({ code, name, location, consentGranted, locationMode }) => {
    set({ isLoading: true, error: null });
    const cleanCode = code.trim().toUpperCase();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(cleanCode)}/join`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            consentGranted,
            locationMode,
            latitude: location?.latitude,
            longitude: location?.longitude,
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || 'No se pudo unir a la sala.');
      }
      set({
        activeRoom: data.room,
        myParticipantId: data.participantId,
        isLoading: false,
        lastSyncedSeconds: 0,
      });
      return data.room as GroupRoom;
    } catch {
      // Fallback demo para pruebas locales sin backend
      const preview = await get().previewRoom(cleanCode);
      const myId = `part_${Date.now()}`;
      const newParticipant: GroupParticipant = {
        id: myId,
        name,
        isOrganizer: false,
        locationMode: consentGranted || locationMode === 'manual' ? locationMode : 'pending',
        consentGranted,
        latitude: location ? location.latitude : null,
        longitude: location ? location.longitude : null,
        updatedAt: new Date().toISOString(),
      };
      const updatedRoom: GroupRoom = {
        ...preview,
        participants: [...preview.participants, newParticipant],
      };
      set({
        activeRoom: updatedRoom,
        myParticipantId: myId,
        isLoading: false,
        lastSyncedSeconds: 0,
      });
      return updatedRoom;
    }
  },

  syncRoom: async () => {
    const room = get().activeRoom;
    if (!room) return;
    set({ isSyncing: true });
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(room.code)}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.status === 404) {
        set({
          activeRoom: null,
          myParticipantId: null,
          venues: [],
          selectedVenue: null,
          isSyncing: false,
          error: 'La sala fue disuelta por el organizador.',
        });
        return;
      }
      if (res.ok) {
        const data = await res.json();
        set({
          activeRoom: data.room,
          isSyncing: false,
          lastSyncedSeconds: 0,
        });
        return;
      }
    } catch {
      // Ignorar si está en modo local
    }
    set((s) => ({
      isSyncing: false,
      lastSyncedSeconds: s.lastSyncedSeconds + 3,
    }));
  },

  calculateMidpoint: async (incidents) => {
    const room = get().activeRoom;
    if (!room) return null;
    const located = room.participants.filter(
      (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
    );
    if (located.length < 2) return null;

    set({ isLoading: true, error: null });
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(room.code)}/midpoint`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        set({
          activeRoom: { ...data.room, midpoint: data.midpoint },
          isLoading: false,
        });
        return data.midpoint as GroupMidpoint;
      }
    } catch {
      // Fallback local con algoritmo idéntico al backend usando los incidentes activos
    }

    const centroid = {
      latitude:
        located.reduce((sum, p) => sum + (p.latitude as number), 0) / located.length,
      longitude:
        located.reduce((sum, p) => sum + (p.longitude as number), 0) / located.length,
    };

    const dangerPoints = incidents.filter((inc) => inc.category === 'insecurity');
    const hasDangerAt = (pt: Coordinates) =>
      dangerPoints.some(
        (d) =>
          haversineMeters(pt, { latitude: d.latitude, longitude: d.longitude }) <= 150
      );

    let finalPoint: Coordinates = centroid;
    let adjustedForRisk = false;
    let shiftDistanceMeters = 0;

    if (hasDangerAt(centroid)) {
      const rings = [200, 320, 450];
      const bearings = [0, 45, 90, 135, 180, 225, 270, 315];
      outer: for (const dist of rings) {
        for (const deg of bearings) {
          const rad = (deg * Math.PI) / 180;
          const dLat = (dist * Math.cos(rad)) / 111320;
          const dLng =
            (dist * Math.sin(rad)) /
            (111320 * Math.cos((centroid.latitude * Math.PI) / 180));
          const candidate = {
            latitude: centroid.latitude + dLat,
            longitude: centroid.longitude + dLng,
          };
          if (!hasDangerAt(candidate)) {
            finalPoint = candidate;
            adjustedForRisk = true;
            shiftDistanceMeters = Math.round(haversineMeters(centroid, candidate));
            break outer;
          }
        }
      }
    }

    const participantEtas = located.map((p) => {
      const dist = haversineMeters(
        { latitude: p.latitude as number, longitude: p.longitude as number },
        finalPoint
      );
      return {
        participantId: p.id,
        name: p.name,
        minutes: Math.max(1, Math.round(dist / 75)),
      };
    });

    const midpoint: GroupMidpoint = {
      latitude: finalPoint.latitude,
      longitude: finalPoint.longitude,
      originalLatitude: centroid.latitude,
      originalLongitude: centroid.longitude,
      adjustedForRisk,
      shiftDistanceMeters,
      radiusMeters: 150,
      reason: adjustedForRisk
        ? `La zona inicial tenía reportes activos de inseguridad. La nueva zona está a ${shiftDistanceMeters} m.`
        : undefined,
      participantEtas,
    };

    set({
      activeRoom: { ...room, midpoint },
      isLoading: false,
    });
    return midpoint;
  },

  fetchVenues: async (category, radiusMeters, incidents) => {
    const room = get().activeRoom;
    const midpoint = room?.midpoint;
    if (!room || !midpoint) return [];

    set({
      isLoadingVenues: true,
      venueCategory: category,
      venueRadiusMeters: radiusMeters,
      selectedVenue: null,
    });

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(room.code)}/venues?category=${category}&radius=${radiusMeters}`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        const venues = (data.venues || []) as GroupVenue[];
        set({ venues, isLoadingVenues: false });
        return venues;
      }
    } catch {
      // Fallback local alrededor del punto medio calculado
    }

    const localTemplates: Record<
      VenueCategory,
      Array<{ id: string; name: string; label: string; address: string; dLat: number; dLng: number }>
    > = {
      cafe: [
        { id: 'loc_cafe_1', name: 'Café Mirabosque', label: 'Cafetería', address: 'Calle Bolognesi 245', dLat: 0.0005, dLng: -0.0006 },
        { id: 'loc_cafe_2', name: 'La Tostadora', label: 'Cafetería', address: 'Calle Schell 318', dLat: -0.0007, dLng: 0.0005 },
        { id: 'loc_cafe_3', name: 'Café Alborada', label: 'Cafetería', address: 'Av. José Larco 410', dLat: 0.0008, dLng: 0.0006 },
      ],
      restaurant: [
        { id: 'loc_rest_1', name: 'Bistró Las Terrazas', label: 'Restaurante', address: 'Av. Pardo 520', dLat: 0.0009, dLng: -0.0005 },
        { id: 'loc_rest_2', name: 'Barra Costa Verde', label: 'Restaurante', address: 'Calle Bolívar 190', dLat: -0.001, dLng: -0.0004 },
      ],
      mall: [
        { id: 'loc_mall_1', name: 'Centro Comercial El Parque', label: 'Centro comercial', address: 'Óvalo Miraflores', dLat: 0.0034, dLng: 0.0005 },
      ],
    };

    const dangerPoints = incidents.filter((inc) => inc.category === 'insecurity');
    const candidates: GroupVenue[] = localTemplates[category]
      .map((tpl) => {
        const lat = midpoint.latitude + tpl.dLat;
        const lng = midpoint.longitude + tpl.dLng;
        const distanceMeters = Math.round(
          haversineMeters(
            { latitude: midpoint.latitude, longitude: midpoint.longitude },
            { latitude: lat, longitude: lng }
          )
        );
        const isSafe = !dangerPoints.some(
          (d) =>
            haversineMeters(
              { latitude: lat, longitude: lng },
              { latitude: d.latitude, longitude: d.longitude }
            ) <= 45
        );
        return {
          id: tpl.id,
          name: tpl.name,
          category,
          categoryLabel: tpl.label,
          address: tpl.address,
          latitude: lat,
          longitude: lng,
          distanceMeters,
          isSafe,
        };
      })
      .filter((v) => v.distanceMeters <= radiusMeters && v.isSafe)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);

    set({ venues: candidates, isLoadingVenues: false });
    return candidates;
  },

  selectVenue: (venue) => set({ selectedVenue: venue }),

  confirmVenue: async (venue) => {
    const { activeRoom, myParticipantId } = get();
    if (!activeRoom) return venue;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      await fetch(
        `${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(activeRoom.code)}/confirm-venue`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ participantId: myParticipantId, venue }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);
    } catch {
      // Continuar en modo local
    }

    set({
      activeRoom: { ...activeRoom, selectedPlace: venue },
      selectedVenue: venue,
    });
    return venue;
  },

  addDemoParticipants: (center) => {
    const room = get().activeRoom;
    if (!room) return;
    const existingNames = new Set(room.participants.map((p) => p.name));
    const demos: GroupParticipant[] = [
      {
        id: 'demo_lucia',
        name: 'Lucía',
        isOrganizer: false,
        locationMode: 'gps' as const,
        consentGranted: true,
        latitude: center.latitude + 0.0024,
        longitude: center.longitude - 0.0028,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'demo_diego',
        name: 'Diego',
        isOrganizer: false,
        locationMode: 'manual' as const,
        consentGranted: true,
        latitude: center.latitude + 0.0007,
        longitude: center.longitude + 0.0031,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'demo_ana',
        name: 'Ana',
        isOrganizer: false,
        locationMode: 'gps' as const,
        consentGranted: true,
        latitude: center.latitude - 0.0014,
        longitude: center.longitude - 0.0021,
        updatedAt: new Date().toISOString(),
      },
    ].filter((d) => !existingNames.has(d.name));

    if (demos.length === 0) return;
    set({
      activeRoom: {
        ...room,
        participants: [...room.participants, ...demos],
      },
      lastSyncedSeconds: 0,
    });
  },

  setActiveRoom: (room) => set({ activeRoom: room }),

  leaveOrDissolveRoom: async () => {
    const { activeRoom, myParticipantId } = get();
    const me = activeRoom?.participants.find((p) => p.id === myParticipantId);
    const fallbackAction: 'left' | 'dissolved' =
      !me || me.isOrganizer ? 'dissolved' : 'left';

    if (activeRoom) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        await fetch(
          `${API_BASE_URL}/api/v1/rooms/${encodeURIComponent(activeRoom.code)}/leave`,
          {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ participantId: myParticipantId }),
            signal: controller.signal,
          }
        );
        clearTimeout(timeoutId);
      } catch {
        // Ignorar si está en modo local
      }
    }

    get().leaveRoom();
    return fallbackAction;
  },

  leaveRoom: () =>
    set({
      activeRoom: null,
      myParticipantId: null,
      venues: [],
      selectedVenue: null,
      isLoadingVenues: false,
      isLoading: false,
      isSyncing: false,
      error: null,
    }),
}));
