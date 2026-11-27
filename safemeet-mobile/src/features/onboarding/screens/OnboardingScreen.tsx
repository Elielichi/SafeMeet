import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii } from '../../../core/theme/tokens';
import { PrimaryButton } from '../../auth/components/PrimaryButton';
import { useAuthStore } from '../../../store/useAuthStore';
import { hapticService } from '../../../services/hapticService';

const { width } = Dimensions.get('window');

interface OnboardingSlide {
  id: string;
  badge: string;
  badgeColor: string;
  title: string;
  description: string;
  image: ImageSourcePropType;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'routing',
    badge: 'Enrutamiento Seguro',
    badgeColor: colors.safe,
    title: 'Camina por rutas más seguras',
    description:
      'Calculamos trayectos peatonales que esquivan calles con reportes de riesgo o poca iluminación en tiempo real.',
    image: require('../../../../assets/onboarding/onboarding_1_routing.jpg'),
  },
  {
    id: 'crowdsourcing',
    badge: 'Inteligencia Colectiva',
    badgeColor: colors.accent500,
    title: 'Alerta a otros peatones en 3 toques',
    description:
      'Reporta zonas oscuras, inseguras o incidentes al instante para mantener el mapa vivo y proteger a tu comunidad.',
    image: require('../../../../assets/onboarding/onboarding_2_crowdsourcing.jpg'),
  },
  {
    id: 'group',
    badge: 'Encuentros Grupales',
    badgeColor: colors.accent500,
    title: 'Reúnete en un punto medio seguro',
    description:
      'Crea o únete a una sala grupal, calcula el punto equitativo libre de alertas y elige un local seguro para todos.',
    image: require('../../../../assets/onboarding/onboarding_4_group.jpg'),
  },
  {
    id: 'emergency',
    badge: 'Red de Confianza',
    badgeColor: colors.brand600,
    title: 'Comparte tu recorrido y viaja tranquilo',
    description:
      'Agrega contactos de emergencia, envía tu ubicación en vivo en un toque y activa el botón SOS cuando lo necesites.',
    image: require('../../../../assets/onboarding/onboarding_3_emergency.jpg'),
  },
];

export const OnboardingScreen: React.FC = () => {
  const flatListRef = useRef<FlatList<OnboardingSlide>>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      const idx = viewableItems[0]?.index;
      if (typeof idx === 'number') {
        setCurrentIndex(idx);
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      hapticService.light();
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      hapticService.success();
      completeOnboarding();
    }
  };

  const handleSkip = () => {
    hapticService.light();
    completeOnboarding();
  };

  const isLastSlide = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header with SafeMeet Logo */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../../../assets/logoSafeMeet.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.brandText}>
            Safe<Text style={styles.brandAccent}>Meet</Text>
          </Text>
        </View>

        {!isLastSlide ? (
          <Pressable onPress={handleSkip} hitSlop={12} style={styles.skipButton}>
            <Text style={styles.skipText}>Omitir</Text>
          </Pressable>
        ) : (
          <View style={styles.skipPlaceholder} />
        )}
      </View>

      {/* Carousel */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <View style={styles.imageContainer}>
              <Image
                source={item.image}
                style={styles.illustration}
                resizeMode="cover"
              />
            </View>

            <View
              style={[
                styles.badge,
                {
                  borderColor: `${item.badgeColor}55`,
                  backgroundColor: `${item.badgeColor}18`,
                },
              ]}
            >
              <View
                style={[styles.badgeDot, { backgroundColor: item.badgeColor }]}
              />
              <Text style={[styles.badgeText, { color: item.badgeColor }]}>
                {item.badge}
              </Text>
            </View>

            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}
      />

      {/* Footer: Dots + Primary CTA */}
      <View style={styles.footer}>
        <View style={styles.pagination}>
          {SLIDES.map((slide, idx) => {
            const active = idx === currentIndex;
            return (
              <View
                key={slide.id}
                style={[
                  styles.dot,
                  active ? styles.dotActive : styles.dotInactive,
                ]}
              />
            );
          })}
        </View>

        <PrimaryButton
          title={isLastSlide ? 'Comenzar' : 'Siguiente'}
          onPress={handleNext}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 34,
    height: 34,
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  brandAccent: {
    color: colors.accent500,
  },
  skipButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
  },
  skipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  skipPlaceholder: {
    width: 60,
  },
  slide: {
    width,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  imageContainer: {
    width: Math.min(width - 64, 300),
    height: Math.min(width - 64, 300),
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.bgBorder,
    backgroundColor: colors.bgBase,
    marginBottom: 28,
    shadowColor: colors.brand500,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  illustration: {
    width: '100%',
    height: '100%',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
    marginBottom: 16,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 32,
  },
  description: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 8,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    paddingTop: 12,
    gap: 20,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: radii.full,
  },
  dotActive: {
    width: 28,
    backgroundColor: colors.accent500,
  },
  dotInactive: {
    width: 8,
    backgroundColor: colors.bgBorder,
  },
});
