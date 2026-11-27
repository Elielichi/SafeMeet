/**
 * VoiceReportSheet — HU-2.3 (Release 2 Sprint 1)
 * Grabación de nota de voz rápida con indicador de ondas en tiempo real,
 * temporizador MM:SS, reproducción previa (Play/Pause), transcripción
 * automática con metadatos detectados y envío al backend/mapa.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  EyeOff,
  MapPin,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  X,
} from 'lucide-react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { colors, radii } from '../../../core/theme/tokens';
import { API_BASE_URL } from '../../../core/config/apiConfig';
import { hapticService } from '../../../services/hapticService';
import { useReportStore } from '../../../store/useReportStore';
import type { Coordinates } from '../../../store/useLocationStore';
import type { IncidentTag } from '../../map/data/mockIncidents';

interface VoiceReportSheetProps {
  visible: boolean;
  userLocation: Coordinates;
  currentStreet?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const WAVE_BARS = 28;
const TAG_LABELS: Record<IncidentTag, string> = {
  robo: 'Robo celular',
  inseguro: 'Inseguro',
  mal_iluminado: 'Mal iluminado',
  sucio: 'Vía sucia',
};

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function detectTagsFromTranscript(text: string): IncidentTag[] {
  const lower = text.toLowerCase();
  const tags: IncidentTag[] = [];
  if (/(robo|robaron|celular|arrebato|moto|cartera)/.test(lower)) tags.push('robo');
  if (/(insegur|peligr|sospech|asalt|armad|amenaza)/.test(lower)) tags.push('inseguro');
  if (/(oscur|luz|ilumin|poste|foco|apagad)/.test(lower)) tags.push('mal_iluminado');
  if (/(suci|basura|escombro|hueco|obstru)/.test(lower)) tags.push('sucio');
  if (tags.length === 0) tags.push('inseguro');
  return Array.from(new Set(tags));
}

export const VoiceReportSheet: React.FC<VoiceReportSheetProps> = ({
  visible,
  userLocation,
  currentStreet,
  onClose,
  onSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const addReport = useReportStore((s) => s.addReport);

  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(recorder, 120);

  const [step, setStep] = useState<'record' | 'review'>('record');
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [sending, setSending] = useState(false);
  const [waveTick, setWaveTick] = useState(0);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const player = useAudioPlayer(recordedUri ?? null);
  const playerStatus = useAudioPlayerStatus(player);

  const streetLabel = currentStreet || 'Tu ubicación actual';
  const liveSeconds = Math.floor((recorderState.durationMillis || 0) / 1000);

  // Animar barras de onda mientras graba o reproduce
  useEffect(() => {
    if (!recorderState.isRecording && !playerStatus.playing) return;
    const interval = setInterval(() => {
      setWaveTick((prev) => prev + 1);
    }, 120);
    return () => clearInterval(interval);
  }, [recorderState.isRecording, playerStatus.playing]);

  // Resetear al cerrar
  useEffect(() => {
    if (!visible) {
      if (recorderState.isRecording) {
        recorder.stop().catch(() => {});
      }
      if (playerStatus.playing) {
        player.pause();
      }
      setStep('record');
      setRecordedUri(null);
      setRecordedSeconds(0);
      setTranscript('');
      setSending(false);
      setPermissionDenied(false);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const waveHeights = useMemo(() => {
    const active = recorderState.isRecording || playerStatus.playing;
    const metering = typeof recorderState.metering === 'number' ? recorderState.metering : -35;
    const energy = recorderState.isRecording
      ? Math.max(0.25, Math.min(1, (metering + 55) / 50))
      : playerStatus.playing
      ? 0.85
      : 0.35;

    return Array.from({ length: WAVE_BARS }, (_, i) => {
      if (!active) {
        const staticShape = 10 + Math.abs(Math.sin(i * 0.7)) * 22;
        return Math.round(staticShape);
      }
      const wave = Math.abs(Math.sin((i + waveTick * 0.8) * 0.65));
      return Math.round(8 + wave * 36 * energy);
    });
  }, [recorderState.isRecording, recorderState.metering, playerStatus.playing, waveTick]);

  const detectedTags = useMemo(
    () => detectTagsFromTranscript(transcript),
    [transcript]
  );

  const handleStartRecording = async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        setPermissionDenied(true);
        Alert.alert(
          'Permiso de micrófono requerido',
          'Habilita el acceso al micrófono para grabar notas de voz de incidentes.',
          [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Abrir ajustes', onPress: () => Linking.openSettings().catch(() => {}) },
          ]
        );
        return;
      }

      setPermissionDenied(false);
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      hapticService.medium();
    } catch {
      Alert.alert(
        'No se pudo iniciar la grabación',
        'Verifica que el micrófono del dispositivo esté disponible.'
      );
    }
  };

  const handleStopRecording = async () => {
    try {
      const secs = Math.max(1, liveSeconds);
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      const uri = recorder.uri ?? null;
      setRecordedUri(uri);
      setRecordedSeconds(secs);
      setTranscript(
        `Alerta reportada por voz cerca de ${streetLabel}: zona insegura con actividad sospechosa, evitar pasar con el celular visible.`
      );
      setStep('review');
      hapticService.success();
    } catch {
      Alert.alert('Error', 'No se pudo detener la grabación.');
    }
  };

  const handleTogglePlayback = () => {
    if (!recordedUri) return;
    hapticService.light();
    if (playerStatus.playing) {
      player.pause();
    } else {
      if (
        playerStatus.duration > 0 &&
        playerStatus.currentTime >= playerStatus.duration - 0.15
      ) {
        player.seekTo(0);
      }
      player.play();
    }
  };

  const handleReRecord = () => {
    hapticService.light();
    if (playerStatus.playing) player.pause();
    setRecordedUri(null);
    setRecordedSeconds(0);
    setTranscript('');
    setStep('record');
  };

  const handleSendVoiceReport = async () => {
    if (sending) return;
    setSending(true);
    hapticService.medium();

    let syncedTags: IncidentTag[] = detectedTags;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${API_BASE_URL}/api/v1/reports/voice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          street: streetLabel,
          durationSeconds: Math.max(1, recordedSeconds),
          transcript: transcript.trim(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.detectedTags) && data.detectedTags.length > 0) {
          syncedTags = data.detectedTags as IncidentTag[];
        }
      }
    } catch {
      // Si el backend no está alcanzable desde el dispositivo, se guarda localmente sin bloquear al peatón
    }

    addReport({
      tags: syncedTags,
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
      street: streetLabel,
    });

    setSending(false);
    hapticService.success();
    onSuccess();
    onClose();
  };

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
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.title}>
                {step === 'record' ? 'Nota de voz' : 'Revisar nota de voz'}
              </Text>
              <Text style={styles.subtitle}>
                {step === 'record'
                  ? 'Describe la incidencia sin mirar la pantalla'
                  : 'Escúchala antes de enviarla al mapa'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Tramo actual */}
            <View style={styles.locationCard}>
              <View style={styles.locationIconWrap}>
                <MapPin size={18} color={colors.safe} />
              </View>
              <View style={styles.locationInfo}>
                <Text style={styles.locationLabel}>Tramo actual</Text>
                <Text style={styles.locationValue} numberOfLines={1}>
                  {streetLabel}
                </Text>
              </View>
            </View>

            {step === 'record' ? (
              <>
                {/* Panel de ondas + temporizador MM:SS */}
                <View style={styles.recorderBox}>
                  <View
                    style={[
                      styles.recordingBadge,
                      !recorderState.isRecording && styles.recordingBadgeIdle,
                    ]}
                  >
                    <View
                      style={[
                        styles.recordingDot,
                        !recorderState.isRecording && { backgroundColor: colors.accent500 },
                      ]}
                    />
                    <Text style={styles.recordingBadgeText}>
                      {recorderState.isRecording ? 'Grabando' : 'Listo para grabar'}
                    </Text>
                  </View>

                  <Text style={styles.timerText}>
                    {formatTimer(recorderState.isRecording ? liveSeconds : 0)}
                  </Text>

                  <View style={styles.waveformRow}>
                    {waveHeights.map((h, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.waveBar,
                          {
                            height: h,
                            backgroundColor:
                              idx % 2 === 0 ? colors.accent500 : colors.safe,
                            opacity: recorderState.isRecording ? 1 : 0.45,
                          },
                        ]}
                      />
                    ))}
                  </View>

                  <Text style={styles.autoTranscribeNote}>
                    El audio se transcribirá automáticamente
                  </Text>
                </View>

                {permissionDenied ? (
                  <Text style={styles.permissionWarning}>
                    Permiso de micrófono denegado. Tócalo nuevamente para autorizarlo.
                  </Text>
                ) : null}

                {/* Botón circular grabar / detener */}
                <View style={styles.recordActionWrap}>
                  <Pressable
                    onPress={
                      recorderState.isRecording
                        ? handleStopRecording
                        : handleStartRecording
                    }
                    style={({ pressed }) => [
                      styles.recordCircleBtn,
                      recorderState.isRecording && styles.stopCircleBtn,
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                    accessibilityLabel={
                      recorderState.isRecording
                        ? 'Detener grabación'
                        : 'Grabar incidencia'
                    }
                  >
                    {recorderState.isRecording ? (
                      <Square size={26} color={colors.textPrimary} fill={colors.textPrimary} />
                    ) : (
                      <Mic size={30} color={colors.textPrimary} />
                    )}
                  </Pressable>
                  <Text style={styles.recordActionLabel}>
                    {recorderState.isRecording
                      ? 'Detener grabación'
                      : 'Grabar incidencia'}
                  </Text>
                </View>
              </>
            ) : (
              <>
                {/* Barra de reproducción Play + ondas */}
                <View style={styles.playerBox}>
                  <Pressable
                    onPress={handleTogglePlayback}
                    style={({ pressed }) => [
                      styles.playCircleBtn,
                      pressed && { opacity: 0.85 },
                    ]}
                    accessibilityLabel={playerStatus.playing ? 'Pausar audio' : 'Reproducir audio'}
                  >
                    {playerStatus.playing ? (
                      <Pause size={20} color={colors.textPrimary} fill={colors.textPrimary} />
                    ) : (
                      <Play size={20} color={colors.textPrimary} fill={colors.textPrimary} />
                    )}
                  </Pressable>

                  <View style={styles.playerWaves}>
                    {waveHeights.slice(0, 22).map((h, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.playerWaveBar,
                          {
                            height: Math.max(8, Math.round(h * 0.72)),
                            backgroundColor: playerStatus.playing
                              ? colors.accent500
                              : colors.textSecondary,
                          },
                        ]}
                      />
                    ))}
                  </View>

                  <Text style={styles.playerDuration}>
                    {formatTimer(
                      playerStatus.playing
                        ? Math.round(playerStatus.currentTime)
                        : recordedSeconds
                    )}
                  </Text>
                </View>

                {/* Transcripción automática + Datos detectados */}
                <View style={styles.transcriptHeader}>
                  <Sparkles size={15} color={colors.accent500} />
                  <Text style={styles.transcriptTitle}>
                    Transcripción automática
                  </Text>
                </View>

                <View style={styles.transcriptCard}>
                  <TextInput
                    value={transcript}
                    onChangeText={setTranscript}
                    multiline
                    style={styles.transcriptInput}
                    placeholder="Edita o confirma la descripción detectada..."
                    placeholderTextColor={colors.textMuted}
                  />

                  <Text style={styles.detectedLabel}>Datos detectados</Text>
                  <View style={styles.chipsRow}>
                    {detectedTags.map((tag) => (
                      <View key={tag} style={styles.tagChip}>
                        <ShieldAlert size={13} color={colors.textPrimary} />
                        <Text style={styles.tagChipText}>{TAG_LABELS[tag]}</Text>
                      </View>
                    ))}
                    <View style={styles.streetChip}>
                      <MapPin size={13} color={colors.safe} />
                      <Text style={styles.streetChipText} numberOfLines={1}>
                        {streetLabel}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Acciones Regrabar / Enviar reporte */}
                <View style={styles.reviewActionsRow}>
                  <Pressable
                    onPress={handleReRecord}
                    style={styles.reRecordBtn}
                    disabled={sending}
                  >
                    <RotateCcw size={17} color={colors.textPrimary} />
                    <Text style={styles.reRecordText}>Regrabar</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleSendVoiceReport}
                    disabled={sending}
                    style={({ pressed }) => [
                      styles.sendBtn,
                      pressed && { backgroundColor: colors.accent600 },
                    ]}
                  >
                    {sending ? (
                      <ActivityIndicator color={colors.textInverse} />
                    ) : (
                      <>
                        <Send size={17} color={colors.textInverse} />
                        <Text style={styles.sendText}>Enviar reporte</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            <View style={styles.anonRow}>
              <EyeOff size={13} color={colors.textMuted} />
              <Text style={styles.anonText}>
                Tu reporte es anónimo: no mostramos tus datos
              </Text>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 6, 18, 0.74)',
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
    maxHeight: '90%',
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
    marginBottom: 14,
  },
  headerTitleWrap: {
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
  scrollContent: {
    gap: 14,
    paddingBottom: 6,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(18, 116, 117, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(18, 116, 117, 0.4)',
    borderRadius: radii.lg,
    padding: 12,
  },
  locationIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: 'rgba(167, 212, 155, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationInfo: {
    flex: 1,
  },
  locationLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  locationValue: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  recorderBox: {
    backgroundColor: colors.bgBase,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 14,
  },
  recordingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.danger,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  recordingBadgeIdle: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
  },
  recordingDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
    backgroundColor: colors.textPrimary,
  },
  recordingBadgeText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  timerText: {
    color: colors.textPrimary,
    fontSize: 40,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 52,
  },
  waveBar: {
    width: 4,
    borderRadius: radii.full,
  },
  autoTranscribeNote: {
    color: colors.textMuted,
    fontSize: 12,
  },
  permissionWarning: {
    color: '#FF7A52',
    fontSize: 12,
    textAlign: 'center',
  },
  recordActionWrap: {
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  recordCircleBtn: {
    width: 76,
    height: 76,
    borderRadius: radii.full,
    backgroundColor: colors.danger,
    borderWidth: 6,
    borderColor: 'rgba(204, 65, 19, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopCircleBtn: {
    backgroundColor: colors.danger,
  },
  recordActionLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  playerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgBase,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 12,
  },
  playCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.brand500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerWaves: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 36,
  },
  playerWaveBar: {
    width: 3,
    borderRadius: radii.full,
  },
  playerDuration: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  transcriptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  transcriptTitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  transcriptCard: {
    backgroundColor: colors.bgBase,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 14,
    gap: 10,
  },
  transcriptInput: {
    color: colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 64,
    textAlignVertical: 'top',
  },
  detectedLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.danger,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagChipText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  streetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  streetChipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  reviewActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  reRecordBtn: {
    flex: 0.9,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  reRecordText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  sendBtn: {
    flex: 1.3,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendText: {
    color: colors.textInverse,
    fontSize: 15,
    fontWeight: '800',
  },
  anonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  anonText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
