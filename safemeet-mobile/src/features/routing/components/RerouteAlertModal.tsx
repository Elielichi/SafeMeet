import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, GitFork } from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import type { RerouteAlert } from '../../../store/useRouteStore';
import { hapticService } from '../../../services/hapticService';

interface RerouteAlertModalProps {
  alert: RerouteAlert;
  onAcceptDetour: () => void;
  onKeepRoute: () => void;
}

export const RerouteAlertModal: React.FC<RerouteAlertModalProps> = ({
  alert,
  onAcceptDetour,
  onKeepRoute,
}) => {
  const insets = useSafeAreaInsets();
  const [secondsLeft, setSecondsLeft] = useState(10);

  useEffect(() => {
    setSecondsLeft(10);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onKeepRoute();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [alert.id, onKeepRoute]);

  const progressPct = (secondsLeft / 10) * 100;

  return (
    <View style={[styles.container, { bottom: insets.bottom + 14 }]}>
      <View style={styles.headerRow}>
        <View style={styles.iconBox}>
          <AlertTriangle size={24} color={colors.textPrimary} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>
            {alert.title} a {alert.distanceMeters} m
          </Text>
          <Text style={styles.subtitle}>
            Nuevo reporte en tu ruta · {alert.reportedAgo}
          </Text>
        </View>
      </View>

      <View style={styles.detourRow}>
        <GitFork size={16} color={colors.safe} />
        <Text style={styles.detourText}>
          Desvío seguro disponible{' '}
          <Text style={styles.extraTime}>(+{alert.extraMinutes} min)</Text>
        </Text>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => {
            hapticService.success();
            onAcceptDetour();
          }}
          style={({ pressed }) => [
            styles.acceptBtn,
            pressed && { backgroundColor: colors.accent600 },
          ]}
        >
          <Text style={styles.acceptText}>Aceptar desvío</Text>
        </Pressable>

        <Pressable
          onPress={() => {
            hapticService.light();
            onKeepRoute();
          }}
          style={styles.keepBtn}
        >
          <Text style={styles.keepText}>Mantener ruta</Text>
        </Pressable>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>
      <Text style={styles.countdownText}>
        La alerta se minimizará en {secondsLeft} s
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: colors.bgElevated,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.danger,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 2,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  detourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  detourText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  extraTime: {
    color: colors.safe,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  acceptBtn: {
    flex: 1.15,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.accent500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: {
    color: colors.textInverse,
    fontSize: 14,
    fontWeight: '700',
  },
  keepBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  progressTrack: {
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.bgInput,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent500,
    borderRadius: radii.full,
  },
  countdownText: {
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
});
