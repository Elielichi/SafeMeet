import React from 'react';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../../core/theme/tokens';
import { useAuthStore } from '../../store/useAuthStore';
import { OnboardingScreen } from '../../features/onboarding/screens/OnboardingScreen';
import { LoginScreen } from '../../features/auth/screens/LoginScreen';
import { RegisterScreen } from '../../features/auth/screens/RegisterScreen';
import { VerificationScreen } from '../../features/auth/screens/VerificationScreen';
import { MapHomeScreen } from '../../features/map/screens/MapHomeScreen';
import type { AuthStackParamList, MainStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

const SafeMeetNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent500,
    background: colors.bgBase,
    card: colors.bgElevated,
    text: colors.textPrimary,
    border: colors.bgBorder,
    notification: colors.danger,
  },
};

export const RootNavigator: React.FC = () => {
  const hasCompletedOnboarding = useAuthStore((s) => s.hasCompletedOnboarding);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <NavigationContainer theme={SafeMeetNavigationTheme}>
      {!hasCompletedOnboarding ? (
        <OnboardingScreen />
      ) : !isAuthenticated ? (
        <AuthStack.Navigator
          initialRouteName="Login"
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: colors.bgBase },
          }}
        >
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen name="Verification" component={VerificationScreen} />
        </AuthStack.Navigator>
      ) : (
        <MainStack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bgBase },
          }}
        >
          <MainStack.Screen name="MapHome" component={MapHomeScreen} />
        </MainStack.Navigator>
      )}
    </NavigationContainer>
  );
};
