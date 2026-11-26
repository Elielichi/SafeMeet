/**
 * IncidentValidationSheet — HU-2.4
 * Reemplaza el modal de inspección básico.
 * Permite confirmar o desestimar un incidente ciudadano.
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
import {
  CheckCircle2,
  Clock,
  MapPin,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';
import type { MapIncident } from '../../map/data/mockIncidents';
import { useReportStore } from '../../../store/useReportStore';

interface IncidentValidationSheetProps {
  incident: MapIncident | null;
  onClose: () => void;
  onValidated?: (action: 'confirm' | 'dismiss', removed: boolean) => void;
}

export const IncidentValidationSheet: React.FC<IncidentValidationSheetProps> = ({
  incident,
  onClose,
  onValidated,
}) => {
  const insets = useSafeAreaInsets();
  const { confirmIncident, dismissIncident } = useReportStore();

  if (!incident) return null;

  const isInsecurity = incident.category === 'insecurity';
  const categoryColor = isInsecurity ? '#FF7A52' : colors.accent500;
  const categoryBg = isInsecurity
    ? 'rgba(204, 65, 19, 0.15)'
    : 'rgba(211, 217, 73, 0.12)';
  const categoryLabel = isInsecurity ? 'Inseguridad' : 'Estado de la vía';

  const handleConfirm = () => {
    hapticService.medium();
    confirmIncident(incident.id);
    onValidated?.('confirm', false);
    onClose();
  };

  const handleDismiss = () => {
    hapticService.light();
    const removed = dismissIncident(incident.id);
    onValidated?.('dismiss', removed);
    onClose();
  };

  // Calcula confirmaciones para mostrar barra de confianza
  const confidenceLevel = Math.min(incident.confirmations / 5, 1);
  const confidenceColor =
    incident.confirmations >= 4
      ? colors.danger
      : incident.confirmations >= 2
      ? '#F5A623'
      : colors.safe;

  return (
    <Modal
      visible={Boolean(incident)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />

          {/* Header: categoría + X */}
          <View style={styles.header}>
            <View style={[styles.categoryChip, { backgroundColor: categoryBg }]}>
              <ShieldAlert size={14} color={categoryColor} />
              <Text style={[styles.categoryLabel, { color: categoryColor }]}>
                {categoryLabel}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {/* Título y meta */}
          <Text style={styles.incidentTitle}>{incident.title}</Text>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <MapPin size={13} color={colors.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {incident.street}
              </Text>
            </View>
            <View style={styles.metaSep} />
            <View style={styles.metaItem}>
              <Clock size={13} color={colors.textMuted} />
              <Text style={styles.metaText}>{incident.reportedAgo}</Text>
            </View>
          </View>

          {/* Barra de confirmaciones */}
          <View style={styles.confidenceCard}>
            <View style={styles.confidenceHeader}>
              <Users size={15} color={colors.textSecondary} />
              <Text style={styles.confidenceLabel}>
                {incident.confirmations}{' '}
                {incident.confirmations === 1 ? 'peatón confirma' : 'peatones confirman'} este reporte
              </Text>
            </View>
            <View style={styles.confidenceTrack}>
              <View
                style={[
                  styles.confidenceFill,
                  {
                    width: `${confidenceLevel * 100}%`,
                    backgroundColor: confidenceColor,
                  },
                ]}
              />
            </View>
            <Text style={styles.confidenceSub}>
              {incident.confirmations >= 4
                ? '⚠️ Alto riesgo confirmado por la comunidad'
                : incident.confirmations >= 2
                ? '⚡ Riesgo moderado — mantén alerta'
                : '📢 Reporte reciente — pendiente de confirmación'}
            </Text>
          </View>

          {/* Pregunta de validación */}
          <Text style={styles.questionTitle}>¿Sigue ocurriendo?</Text>
          <Text style={styles.questionSub}>
            Tu respuesta actualiza el mapa en tiempo real para todos
          </Text>

          {/* Botones */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={handleDismiss}
              style={({ pressed }) => [
                styles.dismissBtn,
                pressed && { opacity: 0.82 },
              ]}
              accessibilityLabel="Ya no está, desestimar reporte"
            >
              <ThumbsDown size={18} color={colors.safe} />
              <Text style={styles.dismissText}>Ya no está</Text>
            </Pressable>

            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.confirmBtn,
                pressed && { opacity: 0.86 },
              ]}
              accessibilityLabel="Sigue ocurriendo, confirmar reporte"
            >
              <ThumbsUp size={18} color={colors.textPrimary} />
              <Text style={styles.confirmText}>Sigue ocurriendo</Text>
            </Pressable>
          </View>

          {/* Verificado footer */}
          <View style={styles.verifiedRow}>
            <CheckCircle2 size={13} color={colors.textMuted} />
            <Text style={styles.verifiedText}>
              Validación comunitaria anónima · SafeMeet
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
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  incidentTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 10,
    lineHeight: 26,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
    flex: 1,
  },
  metaSep: {
    width: 1,
    height: 14,
    backgroundColor: colors.bgBorder,
  },
  confidenceCard: {
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 14,
    gap: 10,
    marginBottom: 20,
  },
  confidenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  confidenceLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  confidenceTrack: {
    height: 6,
    borderRadius: radii.full,
    backgroundColor: colors.bgBorder,
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    borderRadius: radii.full,
  },
  confidenceSub: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  questionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  questionSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dismissBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.safe,
    backgroundColor: 'rgba(167, 212, 155, 0.08)',
  },
  dismissText: {
    color: colors.safe,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1.1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.danger,
  },
  confirmText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  verifiedText: {
    color: colors.textMuted,
    fontSize: 11,
  },
});
