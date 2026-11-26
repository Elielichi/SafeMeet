import React, { useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radii } from '../../../core/theme/tokens';

interface OtpCodeInputProps {
  value: string;
  onChange: (val: string) => void;
  length?: number;
}

export const OtpCodeInput: React.FC<OtpCodeInputProps> = ({
  value,
  onChange,
  length = 6,
}) => {
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleChangeText = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '').slice(0, length);
    onChange(digitsOnly);
  };

  return (
    <Pressable
      onPress={() => inputRef.current?.focus()}
      style={styles.wrapper}
      accessibilityLabel="Código de verificación de 6 dígitos"
    >
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChangeText}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus
        style={styles.hiddenInput}
      />

      <View style={styles.boxesRow}>
        {Array.from({ length }).map((_, idx) => {
          const digit = value[idx] || '';
          const isActive =
            idx === value.length ||
            (value.length === length && idx === length - 1);

          return (
            <View
              key={idx}
              style={[
                styles.box,
                Boolean(digit) && styles.boxFilled,
                isActive && styles.boxActive,
              ]}
            >
              <Text style={styles.digit}>{digit}</Text>
              {isActive && !digit ? <View style={styles.cursor} /> : null}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  boxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
    maxWidth: 340,
  },
  box: {
    flex: 1,
    height: 58,
    borderRadius: radii.md,
    backgroundColor: colors.bgInput,
    borderWidth: 1.5,
    borderColor: colors.bgBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    backgroundColor: '#2A1A3D',
    borderColor: '#5D4073',
  },
  boxActive: {
    borderColor: colors.accent500,
    shadowColor: colors.accent500,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
  },
  digit: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  cursor: {
    width: 2,
    height: 24,
    backgroundColor: colors.accent500,
    borderRadius: 1,
  },
});
