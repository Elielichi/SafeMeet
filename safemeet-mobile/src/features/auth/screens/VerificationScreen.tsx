import React, { useEffect, useState } from 'react';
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
import { ArrowLeft, Mail, MessageSquare, Timer } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radii } from '../../../core/theme/tokens';
import { OtpCodeInput } from '../components/OtpCodeInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { useAuthStore } from '../../../store/useAuthStore';
import { hapticService } from '../../../services/hapticService';
import type { AuthStackParamList } from '../../../app/navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Verification'>;

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, '0');
  const sec = (totalSec % 60).toString().padStart(2, '0');
  return `${min}:${sec}`;
}

export const VerificationScreen: React.FC<Props> = ({ navigation }) => {
  const [code, setCode] = useState('');
  const [remainingMs, setRemainingMs] = useState(10 * 60 * 1000);
  const [resentNotice, setResentNotice] = useState(false);

  const { pendingVerification, verifyCode, resendCode, isLoading, error, clearError } =
    useAuthStore();

  useEffect(() => {
    const update = () => {
      if (!pendingVerification) return;
      setRemainingMs(Math.max(0, pendingVerification.expiresAt - Date.now()));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [pendingVerification]);

  const handleVerify = async () => {
    clearError();
    const ok = await verifyCode(code);
    if (ok) {
      hapticService.success();
    } else {
      hapticService.error();
    }
  };

  const handleResend = async () => {
    hapticService.light();
    setCode('');
    await resendCode();
    setResentNotice(true);
    setTimeout(() => setResentNotice(false), 3000);
  };

  const isEmail = pendingVerification?.method !== 'phone';
  const targetIdentifier = pendingVerification?.identifier || 'tu cuenta';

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
          <Text style={styles.topBarTitle}>Verificación</Text>
          <View style={styles.topBarSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.centerContent}>
            <View style={styles.iconCard}>
              {isEmail ? (
                <Mail size={34} color={colors.accent500} />
              ) : (
                <MessageSquare size={34} color={colors.accent500} />
              )}
            </View>

            <Text style={styles.title}>
              {isEmail ? 'Revisa tu correo' : 'Revisa tus mensajes'}
            </Text>
            <Text style={styles.subtitle}>
              Enviamos un código de 6 dígitos a{'\n'}
              <Text style={styles.identifierText}>{targetIdentifier}</Text>
            </Text>

            <View style={styles.otpContainer}>
              <OtpCodeInput
                value={code}
                onChange={(val) => {
                  setCode(val);
                  if (error) clearError();
                }}
              />
            </View>

            <View style={styles.timerPill}>
              <Timer size={14} color={colors.accent500} />
              <Text style={styles.timerText}>
                El código vence en {formatRemaining(remainingMs)}
              </Text>
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            ) : null}

            {resentNotice ? (
              <View style={styles.successBanner}>
                <Text style={styles.successBannerText}>
                  Nuevo código enviado correctamente.
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.bottomSection}>
            <PrimaryButton
              title="Verificar y activar cuenta"
              onPress={handleVerify}
              loading={isLoading}
              disabled={code.length < 6}
            />

            <View style={styles.footer}>
              <Text style={styles.footerText}>¿No llegó? </Text>
              <Pressable onPress={handleResend} hitSlop={10}>
                <Text style={styles.footerLink}>Reenviar código</Text>
              </Pressable>
            </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 28,
  },
  centerContent: {
    alignItems: 'center',
  },
  iconCard: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: 'rgba(18, 116, 117, 0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(18, 116, 117, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 28,
  },
  identifierText: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  otpContainer: {
    width: '100%',
    marginBottom: 22,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.bgBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    marginBottom: 16,
  },
  timerText: {
    color: colors.accent500,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBanner: {
    width: '100%',
    backgroundColor: 'rgba(204, 65, 19, 0.14)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 8,
  },
  errorBannerText: {
    color: '#FF7A52',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  successBanner: {
    width: '100%',
    backgroundColor: 'rgba(167, 212, 155, 0.14)',
    borderWidth: 1,
    borderColor: colors.safe,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 8,
  },
  successBannerText: {
    color: colors.safe,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  bottomSection: {
    width: '100%',
    marginTop: 24,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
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
