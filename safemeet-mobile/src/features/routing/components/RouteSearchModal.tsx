import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Crosshair,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';
import type { Coordinates } from '../../../store/useLocationStore';
import {
  formatDistanceLabel,
  LIMA_PLACES_CATALOG,
  PlaceSuggestion,
  searchPlaces,
} from '../services/routingService';
import { hapticService } from '../../../services/hapticService';

interface RouteSearchModalProps {
  visible: boolean;
  userLocation: Coordinates;
  initialDestination: PlaceSuggestion | null;
  isCalculating: boolean;
  onClose: () => void;
  onSelectDestination: (place: PlaceSuggestion) => void;
  onCalculateRoute: (destination: PlaceSuggestion) => void;
}

export const RouteSearchModal: React.FC<RouteSearchModalProps> = ({
  visible,
  userLocation,
  initialDestination,
  isCalculating,
  onClose,
  onSelectDestination,
  onCalculateRoute,
}) => {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PlaceSuggestion | null>(
    initialDestination
  );
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelected(initialDestination);
      setQuery(initialDestination ? initialDestination.name : '');
    }
  }, [visible, initialDestination]);

  useEffect(() => {
    let active = true;
    if (query.trim().length < 3) {
      // Mostrar sugerencias populares cercanas cuando aún no escribe 3 caracteres
      setSuggestions(
        LIMA_PLACES_CATALOG.slice(0, 4).map((p) => ({
          ...p,
          distanceMeters: undefined,
        }))
      );
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      const res = await searchPlaces(query, userLocation);
      if (active) {
        setSuggestions(res);
        setSearching(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, userLocation]);

  const handlePickPlace = (place: PlaceSuggestion) => {
    hapticService.light();
    setSelected(place);
    setQuery(place.name);
    onSelectDestination(place);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.container, { paddingTop: insets.top + 10 }]}>
          {/* Top Search Card */}
          <View style={styles.searchCard}>
            <View style={styles.cardHeader}>
              <Pressable onPress={onClose} style={styles.backBtn} hitSlop={10}>
                <ArrowLeft size={20} color={colors.textPrimary} />
              </Pressable>

              <View style={styles.dotsColumn}>
                <View style={styles.originDot} />
                <View style={styles.dottedLine} />
                <MapPin size={15} color={colors.accent500} />
              </View>

              <View style={styles.inputsColumn}>
                <View style={styles.originBox}>
                  <Crosshair size={15} color={colors.safe} />
                  <Text style={styles.originText}>Mi ubicación actual</Text>
                </View>

                <View style={styles.destBox}>
                  <TextInput
                    value={query}
                    onChangeText={(text) => {
                      setQuery(text);
                      if (selected && text !== selected.name) {
                        setSelected(null);
                      }
                    }}
                    placeholder="¿A dónde vas? (mín. 3 letras)"
                    placeholderTextColor={colors.textMuted}
                    style={styles.destInput}
                    autoFocus
                    selectionColor={colors.accent500}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* Suggestions List */}
          <View style={styles.suggestionsCard}>
            <View style={styles.suggestionsHeader}>
              <Text style={styles.suggestionsTitle}>
                {query.trim().length >= 3
                  ? 'SUGERENCIAS'
                  : 'DESTINOS FRECUENTES EN LIMA'}
              </Text>
              {searching ? (
                <ActivityIndicator size="small" color={colors.accent500} />
              ) : null}
            </View>

            <FlatList
              data={suggestions}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              ListEmptyComponent={
                !searching ? (
                  <Text style={styles.emptyText}>
                    No se encontraron lugares para &quot;{query}&quot;.
                  </Text>
                ) : undefined
              }
              renderItem={({ item }) => {
                const isSelected = selected?.id === item.id;
                return (
                  <Pressable
                    onPress={() => handlePickPlace(item)}
                    style={[
                      styles.suggestionRow,
                      isSelected && styles.suggestionRowActive,
                    ]}
                  >
                    <View style={styles.pinBadge}>
                      <MapPin size={16} color={colors.accent500} />
                    </View>
                    <View style={styles.suggestionInfo}>
                      <Text style={styles.suggestionName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.suggestionSub} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    </View>
                    {typeof item.distanceMeters === 'number' ? (
                      <Text style={styles.distanceLabel}>
                        {formatDistanceLabel(item.distanceMeters)}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </View>

          {/* Bottom Calculate CTA */}
          <View
            style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}
          >
            <Pressable
              disabled={!selected || isCalculating}
              onPress={() => {
                if (!selected) return;
                hapticService.medium();
                onCalculateRoute(selected);
              }}
              style={({ pressed }) => [
                styles.calculateBtn,
                (!selected || isCalculating) && styles.calculateBtnDisabled,
                pressed && selected && { opacity: 0.9 },
              ]}
            >
              {isCalculating ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <>
                  <SlidersHorizontal size={18} color={colors.textInverse} />
                  <Text style={styles.calculateBtnText}>
                    Calcular ruta segura
                  </Text>
                </>
              )}
            </Pressable>
            {!selected ? (
              <Text style={styles.hintText}>
                Elige un destino para continuar
              </Text>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 9, 24, 0.96)',
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  searchCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 14,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  originDot: {
    width: 10,
    height: 10,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.safe,
    backgroundColor: colors.bgBase,
  },
  dottedLine: {
    width: 2,
    height: 28,
    backgroundColor: colors.bgBorder,
  },
  inputsColumn: {
    flex: 1,
    gap: 10,
  },
  originBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    backgroundColor: colors.bgInput,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 12,
  },
  originText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  destBox: {
    height: 46,
    backgroundColor: colors.bgInput,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.accent500,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  destInput: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  suggestionsCard: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 16,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  suggestionsTitle: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  separator: {
    height: 1,
    backgroundColor: colors.bgBorder,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: radii.md,
  },
  suggestionRowActive: {
    backgroundColor: 'rgba(211, 217, 73, 0.1)',
  },
  pinBadge: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionInfo: {
    flex: 1,
  },
  suggestionName: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  suggestionSub: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  distanceLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
  },
  footer: {
    paddingTop: 14,
    gap: 8,
  },
  calculateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 54,
    borderRadius: radii.lg,
    backgroundColor: colors.accent500,
  },
  calculateBtnDisabled: {
    backgroundColor: colors.bgElevated,
    opacity: 0.65,
  },
  calculateBtnText: {
    color: colors.textInverse,
    fontSize: 16,
    fontWeight: '700',
  },
  hintText: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});
