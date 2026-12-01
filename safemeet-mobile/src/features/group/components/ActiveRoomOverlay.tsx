/**
 * ActiveRoomOverlay — HU-3.1 a HU-3.5 (Release 2 Sprints 2, 3 y 4)
 * Panel inferior grupal que cubre:
 * 1) Lista de integrantes + "Hallar punto medio"
 * 2) Resultado de punto medio o aviso de reubicación por riesgo
 * 3) Filtrado de locales públicos en zona segura (Cafeterías, Restaurantes, Centros comerciales)
 *    + estado vacío con "Ampliar radio a 500 m / 1 km" y "Cambiar categoría"
 * 4) Selección y confirmación del punto de encuentro por el organizador
 */
import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  Clock,
  Crown,
  Footprints,
  LogOut,
  MapPin,
  RefreshCw,
  Share2,
  ShieldCheck,
  Store,
  Target,
  Trash2,
  UserPlus,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';
import type {
  GroupRoom,
  GroupVenue,
  VenueCategory,
} from '../../../store/useGroupStore';

interface ActiveRoomOverlayProps {
  room: GroupRoom;
  myParticipantId: string | null;
  lastSyncedSeconds: number;
  isCalculatingMidpoint: boolean;
  showVenuesView: boolean;
  venues: GroupVenue[];
  venueCategory: VenueCategory;
  venueRadiusMeters: number;
  selectedVenue: GroupVenue | null;
  isLoadingVenues: boolean;
  onLeave: () => void;
  onMinimize?: () => void;
  onSimulateGroup: () => void;
  onCalculateMidpoint: () => void;
  onExploreVenues: () => void;
  onChangeVenueCategory: (cat: VenueCategory) => void;
  onExpandVenueRadius: (radius: number) => void;
  onSelectVenue: (venue: GroupVenue | null) => void;
  onConfirmVenue: (venue: GroupVenue) => void;
}

const AVATAR_COLORS = ['#127475', '#D3D949', '#A7D49B', '#B8A8C9'];

const CATEGORY_TABS: Array<{ id: VenueCategory; label: string }> = [
  { id: 'cafe', label: 'Cafeterías' },
  { id: 'restaurant', label: 'Restaurantes' },
  { id: 'mall', label: 'Centros comerciales' },
];

export const ActiveRoomOverlay: React.FC<ActiveRoomOverlayProps> = ({
  room,
  myParticipantId,
  lastSyncedSeconds,
  isCalculatingMidpoint,
  showVenuesView,
  venues,
  venueCategory,
  venueRadiusMeters,
  selectedVenue,
  isLoadingVenues,
  onLeave,
  onMinimize,
  onSimulateGroup,
  onCalculateMidpoint,
  onExploreVenues,
  onChangeVenueCategory,
  onExpandVenueRadius,
  onSelectVenue,
  onConfirmVenue,
}) => {
  const insets = useSafeAreaInsets();
  const locatedCount = room.participants.filter(
    (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
  ).length;
  const canCalculateMidpoint = locatedCount >= 2;
  const midpoint = room.midpoint;
  const me = room.participants.find((p) => p.id === myParticipantId);
  const amOrganizer = me ? me.isOrganizer : true;

  const handleInviteMore = async () => {
    hapticService.light();
    try {
      await Share.share({
        message: `Únete a ${room.title} en SafeMeet con el código ${room.code}: ${room.inviteUrl}`,
      });
    } catch {
      // Ignore cancel
    }
  };

  const handleConfirmLeaveOrDissolve = () => {
    hapticService.medium();
    Alert.alert(
      amOrganizer ? 'Disolver sala grupal' : 'Salir de la sala',
      amOrganizer
        ? 'Se cerrará la sala para todos los integrantes y se eliminarán las ubicaciones temporales.'
        : 'Dejarás de compartir tu ubicación con esta sala.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: amOrganizer ? 'Disolver sala' : 'Salir',
          style: 'destructive',
          onPress: onLeave,
        },
      ]
    );
  };

  const nextRadius = venueRadiusMeters < 500 ? 500 : 1000;

  return (
    <>
      {/* Banner superior de Sala Activa */}
      <View
        style={[styles.topBannerWrap, { top: insets.top + 10 }]}
        pointerEvents="box-none"
      >
        <View style={styles.topBanner}>
          <Pressable
            onPress={() => {
              hapticService.light();
              if (selectedVenue) {
                onSelectVenue(null);
              } else if (onMinimize) {
                onMinimize();
              } else {
                handleConfirmLeaveOrDissolve();
              }
            }}
            hitSlop={10}
            style={styles.backBtn}
            accessibilityLabel={selectedVenue ? 'Volver a locales' : 'Volver al mapa'}
          >
            <ChevronLeft size={20} color={colors.textPrimary} />
          </Pressable>

          <View style={styles.topBannerInfo}>
            <Text style={styles.topBannerTitle}>Sala {room.code}</Text>
            <Text style={styles.topBannerSub} numberOfLines={1}>
              {room.title} · {room.participants.length}{' '}
              {room.participants.length === 1 ? 'integrante' : 'integrantes'}
            </Text>
          </View>

          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>En vivo</Text>
          </View>

          <Pressable
            onPress={handleConfirmLeaveOrDissolve}
            style={styles.leavePillBtn}
            hitSlop={8}
            accessibilityLabel={amOrganizer ? 'Disolver sala' : 'Salir de la sala'}
          >
            {amOrganizer ? (
              <Trash2 size={13} color="#FF7A52" />
            ) : (
              <LogOut size={13} color="#FF7A52" />
            )}
            <Text style={styles.leavePillText}>
              {amOrganizer ? 'Disolver' : 'Salir'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Panel inferior */}
      <View style={[styles.bottomSheet, { paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.handle} />

        {showVenuesView && selectedVenue ? (
          /* Figura 4.5.4.3 — Selección y Confirmación del Punto de Encuentro */
          <>
            <View style={styles.selectedVenueCard}>
              <View style={styles.venueIconSquare}>
                <Store size={22} color={colors.bgBase} />
              </View>
              <View style={styles.selectedVenueInfo}>
                <Text style={styles.selectedVenueTitle}>{selectedVenue.name}</Text>
                <Text style={styles.selectedVenueSub}>
                  {selectedVenue.categoryLabel} · dentro de la zona segura
                </Text>
                <View style={styles.addressRow}>
                  <MapPin size={12} color={colors.safe} />
                  <Text style={styles.addressText} numberOfLines={1}>
                    {selectedVenue.address}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.waitingGroupCard}>
              <View style={styles.miniAvatars}>
                {room.participants.slice(0, 4).map((p, idx) => (
                  <View
                    key={p.id}
                    style={[
                      styles.miniAvatar,
                      {
                        backgroundColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
                        marginLeft: idx === 0 ? 0 : -8,
                      },
                    ]}
                  >
                    <Text style={styles.miniAvatarText}>
                      {(p.name[0] || 'U').toUpperCase()}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={styles.waitingGroupText}>
                {amOrganizer
                  ? 'El grupo espera tu confirmación de destino'
                  : 'Esperando confirmación del organizador'}
              </Text>
              <Clock size={16} color={colors.textMuted} />
            </View>

            <Pressable
              onPress={() => {
                hapticService.success();
                onConfirmVenue(selectedVenue);
              }}
              disabled={!amOrganizer}
              style={({ pressed }) => [
                styles.inviteBtn,
                !amOrganizer && { opacity: 0.55 },
                pressed && amOrganizer && { backgroundColor: colors.accent600 },
              ]}
            >
              <Check size={18} color={colors.textInverse} strokeWidth={2.8} />
              <Text style={styles.inviteBtnText}>
                Confirmar punto de encuentro
              </Text>
            </Pressable>

            <View style={styles.orgOnlyRow}>
              <Crown size={13} color={colors.textMuted} />
              <Text style={styles.orgOnlyText}>
                Solo el organizador puede confirmar el destino
              </Text>
            </View>
          </>
        ) : showVenuesView ? (
          /* Figuras 4.5.4.1 y 4.5.4.2 — Locales en la zona segura */
          <>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Locales en la zona segura</Text>
              <Text style={styles.resultsCount}>
                {venues.length} {venues.length === 1 ? 'resultado' : 'resultados'}
              </Text>
            </View>

            {/* Tabs de categoría */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
            >
              {CATEGORY_TABS.map((tab) => {
                const active = tab.id === venueCategory;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => {
                      hapticService.light();
                      onChangeVenueCategory(tab.id);
                    }}
                    style={[styles.catTab, active && styles.catTabActive]}
                  >
                    <Text style={[styles.catTabText, active && styles.catTabTextActive]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {isLoadingVenues ? (
              <View style={styles.loadingVenuesBox}>
                <ActivityIndicator color={colors.accent500} />
                <Text style={styles.loadingVenuesText}>
                  Buscando locales seguros...
                </Text>
              </View>
            ) : venues.length === 0 ? (
              /* Figura 4.5.4.2 — Sin establecimientos disponibles */
              <View style={styles.emptyVenuesWrap}>
                <View style={styles.emptyVenuesBox}>
                  <Store size={24} color={colors.textMuted} />
                  <Text style={styles.emptyVenuesTitle}>
                    No se encontraron establecimientos en esta categoría dentro del radio seleccionado
                  </Text>
                  <Text style={styles.emptyVenuesSub}>
                    Radio actual: {venueRadiusMeters} m alrededor del punto de encuentro
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    hapticService.medium();
                    onExpandVenueRadius(nextRadius);
                  }}
                  style={styles.inviteBtn}
                >
                  <Target size={17} color={colors.textInverse} />
                  <Text style={styles.inviteBtnText}>
                    {nextRadius === 1000
                      ? 'Ampliar radio a 1 km'
                      : `Ampliar radio a ${nextRadius} m`}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const nextIdx =
                      (CATEGORY_TABS.findIndex((t) => t.id === venueCategory) + 1) %
                      CATEGORY_TABS.length;
                    onChangeVenueCategory(CATEGORY_TABS[nextIdx].id);
                  }}
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryBtnText}>Cambiar categoría</Text>
                </Pressable>
              </View>
            ) : (
              /* Figura 4.5.4.1 — Lista de tarjetas */
              <ScrollView
                style={styles.venuesScroll}
                showsVerticalScrollIndicator={false}
              >
                {venues.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => {
                      hapticService.light();
                      onSelectVenue(v);
                    }}
                    style={styles.venueRow}
                  >
                    <View style={styles.venueRowIcon}>
                      <Store size={18} color={colors.bgBase} />
                    </View>
                    <View style={styles.venueRowInfo}>
                      <Text style={styles.venueRowName} numberOfLines={1}>
                        {v.name}
                      </Text>
                      <Text style={styles.venueRowSub} numberOfLines={1}>
                        {v.categoryLabel} · a {v.distanceMeters} m
                      </Text>
                    </View>
                    <View style={styles.safeChip}>
                      <ShieldCheck size={12} color={colors.textPrimary} />
                      <Text style={styles.safeChipText}>Sin reportes</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </>
        ) : midpoint ? (
          /* Figuras 4.4.4.2 y 4.4.4.3 — Punto Medio Calculado */
          <>
            {midpoint.adjustedForRisk ? (
              <View style={styles.riskAlertCard}>
                <AlertTriangle size={20} color={colors.textPrimary} style={{ marginTop: 2 }} />
                <View style={styles.riskAlertText}>
                  <Text style={styles.riskAlertTitle}>
                    Ajustamos la zona de encuentro por reportes activos de inseguridad
                  </Text>
                  <Text style={styles.riskAlertDesc}>
                    {midpoint.reason ||
                      `La nueva zona segura está a ${midpoint.shiftDistanceMeters || 200} m del centro inicial.`}
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>Punto medio calculado</Text>
                  <View style={styles.syncPill}>
                    <Target size={12} color={colors.textPrimary} />
                    <Text style={styles.syncText}>
                      Radio {midpoint.radiusMeters || 150} m
                    </Text>
                  </View>
                </View>
                <Text style={styles.midpointSub}>
                  Propuesta obtenida a partir de las ubicaciones de partida de los{' '}
                  {locatedCount} integrantes.
                </Text>
              </>
            )}

            <View style={styles.etaLabelRow}>
              <Footprints size={14} color={colors.textMuted} />
              <Text style={styles.etaLabelText}>
                Tiempo a pie de cada integrante
              </Text>
            </View>

            <View style={styles.etasRow}>
              {(midpoint.participantEtas || []).map((eta, idx) => {
                const bg = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                const darkText = bg === '#D3D949' || bg === '#A7D49B' || bg === '#B8A8C9';
                return (
                  <View key={eta.participantId} style={styles.etaItem}>
                    <View style={[styles.etaAvatar, { backgroundColor: bg }]}>
                      <Text
                        style={[
                          styles.etaInitial,
                          { color: darkText ? colors.textInverse : colors.textPrimary },
                        ]}
                      >
                        {(eta.name[0] || 'U').toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.etaMinutes}>{eta.minutes} min</Text>
                  </View>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                hapticService.medium();
                onExploreVenues();
              }}
              style={({ pressed }) => [
                styles.inviteBtn,
                pressed && { backgroundColor: colors.accent600 },
              ]}
            >
              <Store size={18} color={colors.textInverse} />
              <Text style={styles.inviteBtnText}>
                Buscar locales en esta zona
              </Text>
            </Pressable>
          </>
        ) : (
          /* Figuras 4.3.4.3 y 4.4.4.1 — Integrantes y Hallar Punto Medio */
          <>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                Integrantes ({room.participants.length})
              </Text>
              <View style={styles.syncPill}>
                <RefreshCw size={12} color={colors.textPrimary} />
                <Text style={styles.syncText}>
                  {canCalculateMidpoint
                    ? `${locatedCount} de ${room.participants.length} ubicaciones`
                    : `Sincronizado hace ${Math.max(1, lastSyncedSeconds)} s`}
                </Text>
              </View>
            </View>

            <ScrollView
              style={styles.listScroll}
              showsVerticalScrollIndicator={false}
            >
              {room.participants.map((p, idx) => {
                const bg = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                const darkText = bg === '#D3D949' || bg === '#A7D49B' || bg === '#B8A8C9';
                const isMe = p.id === myParticipantId;
                return (
                  <View key={p.id} style={styles.memberRow}>
                    <View style={[styles.avatar, { backgroundColor: bg }]}>
                      <Text
                        style={[
                          styles.avatarText,
                          { color: darkText ? colors.textInverse : colors.textPrimary },
                        ]}
                      >
                        {(p.name[0] || 'U').toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>
                        {p.name}
                        {isMe ? ' (Tú)' : ''}
                        {p.isOrganizer ? ' · Organizador' : ''}
                      </Text>
                      <Text style={styles.memberSub}>
                        {p.locationMode === 'manual'
                          ? 'Dirección escrita manualmente'
                          : p.latitude !== null
                          ? 'Ubicación GPS'
                          : 'Esperando ubicación'}
                      </Text>
                    </View>

                    <View style={styles.statusWrap}>
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor:
                              p.latitude !== null ? colors.brand500 : colors.textMuted,
                          },
                        ]}
                      />
                      <Text style={styles.statusText}>
                        {p.latitude !== null ? 'Conectado' : 'Sincronizando...'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {canCalculateMidpoint ? (
              <View style={styles.readyHintRow}>
                <Check size={14} color={colors.safe} />
                <Text style={styles.readyHintText}>
                  Listo: se necesitan al menos 2 ubicaciones registradas
                </Text>
              </View>
            ) : null}

            <View style={styles.actionsRow}>
              {canCalculateMidpoint ? (
                <Pressable
                  onPress={() => {
                    hapticService.medium();
                    onCalculateMidpoint();
                  }}
                  disabled={isCalculatingMidpoint}
                  style={({ pressed }) => [
                    styles.inviteBtn,
                    pressed && { backgroundColor: colors.accent600 },
                  ]}
                >
                  {isCalculatingMidpoint ? (
                    <ActivityIndicator color={colors.textInverse} />
                  ) : (
                    <>
                      <Target size={18} color={colors.textInverse} />
                      <Text style={styles.inviteBtnText}>Hallar punto medio</Text>
                    </>
                  )}
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleInviteMore}
                  style={({ pressed }) => [
                    styles.inviteBtn,
                    pressed && { backgroundColor: colors.accent600 },
                  ]}
                >
                  <Share2 size={17} color={colors.textInverse} />
                  <Text style={styles.inviteBtnText}>Invitar a más integrantes</Text>
                </Pressable>
              )}

              {room.participants.length < 2 ? (
                <Pressable
                  onPress={() => {
                    hapticService.light();
                    onSimulateGroup();
                  }}
                  style={styles.demoBtn}
                  accessibilityLabel="Simular integrantes para prueba"
                >
                  <UserPlus size={17} color={colors.accent500} />
                </Pressable>
              ) : null}
            </View>
          </>
        )}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  topBannerWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  topBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(36, 22, 52, 0.96)',
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 12,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBannerInfo: {
    flex: 1,
  },
  topBannerTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  topBannerSub: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.brand500,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
    backgroundColor: colors.safe,
  },
  liveText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  leavePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(204, 65, 19, 0.16)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.full,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  leavePillText: {
    color: '#FF7A52',
    fontSize: 11,
    fontWeight: '700',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '52%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.bgBorder,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  resultsCount: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  tabsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  catTab: {
    backgroundColor: colors.bgInput,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  catTabActive: {
    backgroundColor: colors.accent500,
    borderColor: colors.accent500,
  },
  catTabText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  catTabTextActive: {
    color: colors.textInverse,
  },
  loadingVenuesBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 10,
  },
  loadingVenuesText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  emptyVenuesWrap: {
    gap: 10,
  },
  emptyVenuesBox: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.bgBorder,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptyVenuesTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyVenuesSub: {
    color: colors.textMuted,
    fontSize: 12,
  },
  secondaryBtn: {
    height: 46,
    borderRadius: radii.lg,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  venuesScroll: {
    maxHeight: 205,
  },
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 12,
    marginBottom: 8,
  },
  venueRowIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  venueRowInfo: {
    flex: 1,
  },
  venueRowName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  venueRowSub: {
    color: colors.textMuted,
    fontSize: 12,
  },
  safeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.brand500,
    borderRadius: radii.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  safeChipText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  selectedVenueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 14,
    marginBottom: 10,
  },
  venueIconSquare: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedVenueInfo: {
    flex: 1,
    gap: 2,
  },
  selectedVenueTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  selectedVenueSub: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  addressText: {
    color: colors.textMuted,
    fontSize: 12,
    flex: 1,
  },
  waitingGroupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.bgBase,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 12,
    marginBottom: 12,
  },
  miniAvatars: {
    flexDirection: 'row',
  },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: {
    color: colors.textInverse,
    fontSize: 11,
    fontWeight: '800',
  },
  waitingGroupText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  orgOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  orgOnlyText: {
    color: colors.textMuted,
    fontSize: 11,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.brand500,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  syncText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  midpointSub: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  riskAlertCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.danger,
    borderRadius: radii.lg,
    padding: 12,
    marginBottom: 12,
  },
  riskAlertText: {
    flex: 1,
    gap: 3,
  },
  riskAlertTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  riskAlertDesc: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    lineHeight: 16,
  },
  etaLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  etaLabelText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  etasRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 14,
  },
  etaItem: {
    alignItems: 'center',
    gap: 5,
  },
  etaAvatar: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaInitial: {
    fontSize: 15,
    fontWeight: '800',
  },
  etaMinutes: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  listScroll: {
    maxHeight: 150,
    marginBottom: 10,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(74, 51, 89, 0.45)',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  memberSub: {
    color: colors.textMuted,
    fontSize: 11,
  },
  statusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  readyHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  readyHintText: {
    color: colors.safe,
    fontSize: 12,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inviteBtn: {
    flex: 1,
    height: 50,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  inviteBtnText: {
    color: colors.textInverse,
    fontSize: 14,
    fontWeight: '800',
  },
  demoBtn: {
    width: 50,
    height: 50,
    borderRadius: radii.lg,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.accent500,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
