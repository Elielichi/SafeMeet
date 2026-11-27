/**
 * CreateRoomSheet — HU-3.1 (Figura 4.3.4.1)
 * Muestra la sala grupal creada con código de invitación, enlace único,
 * lista inicial de integrantes y botón para compartir o pasar al mapa grupal.
 */
import React from 'react';
import {
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Clock,
  Copy,
  Crown,
  Link2,
  Map as MapIcon,
  Share2,
  Users,
  X,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';
import type { GroupRoom } from '../../../store/useGroupStore';

interface CreateRoomSheetProps {
  visible: boolean;
  room: GroupRoom | null;
  onClose: () => void;
  onGoToMap: () => void;
  onCopied?: () => void;
}

export const CreateRoomSheet: React.FC<CreateRoomSheetProps> = ({
  visible,
  room,
  onClose,
  onGoToMap,
  onCopied,
}) => {
  const insets = useSafeAreaInsets();
  if (!room) return null;

  const handleShareInvite = async () => {
    hapticService.medium();
    try {
      await Share.share({
        message: `Únete a mi sala grupal en SafeMeet con el código ${room.code}: ${room.inviteUrl}`,
      });
    } catch {
      // Ignorar si cancela share sheet
    }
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

          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Sala grupal creada</Text>
              <Text style={styles.subtitle}>
                Comparte el código para que tu grupo se una
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {/* Tarjeta Código de Invitación */}
          <View style={styles.codeCard}>
            <Text style={styles.codeLabel}>Código de invitación</Text>
            <View style={styles.codeRow}>
              <Text style={styles.codeValue}>{room.code}</Text>
              <Pressable
                onPress={() => {
                  hapticService.light();
                  onCopied?.();
                  handleShareInvite();
                }}
                style={styles.copyBtn}
                accessibilityLabel="Copiar o compartir código"
              >
                <Copy size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
            <View style={styles.linkRow}>
              <Link2 size={13} color={colors.safe} />
              <Text style={styles.linkText} numberOfLines={1}>
                {room.inviteUrl.replace(/^https?:\/\//, '')}
              </Text>
            </View>
          </View>

          {/* Integrantes */}
          <Text style={styles.sectionLabel}>
            Integrantes ({room.participants.length})
          </Text>

          <View style={styles.participantsList}>
            {room.participants.map((p) => (
              <View key={p.id} style={styles.participantCard}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {(p.name[0] || 'U').toUpperCase()}
                  </Text>
                </View>
                <View style={styles.participantInfo}>
                  <Text style={styles.participantName}>
                    {p.name} {p.isOrganizer ? '(Tú)' : ''}
                  </Text>
                  <Text style={styles.participantSub}>
                    {p.latitude !== null
                      ? 'Ubicación de partida registrada'
                      : 'Ubicación pendiente'}
                  </Text>
                </View>
                {p.isOrganizer ? (
                  <View style={styles.orgBadge}>
                    <Crown size={12} color={colors.textPrimary} />
                    <Text style={styles.orgBadgeText}>Organizador</Text>
                  </View>
                ) : null}
              </View>
            ))}

            {room.participants.length === 1 ? (
              <View style={styles.waitingBox}>
                <Users size={16} color={colors.textMuted} />
                <Text style={styles.waitingText}>
                  Esperando que se unan los integrantes...
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.expireRow}>
            <Clock size={13} color={colors.textMuted} />
            <Text style={styles.expireText}>
              La sala expira tras 24 h sin actividad y las ubicaciones se borran
            </Text>
          </View>

          {/* Acciones */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={handleShareInvite}
              style={({ pressed }) => [
                styles.shareBtn,
                pressed && { backgroundColor: colors.accent600 },
              ]}
            >
              <Share2 size={18} color={colors.textInverse} />
              <Text style={styles.shareBtnText}>Compartir invitación</Text>
            </Pressable>

            <Pressable onPress={onGoToMap} style={styles.mapBtn}>
              <MapIcon size={18} color={colors.textPrimary} />
              <Text style={styles.mapBtnText}>Ver mapa</Text>
            </Pressable>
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
  codeCard: {
    backgroundColor: colors.bgBase,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  codeLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  codeValue: {
    color: colors.accent500,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 2,
  },
  copyBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  sectionLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  participantsList: {
    gap: 10,
    marginBottom: 14,
  },
  participantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    backgroundColor: colors.brand500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  participantInfo: {
    flex: 1,
  },
  participantName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  participantSub: {
    color: colors.textMuted,
    fontSize: 12,
  },
  orgBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.brand500,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  orgBadgeText: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  waitingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.bgBorder,
    padding: 14,
  },
  waitingText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  expireRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 16,
  },
  expireText: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  shareBtn: {
    flex: 1.5,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtnText: {
    color: colors.textInverse,
    fontSize: 14,
    fontWeight: '800',
  },
  mapBtn: {
    flex: 0.9,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  mapBtnText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
