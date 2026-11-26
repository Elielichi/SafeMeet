import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Check,
  Lock,
  Mail,
  Phone,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radii } from '../../../core/theme/tokens';
import { AuthInput } from '../components/AuthInput';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';
import { PrimaryButton } from '../components/PrimaryButton';
import { RegisterMethod, useAuthStore } from '../../../store/useAuthStore';
import { hapticService } from '../../../services/hapticService';
import type { AuthStackParamList } from '../../../app/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const [method, setMethod] = useState<RegisterMethod>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const { register, isLoading, error, clearError } = useAuthStore();

  const handleMethodChange = (nextMethod: RegisterMethod) => {
    if (nextMethod === method) return;
    hapticService.light();
    setMethod(nextMethod);
    setIdentifier('');
    setLocalError(null);
    clearError();
  };

  const handleRegister = async () => {
    setLocalError(null);
    clearError();

    if (!acceptedTerms) {
      hapticService.error();
      setLocalError('Debes aceptar los Términos de uso y la Política de privacidad.');
      return;
    }

    const ok = await register({ identifier, password, method });
    if (ok) {
      hapticService.success();
      navigation.navigate('Verification');
    } else {
      hapticService.error();
    }
  };

  const displayError = localError || error;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => {
              clearError();
              navigation.goBack();
            }}
            style={styles.backButton}
            hitSlop={10}
            accessibilityLabel="Volver"
          >
            <ArrowLeft size={20} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.topBarTitle}>Crear cuenta</Text>
          <View style={styles.topBarSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Únete a SafeMeet</Text>
          <Text style={styles.subtitle}>
            Camina por rutas más seguras y alerta a otros peatones.
          </Text>

          {/* Segmented Toggle: Correo | Teléfono */}
          <View style={styles.segmentedControl}>
            <Pressable
              onPress={() => handleMethodChange('email')}
              style={[
                styles.segmentButton,
                method === 'email' && styles.segmentButtonActive,
              ]}
            >
              <Mail
                size={16}
                color={method === 'email' ? colors.accent500 : colors.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  method === 'email' && styles.segmentTextActive,
                ]}
              >
                Correo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleMethodChange('phone')}
              style={[
                styles.segmentButton,
                method === 'phone' && styles.segmentButtonActive,
              ]}
            >
              <Phone
                size={16}
                color={method === 'phone' ? colors.accent500 : colors.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  method === 'phone' && styles.segmentTextActive,
                ]}
              >
                Teléfono
              </Text>
            </Pressable>
          </View>

          {/* Identifier Input */}
          <AuthInput
            label={method === 'email' ? 'Correo electrónico' : 'Número celular'}
            placeholder={
              method === 'email' ? 'peaton.lima@correo.com' : '+51 999 888 777'
            }
            value={identifier}
            onChangeText={(text) => {
              setIdentifier(text);
              setLocalError(null);
              if (error) clearError();
            }}
            keyboardType={method === 'email' ? 'email-address' : 'phone-pad'}
            autoCapitalize="none"
            autoCorrect={false}
            leftIcon={
              method === 'email' ? (
                <Mail size={18} color={colors.textMuted} />
              ) : (
                <Phone size={18} color={colors.textMuted} />
              )
            }
          />

          {/* Password Input & Strength Meter */}
          <AuthInput
            label="Contraseña"
            placeholder="••••••••••"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setLocalError(null);
              if (error) clearError();
            }}
            isPassword
            leftIcon={<Lock size={18} color={colors.textMuted} />}
          />

          <PasswordStrengthMeter password={password} />

          {/* Terms Checkbox */}
          <Pressable
            onPress={() => {
              hapticService.light();
              setAcceptedTerms((prev) => !prev);
              setLocalError(null);
            }}
            style={styles.termsRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptedTerms }}
          >
            <View
              style={[
                styles.checkbox,
                acceptedTerms && styles.checkboxChecked,
              ]}
            >
              {acceptedTerms ? (
                <Check size={14} color={colors.textInverse} strokeWidth={3} />
              ) : null}
            </View>
            <Text style={styles.termsText}>
              Acepto los{' '}
              <Text style={styles.termsBold}>Términos de uso</Text> y la{' '}
              <Text style={styles.termsBold}>Política de privacidad</Text>
            </Text>
          </Pressable>

          {displayError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{displayError}</Text>
            </View>
          ) : null}

          <PrimaryButton
            title="Registrar"
            onPress={handleRegister}
            loading={isLoading}
            style={styles.submitButton}
          />

          <View style={styles.footer}>
            <Text style={styles.footerText}>¿Ya tienes cuenta? </Text>
            <Pressable
              onPress={() => {
                clearError();
                navigation.navigate('Login');
              }}
              hitSlop={10}
            >
              <Text style={styles.footerLink}>Inicia sesión</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  topBarSpacer: {
    width: 40,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 22,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 4,
    marginBottom: 20,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: radii.md,
  },
  segmentButtonActive: {
    backgroundColor: colors.bgElevated,
  },
  segmentText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: colors.textPrimary,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 22,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.bgBorder,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: colors.accent500,
    borderColor: colors.accent500,
  },
  termsText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  termsBold: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  errorBanner: {
    backgroundColor: 'rgba(204, 65, 19, 0.14)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  errorBannerText: {
    color: '#FF7A52',
    fontSize: 13,
    fontWeight: '600',
  },
  submitButton: {
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  footerLink: {
    color: colors.accent500,
    fontSize: 14,
    fontWeight: '700',
  },
});
