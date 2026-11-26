import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '../../../core/theme/tokens';

interface PasswordStrengthMeterProps {
  password: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
}) => {
  const { score, label, barColor } = useMemo(() => {
    if (!password) {
      return {
        score: 0,
        label: 'Mínimo 8 caracteres · letras, números y un símbolo',
        barColor: colors.bgBorder,
      };
    }

    let pts = 0;
    if (password.length >= 8) pts += 1;
    if (/[a-zA-Z]/.test(password) && /\d/.test(password)) pts += 1;
    if (/[^a-zA-Z0-9]/.test(password)) pts += 1;
    if (password.length >= 11) pts += 1;

    if (pts <= 1) {
      return {
        score: 1,
        label: 'Contraseña débil · agrega números y un símbolo',
        barColor: colors.danger,
      };
    }
    if (pts === 2) {
      return {
        score: 2,
        label: 'Contraseña media · agrega un símbolo o más longitud',
        barColor: colors.warning,
      };
    }
    return {
      score: pts,
      label: 'Contraseña segura · letras, números y un símbolo',
      barColor: colors.safe,
    };
  }, [password]);

  return (
    <View style={styles.container}>
      <View style={styles.barsRow}>
        {[1, 2, 3, 4].map((segment) => (
          <View
            key={segment}
            style={[
              styles.segment,
              {
                backgroundColor:
                  score >= segment ? barColor : colors.bgElevated,
              },
            ]}
          />
        ))}
      </View>
      <Text
        style={[
          styles.helperText,
          score >= 3 && { color: colors.safe },
          score === 1 && { color: colors.danger },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: -6,
    marginBottom: 18,
  },
  barsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: radii.full,
  },
  helperText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
