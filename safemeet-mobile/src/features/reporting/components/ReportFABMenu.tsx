/**
 * ReportFABMenu — HU-2.1
 * Bottom sheet que aparece al tocar el FAB de reportar incidente.
 * Ofrece "Reporte rápido" (activo) y "Nota de voz" (Release 02).
 */
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mic, Phone, X, Zap } from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';

interface ReportFABMenuProps {
  visible: boolean;
  onClose: () => void;
  onQuickReport: () => void;
  onVoiceReport: () => void;
}

export const ReportFABMenu: React.FC<ReportFABMenuProps> = ({
  visible,
  onClose,
  onQuickReport,
  onVoiceReport,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
          onPress={() => {}}
        >
          {/* Handle bar */}
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Reportar incidente</Text>
              <Text style={styles.subtitle}>
                Ayuda a otros peatones en tiempo real
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {/* Opciones */}
          <View style={styles.optionsList}>
            {/* Reporte rápido (activo) */}
            <Pressable
              onPress={() => {
                hapticService.medium();
                onClose();
                // Pequeño delay para que cierre el sheet antes de abrir el siguiente
                setTimeout(() => onQuickReport(), 220);
              }}
              style={({ pressed }) => [
                styles.optionCard,
                styles.optionCardActive,
                pressed && styles.optionCardPressed,
              ]}
              accessibilityLabel="Reporte rápido con etiquetas"
            >
              <View style={[styles.optionIcon, styles.optionIconActive]}>
                <Zap size={24} color={colors.textInverse} strokeWidth={2.5} />
              </View>
              <View style={styles.optionInfo}>
                <Text style={styles.optionTitle}>Reporte rápido</Text>
                <Text style={styles.optionDesc}>
                  Selecciona etiquetas y reporta en ≤ 3 toques
                </Text>
              </View>
              <View style={styles.liveChip}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>Activo</Text>
              </View>
            </Pressable>

            {/* Nota de voz (Release 2 Sprint 1 — HU-2.3) */}
            <Pressable
              onPress={() => {
                hapticService.medium();
                onClose();
                setTimeout(() => onVoiceReport(), 220);
              }}
              style={({ pressed }) => [
                styles.optionCard,
                {
                  borderColor: colors.brand500,
                  backgroundColor: 'rgba(18, 116, 117, 0.12)',
                },
                pressed && { opacity: 0.86 },
              ]}
              accessibilityLabel="Grabar nota de voz"
            >
              <View style={[styles.optionIcon, { backgroundColor: colors.brand500 }]}>
                <Mic size={24} color={colors.textPrimary} strokeWidth={2.2} />
              </View>
              <View style={styles.optionInfo}>
                <Text style={styles.optionTitle}>Nota de voz</Text>
                <Text style={styles.optionDesc}>
                  Describe el incidente sin mirar la pantalla
                </Text>
              </View>
              <View style={styles.liveChip}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>Audio</Text>
              </View>
            </Pressable>
          </View>

          {/* Aviso de anonimato */}
          <View style={styles.anonNote}>
            <Phone size={13} color={colors.textMuted} />
            <Text style={styles.anonText}>
              Los reportes son completamente anónimos
            </Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 6, 18, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 20,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.bgBorder,
    alignSelf: 'center',
    marginBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 3,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    gap: 12,
    marginBottom: 18,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: radii.xl,
    borderWidth: 1.5,
    padding: 16,
  },
  optionCardActive: {
    borderColor: colors.accent500,
    backgroundColor: 'rgba(211, 217, 73, 0.07)',
  },
  optionCardPressed: {
    backgroundColor: 'rgba(211, 217, 73, 0.14)',
    transform: [{ scale: 0.985 }],
  },
  optionCardDisabled: {
    borderColor: colors.bgBorder,
    backgroundColor: colors.bgInput,
    opacity: 0.65,
  },
  optionIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconActive: {
    backgroundColor: colors.accent500,
  },
  optionIconDisabled: {
    backgroundColor: colors.bgBorder,
  },
  optionInfo: {
    flex: 1,
  },
  optionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  optionDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(167, 212, 155, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(167, 212, 155, 0.4)',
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
    color: colors.safe,
    fontSize: 11,
    fontWeight: '700',
  },
  releaseBadge: {
    backgroundColor: colors.bgBorder,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  releaseText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  anonNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  anonText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
