/**
 * QuickReportSheet — HU-2.2
 * Sheet de reporte rápido con 4 etiquetas (Robo celular, Inseguro,
 * Mal iluminado, Sucio). Envía al useReportStore y muestra toast de éxito.
 */
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckCircle,
  Lightbulb,
  ShieldAlert,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';
import { useReportStore } from '../../../store/useReportStore';
import type { IncidentTag } from '../../map/data/mockIncidents';
import type { Coordinates } from '../../../store/useLocationStore';

interface QuickReportSheetProps {
  visible: boolean;
  userLocation: Coordinates;
  currentStreet?: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface TagDef {
  id: IncidentTag;
  label: string;
  desc: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
}

const TAGS: TagDef[] = [
  {
    id: 'robo',
    label: 'Robo celular',
    desc: 'Arrebato o intento de robo',
    icon: <Smartphone size={22} strokeWidth={2.2} />,
    color: '#FF7A52',
    bg: 'rgba(204, 65, 19, 0.15)',
  },
  {
    id: 'inseguro',
    label: 'Zona insegura',
    desc: 'Personas sospechosas, peligro',
    icon: <ShieldAlert size={22} strokeWidth={2.2} />,
    color: '#FF7A52',
    bg: 'rgba(204, 65, 19, 0.15)',
  },
  {
    id: 'mal_iluminado',
    label: 'Mal iluminado',
    desc: 'Faroles apagados o rotos',
    icon: <Lightbulb size={22} strokeWidth={2.2} />,
    color: '#D3D949',
    bg: 'rgba(211, 217, 73, 0.12)',
  },
  {
    id: 'sucio',
    label: 'Vía sucia',
    desc: 'Basura, obstrucción o escombros',
    icon: <Trash2 size={22} strokeWidth={2.2} />,
    color: '#A7D49B',
    bg: 'rgba(167, 212, 155, 0.12)',
  },
];

export const QuickReportSheet: React.FC<QuickReportSheetProps> = ({
  visible,
  userLocation,
  currentStreet,
  onClose,
  onSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const { addReport } = useReportStore();
  const [selected, setSelected] = useState<Set<IncidentTag>>(new Set());
  const [sending, setSending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleTag = (id: IncidentTag) => {
    hapticService.light();
    setValidationError(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSend = async () => {
    if (sending) return;
    if (selected.size === 0) {
      hapticService.error();
      setValidationError('Selecciona al menos una etiqueta');
      return;
    }
    hapticService.success();
    setSending(true);

    // Simula latencia mínima (~300 ms) para dar feedback visual
    await new Promise((r) => setTimeout(r, 320));

    addReport({
      tags: Array.from(selected),
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
      street: currentStreet,
    });

    setSending(false);
    setSelected(new Set());
    onSuccess();
    onClose();
  };

  const handleClose = () => {
    setSelected(new Set());
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
          onPress={() => {}}
        >
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Reporte rápido</Text>
              <Text style={styles.locationText} numberOfLines={1}>
                📍 {currentStreet || 'Tu ubicación actual'}
              </Text>
            </View>
            <Pressable onPress={handleClose} style={styles.closeBtn} hitSlop={10}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {/* Instrucción */}
          <Text style={styles.instruction}>
            ¿Qué está ocurriendo? (puedes elegir varios)
          </Text>

          {/* Grid 2×2 de etiquetas */}
          <View style={styles.tagsGrid}>
            {TAGS.map((tag) => {
              const isActive = selected.has(tag.id);
              return (
                <Pressable
                  key={tag.id}
                  onPress={() => toggleTag(tag.id)}
                  style={[
                    styles.tagCard,
                    isActive && {
                      borderColor: tag.color,
                      backgroundColor: tag.bg,
                    },
                  ]}
                  accessibilityLabel={tag.label}
                  accessibilityState={{ selected: isActive }}
                >
                  <View
                    style={[
                      styles.tagIconWrap,
                      { backgroundColor: isActive ? tag.bg : colors.bgInput },
                    ]}
                  >
                    {/* Clone icon with right color */}
                    {React.cloneElement(
                      tag.icon as React.ReactElement<{ color?: string }>,
                      { color: isActive ? tag.color : colors.textMuted }
                    )}
                  </View>
                  <Text
                    style={[
                      styles.tagLabel,
                      isActive && { color: tag.color },
                    ]}
                  >
                    {tag.label}
                  </Text>
                  <Text style={styles.tagDesc}>{tag.desc}</Text>
                  {isActive && (
                    <View style={styles.tagCheckMark}>
                      <CheckCircle size={16} color={tag.color} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          {/* Nota de anonimato */}
          <Text style={styles.anonNote}>
            🔒 Tu identidad permanece anónima ante otros usuarios
          </Text>

          {validationError ? (
            <Text style={styles.validationErrorText}>{validationError}</Text>
          ) : null}

          {/* CTA */}
          <Pressable
            onPress={handleSend}
            disabled={sending}
            style={({ pressed }) => [
              styles.sendBtn,
              selected.size === 0 && styles.sendBtnDisabled,
              pressed && !sending && { opacity: 0.88 },
            ]}
            accessibilityLabel="Enviar reporte"
          >
            <Text
              style={[
                styles.sendBtnText,
                selected.size === 0 && { color: colors.textSecondary },
              ]}
            >
              {sending
                ? 'Enviando...'
                : selected.size === 0
                ? 'Enviar reporte'
                : `Enviar reporte · ${selected.size} etiqueta${selected.size > 1 ? 's' : ''}`}
            </Text>
          </Pressable>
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
    marginBottom: 6,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  locationText: {
    color: colors.textSecondary,
    fontSize: 13,
    maxWidth: 240,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instruction: {
    color: colors.textMuted,
    fontSize: 13,
    marginBottom: 16,
    marginTop: 8,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  tagCard: {
    width: '47%',
    backgroundColor: colors.bgInput,
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: colors.bgBorder,
    padding: 14,
    minHeight: 110,
    justifyContent: 'flex-start',
    gap: 8,
  },
  tagIconWrap: {
    width: 42,
    height: 42,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  tagDesc: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
  tagCheckMark: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  anonNote: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
  validationErrorText: {
    color: '#FF7A52',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  sendBtn: {
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: colors.bgInput,
    opacity: 0.6,
  },
  sendBtnText: {
    color: colors.textInverse,
    fontSize: 15,
    fontWeight: '700',
  },
});
