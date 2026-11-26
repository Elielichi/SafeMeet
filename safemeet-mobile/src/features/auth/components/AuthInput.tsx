import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { colors, radii } from '../../../core/theme/tokens';

interface AuthInputProps extends TextInputProps {
  label: string;
  leftIcon?: React.ReactNode;
  isPassword?: boolean;
  errorText?: string;
}

export const AuthInput: React.FC<AuthInputProps> = ({
  label,
  leftIcon,
  isPassword = false,
  errorText,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const [obscure, setObscure] = useState(isPassword);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputWrapper,
          focused && styles.inputFocused,
          Boolean(errorText) && styles.inputError,
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}

        <TextInput
          {...rest}
          secureTextEntry={isPassword ? obscure : false}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent500}
          style={styles.input}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />

        {isPassword ? (
          <Pressable
            onPress={() => setObscure((prev) => !prev)}
            hitSlop={12}
            style={styles.eyeButton}
            accessibilityLabel={obscure ? 'Mostrar contraseña' : 'Ocultar contraseña'}
          >
            {obscure ? (
              <EyeOff size={20} color={colors.textMuted} />
            ) : (
              <Eye size={20} color={colors.textSecondary} />
            )}
          </Pressable>
        ) : null}
      </View>

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    backgroundColor: colors.bgInput,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.bgBorder,
    paddingHorizontal: 14,
  },
  inputFocused: {
    borderColor: colors.accent500,
    backgroundColor: '#2B1B3D',
  },
  inputError: {
    borderColor: colors.danger,
  },
  leftIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 15,
    height: '100%',
  },
  eyeButton: {
    paddingLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    marginTop: 6,
    fontWeight: '500',
  },
});
