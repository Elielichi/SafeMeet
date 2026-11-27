/**
 * JoinRoomSheet — HU-3.2 (Figura 4.3.4.2)
 * Permite unirse a una sala grupal mediante código o enlace compartido,
 * validar la sala activa y otorgar consentimiento explícito de ubicación.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  Link2,
  Lock,
  MapPin,
  Pencil,
  Users,
  X,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';
import type { Coordinates } from '../../../store/useLocationStore';
import { GroupRoom, useGroupStore } from '../../../store/useGroupStore';
import { LIMA_PLACES_CATALOG } from '../../routing/services/routingService';

interface JoinRoomSheetProps {
  visible: boolean;
  userName: string;
  userLocation: Coordinates;
  onClose: () => void;
  onJoined: (room: GroupRoom) => void;
}

export const JoinRoomSheet: React.FC<JoinRoomSheetProps> = ({
  visible,
  userName,
  userLocation,
  onClose,
  onJoined,
}) => {
  const insets = useSafeAreaInsets();
  const { previewRoom, joinRoom, isLoading } = useGroupStore();

  const [codeInput, setCodeInput] = useState('');
  const [preview, setPreview] = useState<GroupRoom | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [shareGps, setShareGps] = useState(true);
  const [manualMode, setManualMode] = useState(false);
  const [manualPlaceIdx, setManualPlaceIdx] = useState(0);

  useEffect(() => {
    if (!visible) {
      setCodeInput('');
      setPreview(null);
      setPreviewError(null);
      setManualMode(false);
      setShareGps(true);
    }
  }, [visible]);

  useEffect(() => {
    const clean = codeInput.trim().toUpperCase();
    if (clean.length < 4) {
      setPreview(null);
      setPreviewError(null);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const room = await previewRoom(clean);
        if (active) {
          setPreview(room);
          setPreviewError(null);
        }
      } catch (err) {
        if (active) {
          setPreview(null);
          setPreviewError(
            err instanceof Error ? err.message : 'Código inválido o sala expirada.'
          );
        }
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [codeInput, previewRoom]);

  const handleJoin = async () => {
    const clean = codeInput.trim().toUpperCase();
    if (!clean || !preview) return;
    hapticService.medium();

    const manualPlace = LIMA_PLACES_CATALOG[manualPlaceIdx] ?? LIMA_PLACES_CATALOG[0];
    const coords = manualMode
      ? { latitude: manualPlace.latitude, longitude: manualPlace.longitude }
      : shareGps
      ? userLocation
      : null;

    const room = await joinRoom({
      code: clean,
      name: userName || 'Invitado',
      location: coords,
      consentGranted: manualMode ? true : shareGps,
      locationMode: manualMode ? 'manual' : 'gps',
    });
    hapticService.success();
    onJoined(room);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.backdropPress} onPress={onClose}>
          <Pressable
            style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
            onPress={() => {}}
          >
            <View style={styles.handle} />

            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Unirse a sala grupal</Text>
                <Text style={styles.subtitle}>
                  Ingresa el código o abre el enlace que te compartieron
                </Text>
              </View>
              <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
                <X size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Código de invitación</Text>
            <View
              style={[
                styles.codeInputWrap,
                preview && styles.codeInputValid,
                previewError && styles.codeInputError,
              ]}
            >
              <Link2 size={18} color={colors.textMuted} />
              <TextInput
                value={codeInput}
                onChangeText={(txt) => setCodeInput(txt.toUpperCase())}
                placeholder="Ej. SAFE-4K7Q"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                maxLength={14}
                style={styles.codeInput}
                selectionColor={colors.accent500}
              />
              {preview ? (
                <View style={styles.validCircle}>
                  <Check size={14} color={colors.textPrimary} strokeWidth={3} />
                </View>
              ) : null}
            </View>

            {preview ? (
              <View style={styles.previewRow}>
                <Check size={14} color={colors.safe} />
                <Text style={styles.previewText}>
                  Sala activa · {preview.title} · {preview.participants.length}{' '}
                  {preview.participants.length === 1
                    ? 'integrante conectado'
                    : 'integrantes conectados'}
                </Text>
              </View>
            ) : previewError ? (
              <Text style={styles.errorText}>{previewError}</Text>
            ) : null}

            {/* Consentimiento de ubicación */}
            <View style={styles.consentCard}>
              <View style={styles.consentTopRow}>
                <View style={styles.consentInfo}>
                  <Text style={styles.consentTitle}>
                    Compartir mi ubicación de partida
                  </Text>
                  <Text style={styles.consentDesc}>
                    Solo la verán los integrantes de esta sala. Se borra al cerrarse la sala.
                  </Text>
                </View>
                <Switch
                  value={shareGps}
                  onValueChange={(val) => {
                    hapticService.light();
                    setShareGps(val);
                    if (val) setManualMode(false);
                  }}
                  trackColor={{ false: colors.bgBorder, true: colors.brand500 }}
                  thumbColor={colors.textPrimary}
                />
              </View>

              <View style={styles.consentDivider} />

              <Pressable
                onPress={() => {
                  hapticService.light();
                  if (manualMode) {
                    setManualPlaceIdx((prev) => (prev + 1) % LIMA_PLACES_CATALOG.length);
                  } else {
                    setManualMode(true);
                  }
                }}
                style={styles.manualRow}
              >
                <Pencil size={14} color={colors.accent500} />
                <Text style={styles.manualText}>
                  {manualMode
                    ? `Origen manual: ${LIMA_PLACES_CATALOG[manualPlaceIdx].name} (toca para cambiar)`
                    : 'Prefiero escribir mi dirección de partida'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.authNote}>
              <Lock size={13} color={colors.textMuted} />
              <Text style={styles.authNoteText}>
                Conectándote como {userName || 'Peatón'}
              </Text>
            </View>

            <Pressable
              onPress={handleJoin}
              disabled={!preview || isLoading}
              style={({ pressed }) => [
                styles.joinBtn,
                (!preview || isLoading) && styles.joinBtnDisabled,
                pressed && preview && { backgroundColor: colors.accent600 },
              ]}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <>
                  <Users size={18} color={colors.textInverse} />
                  <Text style={styles.joinBtnText}>Unirse a sala</Text>
                </>
              )}
            </Pressable>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 6, 18, 0.72)',
  },
  backdropPress: {
    flex: 1,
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 21,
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
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  codeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    backgroundColor: colors.bgBase,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.bgBorder,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  codeInputValid: {
    borderColor: colors.accent500,
  },
  codeInputError: {
    borderColor: colors.danger,
  },
  codeInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  validCircle: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.brand500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 14,
  },
  previewText: {
    flex: 1,
    color: colors.safe,
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    color: '#FF7A52',
    fontSize: 12,
    marginBottom: 14,
  },
  consentCard: {
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 14,
    gap: 12,
    marginBottom: 14,
  },
  consentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  consentInfo: {
    flex: 1,
    gap: 3,
  },
  consentTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  consentDesc: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  consentDivider: {
    height: 1,
    backgroundColor: colors.bgBorder,
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  manualText: {
    flex: 1,
    color: colors.accent500,
    fontSize: 12,
    fontWeight: '600',
  },
  authNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  authNoteText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  joinBtn: {
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  joinBtnDisabled: {
    backgroundColor: colors.bgInput,
    opacity: 0.6,
  },
  joinBtnText: {
    color: colors.textInverse,
    fontSize: 15,
    fontWeight: '800',
  },
});
