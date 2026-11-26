import { useCallback, useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { Linking } from 'react-native';
import { useLocationStore } from '../../../store/useLocationStore';

export function useUserLocation() {
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const headingSubRef = useRef<Location.LocationSubscription | null>(null);

  const {
    currentLocation,
    hasRealGpsFix,
    heading,
    permissionStatus,
    isTracking,
    gpsError,
    setLocation,
    setHeading,
    setPermissionStatus,
    setTracking,
    setGpsError,
  } = useLocationStore();

  const stopTracking = useCallback(() => {
    locationSubRef.current?.remove();
    locationSubRef.current = null;
    headingSubRef.current?.remove();
    headingSubRef.current = null;
    setTracking(false);
  }, [setTracking]);

  const startTracking = useCallback(async () => {
    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setGpsError(
          'El GPS del dispositivo está desactivado. Actívalo para rastrear tu ruta.'
        );
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionStatus('denied');
        setGpsError(
          'Permiso de ubicación denegado. Habilita el GPS para ver tu posición en tiempo real.'
        );
        setTracking(false);
        return false;
      }

      setPermissionStatus('granted');
      setGpsError(null);
      setTracking(true);

      // Obtener posición inicial rápida si está disponible
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) {
        setLocation(
          {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
          },
          lastKnown.coords.accuracy
        );
      }

      // Rastreo continuo de alta precisión para desplazamiento peatonal (HU-1.4)
      locationSubRef.current?.remove();
      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 3, // actualizar cada 3 metros de caminata
          timeInterval: 2000,
        },
        (loc) => {
          setLocation(
            {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            },
            loc.coords.accuracy
          );
        }
      );

      // Rastreo de orientación / brújula
      headingSubRef.current?.remove();
      headingSubRef.current = await Location.watchHeadingAsync((head) => {
        const deg = head.trueHeading >= 0 ? head.trueHeading : head.magHeading;
        if (typeof deg === 'number' && !Number.isNaN(deg)) {
          setHeading(deg);
        }
      });

      return true;
    } catch {
      setGpsError('No se pudo iniciar el servicio de ubicación.');
      setTracking(false);
      return false;
    }
  }, [setGpsError, setHeading, setLocation, setPermissionStatus, setTracking]);

  useEffect(() => {
    startTracking();
    return () => {
      stopTracking();
    };
  }, [startTracking, stopTracking]);

  const openDeviceSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  return {
    currentLocation,
    hasRealGpsFix,
    heading,
    permissionStatus,
    isTracking,
    gpsError,
    retryPermission: startTracking,
    openDeviceSettings,
  };
}
