import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Lock, Sparkles, User as UserIcon } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radii } from '../../../core/theme/tokens';
import { AuthInput } from '../components/AuthInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { TEST_ACCOUNTS, useAuthStore } from '../../../store/useAuthStore';
import { hapticService } from '../../../services/hapticService';
import type { AuthStackParamList } from '../../../app/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const { login, loginWithTestAccount, isLoading, error, clearError } =
    useAuthStore();

  const handleLogin = async () => {
    clearError();
    const ok = await login({ identifier, password });
    if (ok) {
      hapticService.success();
    } else {
      hapticService.error();
    }
  };

  const handleQuickTestLogin = async (accountId: string) => {
    clearError();
    hapticService.light();
    const ok = await loginWithTestAccount(accountId);
    if (ok) {
      hapticService.success();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['rgba(18, 116, 117, 0.25)', 'rgba(23, 17, 35, 0)']}
        style={styles.topGlow}
        pointerEvents="none"
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo & Brand */}
          <View style={styles.brandSection}>
            <View style={styles.logoHalo}>
              <Image
                source={require('../../../../assets/logoSafeMeet.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.brandTitle}>
              Safe<Text style={styles.brandAccent}>Meet</Text>
            </Text>
            <Text style={styles.brandSubtitle}>
              Rutas seguras y encuentros sin riesgo
            </Text>
          </View>

          {/* Form */}
          <View style={styles.formSection}>
            <Text style={styles.heading}>Inicia sesión</Text>

            <AuthInput
              label="Correo o teléfono"
              placeholder="peaton.lima@correo.com"
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                if (error) clearError();
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon={<UserIcon size={18} color={colors.textMuted} />}
            />

            <AuthInput
              label="Contraseña"
              placeholder="••••••••••"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (error) clearError();
              }}
              isPassword
              leftIcon={<Lock size={18} color={colors.textMuted} />}
            />

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            ) : null}

            <PrimaryButton
              title="Ingresar"
              onPress={handleLogin}
              loading={isLoading}
              style={styles.submitButton}
            />

            {/* Quick Test Accounts */}
            <View style={styles.testSection}>
              <View style={styles.testHeader}>
                <Sparkles size={14} color={colors.accent500} />
                <Text style={styles.testHeaderText}>
                  Acceso rápido (Cuentas de prueba)
                </Text>
              </View>

              <View style={styles.testList}>
                {TEST_ACCOUNTS.map((acc) => (
                  <Pressable
                    key={acc.id}
                    onPress={() => handleQuickTestLogin(acc.id)}
                    disabled={isLoading}
                    style={({ pressed }) => [
                      styles.testChip,
                      pressed && styles.testChipPressed,
                    ]}
                  >
                    <View style={styles.testAvatar}>
                      <Text style={styles.testAvatarText}>
                        {acc.name.charAt(0)}
                      </Text>
                    </View>
                    <View style={styles.testInfo}>
                      <Text style={styles.testName}>{acc.name}</Text>
                      <Text style={styles.testIdentifier} numberOfLines={1}>
                        {acc.identifier}
                      </Text>
                    </View>
                    <Text style={styles.testAction}>Entrar</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* Bottom Link */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>¿No tienes cuenta? </Text>
            <Pressable
              onPress={() => {
                clearError();
                navigation.navigate('Register');
              }}
              hitSlop={10}
            >
              <Text style={styles.footerLink}>Crear cuenta</Text>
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
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 280,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: 28,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoHalo: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: 'rgba(18, 116, 117, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(18, 116, 117, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  logo: {
    width: 58,
    height: 58,
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  brandAccent: {
    color: colors.accent500,
  },
  brandSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  formSection: {
    width: '100%',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 20,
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
    marginTop: 8,
  },
  testSection: {
    marginTop: 24,
    backgroundColor: 'rgba(55, 34, 72, 0.45)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    padding: 14,
  },
  testHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  testHeaderText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  testList: {
    gap: 8,
  },
  testChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.bgInput,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  testChipPressed: {
    borderColor: colors.accent500,
    backgroundColor: '#2B1B3D',
  },
  testAvatar: {
    width: 30,
    height: 30,
    borderRadius: radii.full,
    backgroundColor: colors.brand500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testAvatarText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '800',
  },
  testInfo: {
    flex: 1,
  },
  testName: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  testIdentifier: {
    color: colors.textMuted,
    fontSize: 11,
  },
  testAction: {
    color: colors.accent500,
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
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
