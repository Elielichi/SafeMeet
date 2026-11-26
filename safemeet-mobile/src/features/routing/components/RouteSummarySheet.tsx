import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Navigation, ShieldCheck, X } from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import {
  formatDistanceLabel,
  SafeRouteResult,
} from '../services/routingService';
import { hapticService } from '../../../services/hapticService';

interface RouteSummarySheetProps {
  route: SafeRouteResult;
  onStartNavigation: () => void;
  onCancel: () => void;
}

export const RouteSummarySheet: React.FC<RouteSummarySheetProps> = ({
  route,
  onStartNavigation,
  onCancel,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 14 }]}>
      <View style={styles.handle} />

      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={styles.safeLineIcon} />
          <Text style={styles.title}>Ruta segura</Text>
        </View>

        <View style={styles.rightHeader}>
          <View style={styles.avoidBadge}>
            <ShieldCheck size={14} color={colors.safe} />
            <Text style={styles.avoidBadgeText}>
              {route.routeProvider === 'backend'
                ? 'Basada en reportes'
                : `Evita ${route.avoidedSegmentsCount} ${
                    route.avoidedSegmentsCount === 1 ? 'tramo' : 'tramos'
                  }`}
            </Text>
          </View>

          <Pressable onPress={onCancel} hitSlop={10} style={styles.closeBtn}>
            <X size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <Text style={styles.durationText}>{route.estimatedMinutes} min</Text>
        <Text style={styles.distanceText}>
          {formatDistanceLabel(route.distanceMeters)} · a pie · Seguridad{' '}
          {route.safetyScore}%
        </Text>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View
            style={[styles.legendBar, { backgroundColor: colors.safe }]}
          />
          <Text style={styles.legendLabel}>Ruta sugerida</Text>
        </View>
        {route.penalizedSegments.length > 0 ? (
          <View style={styles.legendItem}>
            <View
              style={[styles.legendBar, { backgroundColor: colors.danger }]}
            />
            <Text style={styles.legendLabel}>
              Calles con alto índice de reportes
            </Text>
          </View>
        ) : null}
      </View>

      <Pressable
        onPress={() => {
          hapticService.success();
          onStartNavigation();
        }}
        style={({ pressed }) => [
          styles.startBtn,
          pressed && { backgroundColor: colors.accent600 },
        ]}
      >
        <Navigation size={18} color={colors.textInverse} />
        <Text style={styles.startBtnText}>Iniciar ruta</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 20,
    paddingTop: 10,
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
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  safeLineIcon: {
    width: 14,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.safe,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  rightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avoidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: 'rgba(167, 212, 155, 0.35)',
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  avoidBadgeText: {
    color: colors.safe,
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginBottom: 12,
  },
  durationText: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '800',
  },
  distanceText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 18,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendBar: {
    width: 14,
    height: 4,
    borderRadius: radii.full,
  },
  legendLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
  },
  startBtnText: {
    color: colors.textInverse,
    fontSize: 16,
    fontWeight: '700',
  },
});
