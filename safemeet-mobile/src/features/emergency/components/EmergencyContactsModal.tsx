/**
 * EmergencyContactsModal — HU-4.3
 * Pantalla de gestión de contactos de emergencia fiel al mockup HU-4.3.
 * Permite listar contactos, enviar ruta/ubicación en tiempo real con un toque,
 * agregar nuevos contactos (PE +51) y eliminar contactos existentes.
 */
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import { hapticService } from '../../../services/hapticService';
import type { EmergencyContact } from '../../../store/useProfileStore';
import type { Coordinates } from '../../../store/useLocationStore';
import type { PlaceSuggestion } from '../../routing/services/routingService';

interface EmergencyContactsModalProps {
  visible: boolean;
  contacts: EmergencyContact[];
  userLocation: Coordinates;
  hasRealGpsFix: boolean;
  destination: PlaceSuggestion | null;
  onClose: () => void;
  onAddContact: (contact: EmergencyContact) => void;
  onRemoveContact: (contactId: string) => void;
  onRouteSent?: (contactName: string) => void;
}

function formatPeruPhoneDisplay(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  const local = digits.startsWith('51') && digits.length > 9 ? digits.slice(2) : digits;
  if (local.length === 9) {
    return `+51 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 9)}`;
  }
  return rawPhone.startsWith('+') ? rawPhone : `+51 ${local}`;
}

export const EmergencyContactsModal: React.FC<EmergencyContactsModalProps> = ({
  visible,
  contacts,
  userLocation,
  hasRealGpsFix,
  destination,
  onClose,
  onAddContact,
  onRemoveContact,
  onRouteSent,
}) => {
  const insets = useSafeAreaInsets();
  const [nameDraft, setNameDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [focusedField, setFocusedField] = useState<'name' | 'phone' | null>(null);

  const handleSave = () => {
    const cleanName = nameDraft.trim();
    const digits = phoneDraft.replace(/\D/g, '');
    if (!cleanName || digits.length < 7) {
      Alert.alert(
        'Datos incompletos',
        'Ingresa el nombre y un número de teléfono válido.'
      );
      return;
    }

    const normalizedPhone = formatPeruPhoneDisplay(digits);
    onAddContact({
      id: `contact_${Date.now()}`,
      name: cleanName,
      phone: normalizedPhone,
    });
    setNameDraft('');
    setPhoneDraft('');
    setFocusedField(null);
    hapticService.success();
  };

  const handleSendRoute = async (contact: EmergencyContact) => {
    hapticService.medium();
    const { latitude, longitude } = userLocation;
    const mapsUrl = `https://maps.google.com/?q=${latitude},${longitude}`;
    const destText = destination
      ? ` rumbo a ${destination.name}`
      : '';
    const gpsNote = hasRealGpsFix ? '' : ' (ubicación aproximada)';

    try {
      await Share.share({
        message: `Hola ${contact.name}, estoy caminando${destText} con SafeMeet${gpsNote}. Sigue mi ubicación en tiempo real aquí: ${mapsUrl}`,
      });
      onRouteSent?.(contact.name);
    } catch {
      Alert.alert(
        'No se pudo compartir',
        'Intenta nuevamente cuando tu dispositivo tenga disponible el menú para compartir.'
      );
    }
  };

  const handleConfirmDelete = (contact: EmergencyContact) => {
    hapticService.light();
    Alert.alert(
      'Eliminar contacto',
      `¿Quieres eliminar a ${contact.name} de tus contactos de emergencia?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => onRemoveContact(contact.id),
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            styles.container,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={() => {
                hapticService.light();
                onClose();
              }}
              style={styles.backBtn}
              hitSlop={8}
              accessibilityLabel="Volver"
            >
              <ArrowLeft size={20} color={colors.textPrimary} />
            </Pressable>

            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>Contactos de emergencia</Text>
              <Text style={styles.headerBreadcrumb}>
                Perfil › Contactos de emergencia
              </Text>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Banner informativo */}
            <View style={styles.infoBanner}>
              <ShieldCheck size={20} color={colors.safe} style={styles.infoIcon} />
              <Text style={styles.infoText}>
                Envía tu ruta en tiempo real con un toque cuando camines por zonas desconocidas.
              </Text>
            </View>

            {/* Lista de contactos */}
            <Text style={styles.sectionHeading}>
              MIS CONTACTOS ({contacts.length})
            </Text>

            {contacts.length > 0 ? (
              <View style={styles.contactsList}>
                {contacts.map((contact, idx) => {
                  const isEven = idx % 2 === 0;
                  const initial = (contact.name.trim()[0] || '?').toUpperCase();
                  return (
                    <View key={contact.id} style={styles.contactCard}>
                      <View
                        style={[
                          styles.avatarBox,
                          {
                            backgroundColor: isEven
                              ? colors.brand500
                              : colors.accent500,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.avatarInitial,
                            {
                              color: isEven
                                ? colors.textPrimary
                                : colors.textInverse,
                            },
                          ]}
                        >
                          {initial}
                        </Text>
                      </View>

                      <View style={styles.contactMeta}>
                        <Text style={styles.contactName} numberOfLines={1}>
                          {contact.name}
                          {contact.relation ? (
                            <Text style={styles.contactRelation}>
                              {' '}
                              · {contact.relation}
                            </Text>
                          ) : null}
                        </Text>
                        <Text style={styles.contactPhone} numberOfLines={1}>
                          {formatPeruPhoneDisplay(contact.phone)}
                        </Text>
                      </View>

                      <Pressable
                        onPress={() => handleSendRoute(contact)}
                        style={({ pressed }) => [
                          styles.sendRouteBtn,
                          pressed && { opacity: 0.85 },
                        ]}
                        accessibilityLabel={`Enviar ruta a ${contact.name}`}
                      >
                        <Send size={14} color={colors.accent500} />
                        <Text style={styles.sendRouteText}>Enviar ruta</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleConfirmDelete(contact)}
                        style={styles.deleteBtn}
                        hitSlop={8}
                        accessibilityLabel={`Eliminar a ${contact.name}`}
                      >
                        <Trash2 size={15} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  Aún no tienes contactos de confianza guardados. Agrega uno abajo para compartir tu ruta al instante.
                </Text>
              </View>
            )}

            {/* Caja punteada: Agregar contacto */}
            <View style={styles.addCard}>
              <View style={styles.addHeader}>
                <Plus size={18} color={colors.accent500} strokeWidth={2.5} />
                <Text style={styles.addTitle}>Agregar contacto</Text>
              </View>

              {/* Input Nombre */}
              <View
                style={[
                  styles.inputWrap,
                  focusedField === 'name' && styles.inputWrapFocused,
                ]}
              >
                <UserIcon size={17} color={colors.textMuted} />
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="Nombre (ej. Papá)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={50}
                  style={styles.textInput}
                  selectionColor={colors.accent500}
                />
              </View>

              {/* Input Teléfono con prefijo PE +51 */}
              <View
                style={[
                  styles.inputWrap,
                  focusedField === 'phone' && styles.inputWrapFocused,
                ]}
              >
                <Text style={styles.prefixText}>PE +51</Text>
                <View style={styles.prefixDivider} />
                <TextInput
                  value={phoneDraft}
                  onChangeText={setPhoneDraft}
                  onFocus={() => setFocusedField('phone')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="956 123 480"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={15}
                  style={styles.textInput}
                  selectionColor={colors.accent500}
                />
              </View>

              <Pressable
                onPress={handleSave}
                style={({ pressed }) => [
                  styles.saveBtn,
                  pressed && { backgroundColor: colors.accent600 },
                ]}
                accessibilityLabel="Guardar contacto"
              >
                <Text style={styles.saveBtnText}>Guardar</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  container: {
    flex: 1,
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 20,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 2,
  },
  headerBreadcrumb: {
    color: colors.textMuted,
    fontSize: 13,
  },
  scrollContent: {
    paddingBottom: 24,
    gap: 18,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(18, 116, 117, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(18, 116, 117, 0.45)',
    borderRadius: radii.lg,
    padding: 14,
  },
  infoIcon: {
    flexShrink: 0,
  },
  infoText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 19,
  },
  sectionHeading: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  contactsList: {
    gap: 12,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 13,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: '800',
  },
  contactMeta: {
    flex: 1,
    minWidth: 0,
  },
  contactName: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  contactRelation: {
    color: colors.textMuted,
    fontWeight: '500',
    fontSize: 13,
  },
  contactPhone: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  sendRouteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    borderRadius: radii.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  sendRouteText: {
    color: colors.accent500,
    fontSize: 12,
    fontWeight: '700',
  },
  deleteBtn: {
    padding: 4,
  },
  emptyBox: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 16,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  addCard: {
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.bgBorder,
    backgroundColor: 'rgba(36, 22, 52, 0.45)',
    padding: 16,
    gap: 12,
    marginTop: 4,
  },
  addHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  addTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    backgroundColor: colors.bgInput,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 14,
  },
  inputWrapFocused: {
    borderWidth: 1.5,
    borderColor: colors.accent500,
  },
  prefixText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  prefixDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.bgBorder,
  },
  textInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  saveBtn: {
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.accent500,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    color: colors.textInverse,
    fontSize: 15,
    fontWeight: '800',
  },
});
