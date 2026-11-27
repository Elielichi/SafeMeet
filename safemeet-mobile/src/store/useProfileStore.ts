import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation?: string;
}

interface UserProfile {
  name: string;
  emergencyContacts: EmergencyContact[];
}

interface ProfileState {
  profiles: Record<string, UserProfile>;
  updateName: (userId: string, name: string) => void;
  addEmergencyContact: (userId: string, contact: EmergencyContact) => void;
  removeEmergencyContact: (userId: string, contactId: string) => void;
}

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      profiles: {},

      updateName: (userId, name) =>
        set((state) => ({
          profiles: {
            ...state.profiles,
            [userId]: {
              name,
              emergencyContacts:
                state.profiles[userId]?.emergencyContacts ?? [],
            },
          },
        })),

      addEmergencyContact: (userId, contact) =>
        set((state) => ({
          profiles: {
            ...state.profiles,
            [userId]: {
              name: state.profiles[userId]?.name ?? '',
              emergencyContacts: [
                ...(state.profiles[userId]?.emergencyContacts ?? []),
                contact,
              ],
            },
          },
        })),

      removeEmergencyContact: (userId, contactId) =>
        set((state) => {
          const profile = state.profiles[userId];
          if (!profile) return state;

          return {
            profiles: {
              ...state.profiles,
              [userId]: {
                ...profile,
                emergencyContacts: profile.emergencyContacts.filter(
                  (contact) => contact.id !== contactId
                ),
              },
            },
          };
        }),
    }),
    {
      name: 'safemeet-user-profiles',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ profiles: state.profiles }),
    }
  )
);
