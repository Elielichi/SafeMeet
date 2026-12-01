/**
 * MapHomeScreen — Pantalla principal del mapa
 * Sprint 1: mapa vectorial, ubicación, puck, incidentes
 * Sprint 2: búsqueda de ruta, resumen de ruta, navegación, alerta de desvío (HU-1.1–1.4)
 * Sprint 3: FAB de reporte, reporte rápido, validación comunitaria (HU-2.1, 2.2, 2.4)
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  Contact,
  Crosshair,
  LogOut,
  MapPin,
  Megaphone,
  Minus,
  Navigation,
  Pencil,
  Plus,
  Search,
  Share2,
  Settings,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { useAuthStore } from '../../../store/useAuthStore';
import { useProfileStore } from '../../../store/useProfileStore';
import type { Coordinates } from '../../../store/useLocationStore';
import { hapticService } from '../../../services/hapticService';
import {
  SafeMeetMapRef,
  SafeMeetMapView,
} from '../components/SafeMeetMapView';
import { useUserLocation } from '../hooks/useUserLocation';
import type { MapIncident } from '../data/mockIncidents';

// Sprint 2 — routing
import { RouteSearchModal } from '../../routing/components/RouteSearchModal';
import { RouteSummarySheet } from '../../routing/components/RouteSummarySheet';
import { RerouteAlertModal } from '../../routing/components/RerouteAlertModal';
import { useRouteStore } from '../../../store/useRouteStore';
import {
  calculateSafeRoute,
  formatDistanceLabel,
  haversineMeters,
  PlaceSuggestion,
} from '../../routing/services/routingService';

// Sprint 3 — reporting
import { ReportFABMenu } from '../../reporting/components/ReportFABMenu';
import { QuickReportSheet } from '../../reporting/components/QuickReportSheet';
import { VoiceReportSheet } from '../../reporting/components/VoiceReportSheet';
import { IncidentValidationSheet } from '../../reporting/components/IncidentValidationSheet';
import { useReportStore } from '../../../store/useReportStore';

// Sprint 4 — emergency
import { EmergencyContactsModal } from '../../emergency/components/EmergencyContactsModal';

// Release 2 Sprint 2 — group rooms
import { useGroupStore } from '../../../store/useGroupStore';
import { GroupEntrySheet } from '../../group/components/GroupEntrySheet';
import { CreateRoomSheet } from '../../group/components/CreateRoomSheet';
import { JoinRoomSheet } from '../../group/components/JoinRoomSheet';
import { ActiveRoomOverlay } from '../../group/components/ActiveRoomOverlay';

// ─── Constantes de ruta simulada para modo navegación ─────────────────────────
const REROUTE_TIMEOUT_MS = 7000; // simula alerta 7s después de iniciar nav

export const MapHomeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<SafeMeetMapRef>(null);

  // ─── Auth & Location ───────────────────────────────────────────────────────
  const { user, logout } = useAuthStore();
  const profile = useProfileStore((state) =>
    user ? state.profiles[user.id] : undefined
  );
  const updateName = useProfileStore((state) => state.updateName);
  const addEmergencyContact = useProfileStore(
    (state) => state.addEmergencyContact
  );
  const removeEmergencyContact = useProfileStore(
    (state) => state.removeEmergencyContact
  );
  const {
    currentLocation,
    hasRealGpsFix,
    heading,
    permissionStatus,
    isTracking,
    gpsError,
    retryPermission,
    openDeviceSettings,
  } = useUserLocation();

  // ─── Report store (Sprint 1 & 3) ──────────────────────────────────────────
  const { incidents, addReport } = useReportStore();

  // ─── Route store (Sprint 2) ────────────────────────────────────────────────
  const {
    routeResult,
    destination,
    isCalculating,
    isNavigating,
    rerouteAlert,
    computeRoute,
    refreshNavigationRoute,
    startNavigation,
    stopNavigation,
    clearRoute,
    triggerRerouteAlert,
    acceptDetour,
    dismissRerouteAlert,
  } = useRouteStore();

  // ─── UI State ──────────────────────────────────────────────────────────────
  const [isMapLoading, setIsMapLoading] = useState(true);
  const [mapLoadMs, setMapLoadMs] = useState<number | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  // Modals / sheets
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showEmergencyContacts, setShowEmergencyContacts] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showFABMenu, setShowFABMenu] = useState(false);
  const [showQuickReport, setShowQuickReport] = useState(false);
  const [showVoiceReport, setShowVoiceReport] = useState(false);
  const [showGroupEntry, setShowGroupEntry] = useState(false);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showJoinRoom, setShowJoinRoom] = useState(false);
  const [showGroupMapOverlay, setShowGroupMapOverlay] = useState(false);
  const [showGroupVenues, setShowGroupVenues] = useState(false);
  const [minimizedHazard, setMinimizedHazard] = useState<string | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<MapIncident | null>(null);

  const {
    activeRoom,
    myParticipantId,
    venues: groupVenues,
    venueCategory,
    venueRadiusMeters,
    selectedVenue,
    isLoadingVenues,
    isLoading: isGroupLoading,
    lastSyncedSeconds,
    createRoom,
    syncRoom,
    calculateMidpoint,
    fetchVenues,
    selectVenue,
    confirmVenue,
    addDemoParticipants,
    leaveOrDissolveRoom,
  } = useGroupStore();

  useEffect(() => {
    if (!activeRoom) return;
    const timer = setInterval(() => {
      syncRoom();
    }, 4000);
    return () => clearInterval(timer);
  }, [activeRoom?.code, syncRoom]);

  // Toast de éxito
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Auto-centrado inicial cuando llega el primer fix real del GPS
  const hasAutoCenteredRef = useRef(false);
  useEffect(() => {
    if (!isMapLoading && hasRealGpsFix && !hasAutoCenteredRef.current) {
      hasAutoCenteredRef.current = true;
      mapRef.current?.centerOn(
        currentLocation.latitude,
        currentLocation.longitude,
        16
      );
    }
  }, [isMapLoading, hasRealGpsFix, currentLocation.latitude, currentLocation.longitude]);

  // Mostrar leyenda "Inseguridad / Estado de la vía" solo si hay >= 1 incidencia en radio de 500 m
  const hasNearbyIncident = useMemo(
    () =>
      incidents.some(
        (inc) =>
          haversineMeters(currentLocation, {
            latitude: inc.latitude,
            longitude: inc.longitude,
          }) <= 500
      ),
    [incidents, currentLocation]
  );

  // ─── Toast helper ──────────────────────────────────────────────────────────
  const showSuccess = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const handleSaveName = () => {
    const name = nameDraft.trim();
    if (!name || !user) {
      Alert.alert('Nombre no válido', 'Escribe un nombre antes de guardarlo.');
      return;
    }

    updateName(user.id, name);
    setIsEditingName(false);
    hapticService.light();
    showSuccess('Nombre guardado.');
  };

  const handleShareLocation = async () => {
    if (!hasRealGpsFix) {
      Alert.alert(
        'Ubicación no disponible',
        'Espera a que el GPS encuentre tu ubicación real antes de compartirla.'
      );
      return;
    }

    const { latitude, longitude } = currentLocation;
    const mapLink = `https://maps.google.com/?q=${latitude},${longitude}`;
    try {
      await Share.share({
        message: `Mi ubicación actual en SafeMeet: ${mapLink}`,
      });
    } catch {
      Alert.alert(
        'No se pudo compartir',
        'Intenta nuevamente cuando tu dispositivo tenga disponible el menú para compartir.'
      );
    }
  };

  // ─── Destino seleccionado en búsqueda (antes de calcular) ─────────────────
  const [pendingDestination, setPendingDestination] =
    useState<PlaceSuggestion | null>(null);

  // ─── Reroute alert timer & recálculo dinámico al caminar (HU-1.3 / HU-1.5) ──
  const rerouteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNavCalcRef = useRef<{ coords: Coordinates; at: number } | null>(null);
  const isRefreshingNavRef = useRef(false);

  useEffect(() => {
    if (!isNavigating || !destination) {
      lastNavCalcRef.current = null;
      return;
    }

    const now = Date.now();
    const last = lastNavCalcRef.current;
    if (!last) {
      lastNavCalcRef.current = { coords: currentLocation, at: now };
      return;
    }

    const movedMeters = haversineMeters(last.coords, currentLocation);
    const elapsedMs = now - last.at;
    if (movedMeters >= 20 && elapsedMs >= 4000 && !isRefreshingNavRef.current) {
      lastNavCalcRef.current = { coords: currentLocation, at: now };
      isRefreshingNavRef.current = true;
      refreshNavigationRoute(currentLocation).finally(() => {
        isRefreshingNavRef.current = false;
      });
    }
  }, [
    isNavigating,
    destination,
    currentLocation.latitude,
    currentLocation.longitude,
    refreshNavigationRoute,
  ]);

  useEffect(() => {
    if (isNavigating) {
      rerouteTimerRef.current = setTimeout(() => {
        triggerRerouteAlert({
          id: `rr_${Date.now()}`,
          title: 'Robo reportado',
          distanceMeters: 85,
          extraMinutes: 2,
          reportedAgo: 'hace 1 min',
        });
      }, REROUTE_TIMEOUT_MS);
    } else {
      if (rerouteTimerRef.current) {
        clearTimeout(rerouteTimerRef.current);
        rerouteTimerRef.current = null;
      }
    }
    return () => {
      if (rerouteTimerRef.current) clearTimeout(rerouteTimerRef.current);
    };
  }, [isNavigating, triggerRerouteAlert]);

  // ─── Acciones de mapa ──────────────────────────────────────────────────────
  const handleCenterOnUser = () => {
    hapticService.light();
    mapRef.current?.centerOn(
      currentLocation.latitude,
      currentLocation.longitude,
      16
    );
  };

  // ─── Calcular ruta ─────────────────────────────────────────────────────────
  const handleCalculateRoute = async (dest: PlaceSuggestion) => {
    try {
      const result = await computeRoute(currentLocation, dest);
      setShowSearch(false);
      if (result.safeCoordinates.length > 1) {
        setTimeout(() => {
          mapRef.current?.fitCoordinates(result.safeCoordinates);
        }, 400);
      }
      hapticService.success();
    } catch (error) {
      Alert.alert(
        'No se pudo calcular la ruta',
        error instanceof Error
          ? error.message
          : 'Ocurrió un error inesperado al solicitar la ruta.'
      );
    }
  };

  // ─── La hoja resumen se muestra cuando hay ruta pero no navegando ──────────
  const showSummarySheet = Boolean(routeResult) && !isNavigating;

  // ─── La hoja de navegación se muestra cuando isNavigating === true ─────────
  // rightControls sube si hay hoja visible
  const isGroupMode = Boolean(activeRoom) && showGroupMapOverlay;
  const rightControlsBottom = isGroupMode
    ? insets.bottom + 260
    : isNavigating
    ? insets.bottom + 160
    : showSummarySheet
    ? insets.bottom + 230
    : insets.bottom + 104;

  return (
    <View style={styles.container}>
      {/* ── Vector Map ── */}
      <SafeMeetMapView
        ref={mapRef}
        userLocation={currentLocation}
        heading={heading}
        incidents={incidents}
        routeResult={routeResult}
        destination={
          destination
            ? { latitude: destination.latitude, longitude: destination.longitude }
            : null
        }
        groupParticipants={isGroupMode && activeRoom ? activeRoom.participants : []}
        groupMidpoint={isGroupMode && activeRoom ? activeRoom.midpoint : null}
        groupVenues={isGroupMode && showGroupVenues ? groupVenues : []}
        selectedVenueId={selectedVenue?.id ?? null}
        onMapReady={(ms) => {
          setIsMapLoading(false);
          setMapLoadMs(ms);
        }}
        onMapError={(msg) => {
          setIsMapLoading(false);
          setMapError(msg);
        }}
        onSelectIncident={(inc) => {
          hapticService.light();
          setSelectedIncident(inc);
        }}
      />

      {/* ── Map Loading Overlay ── */}
      {isMapLoading ? (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={colors.accent500} />
            <Text style={styles.loadingText}>Cargando mapa vectorial...</Text>
          </View>
        </View>
      ) : null}

      {/* ════════════════════════════════════════════════════
          TOP OVERLAY — búsqueda + badges + alertas GPS
      ════════════════════════════════════════════════════ */}
      <View
        style={[styles.topOverlay, { paddingTop: insets.top + 10 }]}
        pointerEvents="box-none"
      >
        {/* ── Banner de navegación activa (HU-1.4) ── */}
        {isGroupMode ? null : isNavigating && routeResult?.nextInstruction ? (
          <Pressable
            onPress={() => {
              hapticService.light();
              mapRef.current?.centerOn(
                currentLocation.latitude,
                currentLocation.longitude,
                17
              );
            }}
            style={styles.navBanner}
          >
            <View style={styles.navBannerIcon}>
              <ArrowRight size={20} color={colors.textInverse} strokeWidth={2.5} />
            </View>
            <View style={styles.navBannerText}>
              <Text style={styles.navBannerDistance}>
                {routeResult.nextInstruction.distanceMeters} m
              </Text>
              <Text style={styles.navBannerInstruction} numberOfLines={1}>
                {routeResult.nextInstruction.text}
              </Text>
            </View>
            <View style={styles.navEtaChip}>
              <Navigation size={12} color={colors.brand500} />
              <Text style={styles.navEtaText}>
                {routeResult.estimatedMinutes} min
              </Text>
            </View>
          </Pressable>
        ) : (
          /* ── Search Pill (si no está navegando) ── */
          <Pressable
            onPress={() => {
              hapticService.light();
              setShowSearch(true);
            }}
            style={styles.searchPill}
          >
            <Search size={20} color={colors.textMuted} />
            <Text style={styles.searchPlaceholder}>
              {destination ? destination.name : '¿A dónde vas?'}
            </Text>
            <Pressable
              onPress={() => {
                hapticService.light();
                setIsEditingName(false);
                setShowProfileModal(true);
              }}
              style={styles.profileButton}
              hitSlop={8}
              accessibilityLabel="Perfil de usuario"
            >
              <UserIcon size={18} color={colors.textPrimary} />
            </Pressable>
          </Pressable>
        )}

        {/* ── Active Reports Badge ── */}
        {!isNavigating && !isGroupMode && !showSummarySheet ? (
          <View style={styles.reportsBadge}>
            <AlertTriangle size={14} color={colors.textPrimary} />
            <Text style={styles.reportsBadgeText}>
              {incidents.length} reportes activos en esta zona
            </Text>
          </View>
        ) : null}

        {/* ── Insignia minimizada de advertencia en ruta (HU-1.3) ── */}
        {isNavigating && minimizedHazard && !rerouteAlert ? (
          <Pressable
            onPress={() => {
              hapticService.light();
              triggerRerouteAlert({
                id: `rr_reopen_${Date.now()}`,
                title: minimizedHazard,
                distanceMeters: 85,
                extraMinutes: 2,
                reportedAgo: 'en tu ruta',
              });
              setMinimizedHazard(null);
            }}
            style={styles.reportsBadge}
          >
            <AlertTriangle size={14} color={colors.textPrimary} />
            <Text style={styles.reportsBadgeText}>
              Precaución: {minimizedHazard}
            </Text>
          </Pressable>
        ) : null}

        {/* ── GPS Permission / Error ── */}
        {gpsError || permissionStatus === 'denied' ? (
          <View style={styles.gpsAlertCard}>
            <View style={styles.gpsAlertHeader}>
              <MapPin size={16} color={colors.accent500} />
              <Text style={styles.gpsAlertText}>
                {gpsError ||
                  'Habilita el permiso de ubicación para rastrear tu desplazamiento.'}
              </Text>
            </View>
            <View style={styles.gpsAlertActions}>
              <Pressable onPress={retryPermission} style={styles.gpsRetryBtn}>
                <Text style={styles.gpsRetryText}>Reintentar</Text>
              </Pressable>
              <Pressable onPress={openDeviceSettings} style={styles.gpsSettingsBtn}>
                <Settings size={13} color={colors.textSecondary} />
                <Text style={styles.gpsSettingsText}>Ajustes</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* ── Tile / Network Error ── */}
        {mapError ? (
          <View style={styles.mapErrorCard}>
            <Text style={styles.mapErrorText}>{mapError}</Text>
          </View>
        ) : null}

        {/* ── Success Toast ── */}
        {successToast ? (
          <View style={styles.successToast}>
            <CheckCircle2 size={15} color={colors.safe} />
            <Text style={styles.successToastText}>{successToast}</Text>
          </View>
        ) : null}
      </View>

      {/* ════════════════════════════════════════════════════
          RIGHT CONTROLS — zoom + centrar
      ════════════════════════════════════════════════════ */}
      <View
        style={[styles.rightControls, { bottom: rightControlsBottom }]}
        pointerEvents="box-none"
      >
        <View style={styles.zoomGroup}>
          <Pressable
            onPress={() => { hapticService.light(); mapRef.current?.zoomIn(); }}
            style={styles.zoomBtn}
            accessibilityLabel="Acercar mapa"
          >
            <Plus size={20} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.zoomDivider} />
          <Pressable
            onPress={() => { hapticService.light(); mapRef.current?.zoomOut(); }}
            style={styles.zoomBtn}
            accessibilityLabel="Alejar mapa"
          >
            <Minus size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        <Pressable
          onPress={handleCenterOnUser}
          style={styles.centerBtn}
          accessibilityLabel="Centrar en mi ubicación"
        >
          <Crosshair size={20} color={colors.accent500} />
        </Pressable>
      </View>

      {/* ════════════════════════════════════════════════════
          ROUTE SUMMARY SHEET — Sprint 2 (HU-1.2)
          Visible cuando hay ruta calculada y NO navegando
      ════════════════════════════════════════════════════ */}
      {showSummarySheet && routeResult ? (
        <RouteSummarySheet
          route={routeResult}
          onStartNavigation={() => {
            hapticService.success();
            startNavigation();
          }}
          onCancel={() => {
            clearRoute();
            setPendingDestination(null);
          }}
        />
      ) : null}

      {/* ════════════════════════════════════════════════════
          NAV BOTTOM STRIP — Sprint 2 (HU-1.4)
          Barra inferior durante navegación activa
      ════════════════════════════════════════════════════ */}
      {isNavigating && routeResult ? (
        <View style={[styles.navBottomStrip, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.navStripLeft}>
            <Text style={styles.navStripEta}>
              {routeResult.estimatedMinutes <= 0
                ? 'Llegaste'
                : `${routeResult.estimatedMinutes} min`}
            </Text>
            <Text style={styles.navStripDist}>
              {formatDistanceLabel(routeResult.distanceMeters)} · a pie
            </Text>
          </View>
          <Pressable
            onPress={() => {
              hapticService.light();
              stopNavigation();
              clearRoute();
            }}
            style={styles.stopNavBtn}
            accessibilityLabel="Finalizar navegación"
          >
            <X size={16} color={colors.textPrimary} />
            <Text style={styles.stopNavText}>Finalizar</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ════════════════════════════════════════════════════
          BOTTOM OVERLAY — leyenda + FAB
          Se oculta durante navegación para dar espacio a la barra
      ════════════════════════════════════════════════════ */}
      {!isNavigating && !isGroupMode && !showSummarySheet ? (
        <View
          style={[styles.bottomOverlay, { paddingBottom: insets.bottom + 14 }]}
          pointerEvents="box-none"
        >
          <View style={styles.bottomLeft}>
            {hasNearbyIncident ? (
              <View style={styles.legendPill}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.danger }]} />
                  <Text style={styles.legendText}>Inseguridad</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: colors.accent500 }]} />
                  <Text style={styles.legendText}>Estado de la vía</Text>
                </View>
              </View>
            ) : null}
            <Text style={styles.attribution}>© OpenStreetMap · OpenFreeMap</Text>
          </View>

          <View style={styles.bottomRightActions}>
            {/* Píldora Sala Grupal (Release 2 Sprint 2) */}
            <Pressable
              onPress={() => {
                hapticService.light();
                if (activeRoom) {
                  setShowGroupMapOverlay(true);
                } else {
                  setShowGroupEntry(true);
                }
              }}
              style={({ pressed }) => [
                styles.groupPillBtn,
                pressed && { opacity: 0.88 },
              ]}
              accessibilityLabel="Abrir sala grupal"
            >
              <Users size={18} color={colors.accent500} />
              <Text style={styles.groupPillText}>
                {activeRoom ? `Sala ${activeRoom.code}` : 'Sala grupal'}
              </Text>
            </Pressable>

            {/* FAB de reportar — abre ReportFABMenu (Sprint 3 HU-2.1) */}
            <Pressable
              onPress={() => {
                hapticService.medium();
                setShowFABMenu(true);
              }}
              style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
              accessibilityLabel="Reportar incidente"
            >
              <Megaphone size={26} color={colors.textInverse} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Release 2 Sprint 2 — Active Room Overlay */}
      {isGroupMode && activeRoom ? (
        <ActiveRoomOverlay
          room={activeRoom}
          myParticipantId={myParticipantId}
          lastSyncedSeconds={lastSyncedSeconds}
          isCalculatingMidpoint={isGroupLoading}
          showVenuesView={showGroupVenues}
          venues={groupVenues}
          venueCategory={venueCategory}
          venueRadiusMeters={venueRadiusMeters}
          selectedVenue={selectedVenue}
          isLoadingVenues={isLoadingVenues}
          onMinimize={() => {
            setShowGroupVenues(false);
            setShowGroupMapOverlay(false);
          }}
          onLeave={async () => {
            const action = await leaveOrDissolveRoom();
            setShowGroupVenues(false);
            setShowGroupMapOverlay(false);
            showSuccess(
              action === 'dissolved'
                ? 'Sala grupal disuelta'
                : 'Saliste de la sala grupal'
            );
          }}
          onSimulateGroup={() => {
            addDemoParticipants(currentLocation);
            showSuccess('Integrantes de prueba conectados a la sala');
          }}
          onCalculateMidpoint={async () => {
            setShowGroupVenues(false);
            const mp = await calculateMidpoint(incidents);
            if (mp) {
              mapRef.current?.centerOn(mp.latitude, mp.longitude, 16);
              showSuccess(
                mp.adjustedForRisk
                  ? 'Punto medio reubicado a zona segura'
                  : 'Punto medio equitativo calculado'
              );
            }
          }}
          onExploreVenues={async () => {
            setShowGroupVenues(true);
            await fetchVenues('cafe', 500, incidents);
          }}
          onChangeVenueCategory={async (cat) => {
            await fetchVenues(cat, venueRadiusMeters, incidents);
          }}
          onExpandVenueRadius={async (nextRadius) => {
            await fetchVenues(venueCategory, nextRadius, incidents);
          }}
          onSelectVenue={(v) => selectVenue(v)}
          onConfirmVenue={async (venue) => {
            await confirmVenue(venue);
            const destPlace: PlaceSuggestion = {
              id: venue.id,
              name: venue.name,
              subtitle: venue.address,
              latitude: venue.latitude,
              longitude: venue.longitude,
            };
            setPendingDestination(destPlace);
            setShowGroupVenues(false);
            setShowGroupMapOverlay(false);
            try {
              const route = await computeRoute(currentLocation, destPlace);
              if (route.safeCoordinates.length > 1) {
                setTimeout(() => mapRef.current?.fitCoordinates(route.safeCoordinates), 400);
              }
            } catch {
              const fallback = calculateSafeRoute(
                currentLocation,
                { latitude: venue.latitude, longitude: venue.longitude },
                incidents
              );
              useRouteStore.setState({
                origin: currentLocation,
                destination: destPlace,
                routeResult: fallback,
                isCalculating: false,
              });
              setTimeout(() => mapRef.current?.fitCoordinates(fallback.safeCoordinates), 400);
            }
            showSuccess(`Encuentro confirmado en ${venue.name}`);
          }}
        />
      ) : null}

      {/* ════════════════════════════════════════════════════
          REROUTE ALERT — Sprint 2 (HU-1.3)
      ════════════════════════════════════════════════════ */}
      {rerouteAlert ? (
        <RerouteAlertModal
          alert={rerouteAlert}
          onAcceptDetour={() => {
            setMinimizedHazard(null);
            acceptDetour();
            showSuccess('Desvío seguro activado');
          }}
          onKeepRoute={() => {
            setMinimizedHazard(rerouteAlert.title);
            dismissRerouteAlert();
          }}
        />
      ) : null}

      {/* ════════════════════════════════════════════════════
          MODALS Sprint 2 & 3
      ════════════════════════════════════════════════════ */}

      {/* Sprint 2 — Route Search (HU-1.1) */}
      <RouteSearchModal
        visible={showSearch}
        userLocation={currentLocation}
        initialDestination={pendingDestination}
        isCalculating={isCalculating}
        onClose={() => setShowSearch(false)}
        onSelectDestination={(place) => setPendingDestination(place)}
        onCalculateRoute={(dest) => {
          setPendingDestination(dest);
          handleCalculateRoute(dest);
        }}
      />

      {/* Sprint 3 — FAB Menu (HU-2.1) */}
      <ReportFABMenu
        visible={showFABMenu}
        onClose={() => setShowFABMenu(false)}
        onQuickReport={() => setShowQuickReport(true)}
        onVoiceReport={() => setShowVoiceReport(true)}
      />

      {/* Release 2 Sprint 2 — Group Entry, Create Room & Join Room */}
      <GroupEntrySheet
        visible={showGroupEntry}
        onClose={() => setShowGroupEntry(false)}
        onCreateRoom={async () => {
          await createRoom({
            organizerName: profile?.name || user?.name || 'Organizador',
            location: currentLocation,
            consentGranted: true,
          });
          setShowCreateRoom(true);
        }}
        onJoinRoom={() => setShowJoinRoom(true)}
      />

      <CreateRoomSheet
        visible={showCreateRoom}
        room={activeRoom}
        onClose={() => setShowCreateRoom(false)}
        onGoToMap={() => {
          setShowCreateRoom(false);
          setShowGroupMapOverlay(true);
        }}
        onCopied={() => showSuccess('Código de invitación listo para compartir')}
      />

      <JoinRoomSheet
        visible={showJoinRoom}
        userName={profile?.name || user?.name || 'Peatón'}
        userLocation={currentLocation}
        onClose={() => setShowJoinRoom(false)}
        onJoined={() => {
          setShowJoinRoom(false);
          setShowGroupMapOverlay(true);
          showSuccess('Te uniste a la sala grupal');
        }}
      />

      {/* Release 2 Sprint 1 — Voice Report Sheet (HU-2.3) */}
      <VoiceReportSheet
        visible={showVoiceReport}
        userLocation={currentLocation}
        currentStreet={undefined}
        onClose={() => setShowVoiceReport(false)}
        onSuccess={() => {
          showSuccess('¡Nota de voz enviada al mapa! 🎙️');
        }}
      />

      {/* Sprint 3 — Quick Report Sheet (HU-2.2) */}
      <QuickReportSheet
        visible={showQuickReport}
        userLocation={currentLocation}
        currentStreet={undefined}
        onClose={() => setShowQuickReport(false)}
        onSuccess={() => {
          showSuccess('¡Reporte enviado! Gracias por ayudar a la comunidad 🗺️');
        }}
      />

      {/* Sprint 3 — Incident Validation Sheet (HU-2.4) */}
      <IncidentValidationSheet
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
        onValidated={(action, removed) => {
          if (action === 'confirm') {
            showSuccess('Gracias por confirmar el reporte ✓');
          } else {
            showSuccess(removed ? 'Reporte eliminado del mapa' : 'Gracias por tu respuesta');
          }
        }}
      />

      {/* ════════════════════════════════════════════════════
          PROFILE MODAL
      ════════════════════════════════════════════════════ */}
      <Modal
        visible={showProfileModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProfileModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowProfileModal(false)}
        >
          <Pressable style={styles.profileSheet} onPress={() => {}}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.profileHeader}>
                <Image
                  source={require('../../../../assets/logoSafeMeet.png')}
                  style={styles.profileLogo}
                  resizeMode="contain"
                />
                <View style={styles.profileInfo}>
                  <Text style={styles.profileTitle}>
                    {profile?.name || user?.name || 'Cuenta Peatón'}
                  </Text>
                  <Text style={styles.profileUser}>{user?.identifier}</Text>
                </View>
                <Pressable
                  onPress={() => setShowProfileModal(false)}
                  hitSlop={10}
                  accessibilityLabel="Cerrar perfil"
                >
                  <X size={20} color={colors.textMuted} />
                </Pressable>
              </View>

              <View style={styles.profileContent}>
                <Text style={styles.sectionLabel}>Tu nombre</Text>
                {isEditingName ? (
                  <View style={styles.editNameRow}>
                    <TextInput
                      value={nameDraft}
                      onChangeText={setNameDraft}
                      placeholder="Escribe tu nombre"
                      placeholderTextColor={colors.textMuted}
                      maxLength={60}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={handleSaveName}
                      style={[styles.profileInput, styles.nameInput]}
                    />
                    <Pressable
                      onPress={handleSaveName}
                      style={styles.saveNameBtn}
                      accessibilityLabel="Guardar nombre"
                    >
                      <CheckCircle2 size={20} color={colors.safe} />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.nameDisplayRow}>
                    <Text style={styles.nameDisplay}>
                      {profile?.name || user?.name || 'Cuenta Peatón'}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setNameDraft(profile?.name || user?.name || '');
                        setIsEditingName(true);
                      }}
                      style={styles.changeNameBtn}
                    >
                      <Pencil size={15} color={colors.accent500} />
                      <Text style={styles.changeNameText}>Cambiar</Text>
                    </Pressable>
                  </View>
                )}

                <View style={styles.statusRow}>
                  <ShieldCheck size={16} color={colors.safe} />
                  <Text style={styles.statusText}>
                    GPS:{' '}
                    {isTracking
                      ? hasRealGpsFix
                        ? 'Rastreo activo en tiempo real'
                        : 'Buscando señal satelital...'
                      : 'Inactivo'}
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    hapticService.light();
                    setIsEditingName(false);
                    setShowProfileModal(false);
                    setTimeout(() => setShowEmergencyContacts(true), 180);
                  }}
                  style={styles.profileAction}
                >
                  <Contact size={19} color={colors.textPrimary} />
                  <Text style={styles.profileActionText}>
                    Gestionar contactos de emergencia
                  </Text>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Pressable>

                <Pressable
                  onPress={handleShareLocation}
                  style={styles.profileAction}
                >
                  <Share2 size={19} color={colors.textPrimary} />
                  <Text style={styles.profileActionText}>
                    Compartir ubicación
                  </Text>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Pressable>

                {mapLoadMs !== null ? (
                  <Text style={styles.metricText}>
                    Mapa cargó en {mapLoadMs} ms · {incidents.length} incidentes activos
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => {
                    setShowProfileModal(false);
                    hapticService.light();
                    logout();
                  }}
                  style={styles.logoutBtn}
                >
                  <LogOut size={18} color="#FF7A52" />
                  <Text style={styles.logoutBtnText}>Cerrar sesión</Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Sprint 4 — Contactos de Emergencia (HU-4.3) */}
      <EmergencyContactsModal
        visible={showEmergencyContacts}
        contacts={profile?.emergencyContacts ?? []}
        userLocation={currentLocation}
        hasRealGpsFix={hasRealGpsFix}
        destination={destination}
        onClose={() => setShowEmergencyContacts(false)}
        onAddContact={(contact) => {
          if (user) {
            addEmergencyContact(user.id, contact);
            showSuccess(`Contacto ${contact.name} guardado`);
          }
        }}
        onRemoveContact={(contactId) => {
          if (user) {
            removeEmergencyContact(user.id, contactId);
          }
        }}
        onRouteSent={(contactName) => {
          showSuccess(`Ruta compartida con ${contactName}`);
        }}
      />
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  // Loading
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingCard: {
    alignItems: 'center',
    gap: 14,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  // Top overlay
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    gap: 10,
  },
  // Navigation banner (HU-1.4)
  navBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    backgroundColor: colors.brand500,
    borderRadius: radii.xl,
    paddingLeft: 10,
    paddingRight: 14,
    gap: 12,
    shadowColor: colors.brand500,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  navBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBannerText: {
    flex: 1,
  },
  navBannerDistance: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 22,
  },
  navBannerInstruction: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12,
    fontWeight: '500',
  },
  navEtaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bgBase,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  navEtaText: {
    color: colors.brand500,
    fontSize: 12,
    fontWeight: '800',
  },
  // Search pill
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    backgroundColor: 'rgba(36, 22, 52, 0.94)',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingLeft: 18,
    paddingRight: 8,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  searchPlaceholder: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  profileButton: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    backgroundColor: colors.brand500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Reports badge
  reportsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    backgroundColor: colors.danger,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.full,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  reportsBadgeText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  // GPS alert
  gpsAlertCard: {
    backgroundColor: 'rgba(36, 22, 52, 0.96)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.accent500,
    padding: 12,
    gap: 10,
  },
  gpsAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gpsAlertText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12,
    lineHeight: 17,
  },
  gpsAlertActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  gpsRetryBtn: {
    backgroundColor: colors.accent500,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  gpsRetryText: {
    color: colors.textInverse,
    fontSize: 12,
    fontWeight: '700',
  },
  gpsSettingsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
  },
  gpsSettingsText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  // Map error
  mapErrorCard: {
    backgroundColor: 'rgba(204, 65, 19, 0.9)',
    borderRadius: radii.md,
    padding: 10,
  },
  mapErrorText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  // Success toast
  successToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(55, 34, 72, 0.96)',
    borderWidth: 1,
    borderColor: colors.safe,
    borderRadius: radii.full,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  successToastText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  // Right controls
  rightControls: {
    position: 'absolute',
    right: 16,
    gap: 12,
    alignItems: 'center',
  },
  zoomGroup: {
    backgroundColor: 'rgba(36, 22, 52, 0.94)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    overflow: 'hidden',
  },
  zoomBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomDivider: {
    height: 1,
    backgroundColor: colors.bgBorder,
  },
  centerBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(36, 22, 52, 0.94)',
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Bottom overlay
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  bottomLeft: {
    gap: 6,
  },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(36, 22, 52, 0.94)',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: radii.full,
  },
  legendText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  attribution: {
    color: colors.textMuted,
    fontSize: 10,
    paddingLeft: 4,
  },
  bottomRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  groupPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: 'rgba(36, 22, 52, 0.96)',
    borderWidth: 1.5,
    borderColor: colors.brand500,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  groupPillText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  // FAB
  fab: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: colors.accent500,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent500,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  fabPressed: {
    backgroundColor: colors.accent600,
    transform: [{ scale: 0.96 }],
  },
  // Nav bottom strip (HU-1.4)
  navBottomStrip: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderColor: colors.bgBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  navStripLeft: {
    gap: 2,
  },
  navStripEta: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
  },
  navStripDist: {
    color: colors.textMuted,
    fontSize: 13,
  },
  stopNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: radii.lg,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
  },
  stopNavText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  // Profile modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 6, 18, 0.68)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  profileSheet: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 20,
    marginBottom: 16,
    maxHeight: '85%',
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  profileLogo: {
    width: 38,
    height: 38,
  },
  profileInfo: {
    flex: 1,
  },
  profileTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  profileUser: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  profileContent: {
    gap: 14,
    paddingBottom: 4,
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  nameDisplayRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  nameDisplay: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  changeNameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  changeNameText: {
    color: colors.accent500,
    fontSize: 13,
    fontWeight: '700',
  },
  editNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileInput: {
    minHeight: 46,
    color: colors.textPrimary,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    borderRadius: radii.md,
    paddingHorizontal: 13,
    fontSize: 14,
  },
  nameInput: {
    flex: 1,
  },
  saveNameBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    backgroundColor: colors.bgInput,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bgInput,
    padding: 12,
    borderRadius: radii.md,
  },
  statusText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  profileAction: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
  },
  profileActionText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  metricText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: 'rgba(204, 65, 19, 0.14)',
    borderWidth: 1,
    borderColor: colors.danger,
  },
  logoutBtnText: {
    color: '#FF7A52',
    fontSize: 14,
    fontWeight: '700',
  },
});
