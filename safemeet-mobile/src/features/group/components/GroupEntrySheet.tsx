/**
 * GroupEntrySheet — Menú de entrada "Encuentro grupal"
 * Permite elegir entre Crear sala grupal o Unirse a una sala con código/enlace.
 */
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Link2, ShieldCheck, UserPlus, X } from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';

interface GroupEntrySheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
}

export const GroupEntrySheet: React.FC<GroupEntrySheetProps> = ({
  visible,
  onClose,
  onCreateRoom,
  onJoinRoom,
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
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Encuentro grupal</Text>
              <Text style={styles.subtitle}>
                Coordina un punto medio seguro con tu grupo
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.optionsList}>
            {/* Crear sala grupal */}
            <Pressable
              onPress={() => {
                hapticService.medium();
                onClose();
                setTimeout(() => onCreateRoom(), 200);
              }}
              style={({ pressed }) => [
                styles.card,
                styles.cardHighlight,
                pressed && { opacity: 0.88 },
              ]}
              accessibilityLabel="Crear sala grupal"
            >
              <View style={[styles.iconBox, { backgroundColor: colors.accent500 }]}>
                <UserPlus size={22} color={colors.textInverse} strokeWidth={2.3} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle}>Crear sala grupal</Text>
                <Text style={styles.cardDesc}>
                  Genera un código de invitación y calcula el punto medio seguro
                </Text>
              </View>
              <ChevronRight size={20} color={colors.accent500} />
            </Pressable>

            {/* Unirse a una sala */}
            <Pressable
              onPress={() => {
                hapticService.light();
                onClose();
                setTimeout(() => onJoinRoom(), 200);
              }}
              style={({ pressed }) => [
                styles.card,
                pressed && { opacity: 0.88 },
              ]}
              accessibilityLabel="Unirse a una sala"
            >
              <View style={[styles.iconBox, { backgroundColor: colors.brand500 }]}>
                <Link2 size={22} color={colors.textPrimary} strokeWidth={2.3} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitle}>Unirse a una sala</Text>
                <Text style={styles.cardDesc}>
                  Ingresa un código de 6 caracteres o enlace compartido
                </Text>
              </View>
              <ChevronRight size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.privacyRow}>
            <ShieldCheck size={14} color={colors.textMuted} />
            <Text style={styles.privacyText}>
              Tu ubicación solo se comparte mientras la sala esté activa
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
    marginBottom: 20,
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
  optionsList: {
    gap: 12,
    marginBottom: 18,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.bgInput,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 15,
  },
  cardHighlight: {
    borderColor: colors.accent500,
    borderWidth: 1.5,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  cardDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  privacyText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
