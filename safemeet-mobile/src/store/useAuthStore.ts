import { create } from 'zustand';

export type RegisterMethod = 'email' | 'phone';

export interface User {
  id: string;
  name: string;
  identifier: string;
  method: RegisterMethod;
  verified: boolean;
}

export interface TestAccount {
  id: string;
  name: string;
  identifier: string;
  password: string;
  method: RegisterMethod;
  label: string;
}

export const TEST_ACCOUNTS: TestAccount[] = [
  {
    id: 'usr_test_01',
    name: 'Elina Plasencia',
    identifier: 'elina@safemeet.pe',
    password: 'SafeMeet2026!',
    method: 'email',
    label: 'Peatón · Correo',
  },
  {
    id: 'usr_test_02',
    name: 'Juan Morales',
    identifier: 'juan@safemeet.pe',
    password: 'SafeMeet2026!',
    method: 'email',
    label: 'Peatón · Correo',
  },
  {
    id: 'usr_test_03',
    name: 'Sara Angulo',
    identifier: '+51987654321',
    password: 'SafeMeet2026!',
    method: 'phone',
    label: 'Peatón · Celular',
  },
];

interface PendingVerification {
  identifier: string;
  method: RegisterMethod;
  expiresAt: number;
}

interface AuthState {
  hasCompletedOnboarding: boolean;
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  pendingVerification: PendingVerification | null;
  isLoading: boolean;
  error: string | null;

  completeOnboarding: () => void;
  clearError: () => void;
  register: (params: {
    identifier: string;
    password: string;
    method: RegisterMethod;
  }) => Promise<boolean>;
  verifyCode: (code: string) => Promise<boolean>;
  resendCode: () => Promise<void>;
  login: (params: { identifier: string; password: string }) => Promise<boolean>;
  loginWithTestAccount: (accountId: string) => Promise<boolean>;
  logout: () => void;
}

const TEN_MINUTES_MS = 10 * 60 * 1000;

export const useAuthStore = create<AuthState>((set, get) => ({
  hasCompletedOnboarding: false,
  isAuthenticated: false,
  user: null,
  token: null,
  pendingVerification: null,
  isLoading: false,
  error: null,

  completeOnboarding: () => set({ hasCompletedOnboarding: true }),

  clearError: () => set({ error: null }),

  register: async ({ identifier, password, method }) => {
    set({ isLoading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 650));

    const trimmed = identifier.trim();
    if (!trimmed) {
      set({
        isLoading: false,
        error: method === 'email' ? 'Ingresa un correo válido.' : 'Ingresa un número de teléfono válido.',
      });
      return false;
    }

    if (method === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      set({ isLoading: false, error: 'El formato del correo electrónico no es válido.' });
      return false;
    }

    if (method === 'phone' && trimmed.replace(/\D/g, '').length < 9) {
      set({ isLoading: false, error: 'Ingresa un número celular válido de al menos 9 dígitos.' });
      return false;
    }

    if (password.length < 8) {
      set({ isLoading: false, error: 'La contraseña debe tener al menos 8 caracteres.' });
      return false;
    }

    set({
      isLoading: false,
      pendingVerification: {
        identifier: trimmed,
        method,
        expiresAt: Date.now() + TEN_MINUTES_MS,
      },
    });
    return true;
  },

  verifyCode: async (code) => {
    set({ isLoading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 550));

    const pending = get().pendingVerification;
    if (!pending) {
      set({ isLoading: false, error: 'No hay una verificación pendiente.' });
      return false;
    }

    if (Date.now() > pending.expiresAt) {
      set({ isLoading: false, error: 'El código ha expirado. Solicita uno nuevo.' });
      return false;
    }

    if (code.trim().length !== 6 || !/^\d{6}$/.test(code.trim())) {
      set({ isLoading: false, error: 'Ingresa el código completo de 6 dígitos.' });
      return false;
    }

    // Mock acceptance for MVP: any 6-digit code except 000000
    if (code.trim() === '000000') {
      set({ isLoading: false, error: 'Código incorrecto. Intenta nuevamente.' });
      return false;
    }

    set({
      isLoading: false,
      isAuthenticated: true,
      pendingVerification: null,
      token: 'mock_jwt_safemeet_mvp_token',
      user: {
        id: 'usr_lima_001',
        name: 'Peatón SafeMeet',
        identifier: pending.identifier,
        method: pending.method,
        verified: true,
      },
    });
    return true;
  },

  resendCode: async () => {
    const pending = get().pendingVerification;
    if (!pending) return;
    set({ isLoading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 400));
    set({
      isLoading: false,
      pendingVerification: {
        ...pending,
        expiresAt: Date.now() + TEN_MINUTES_MS,
      },
    });
  },

  login: async ({ identifier, password }) => {
    set({ isLoading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 650));

    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      set({ isLoading: false, error: 'Completa tu correo/teléfono y contraseña.' });
      return false;
    }

    const matchedTest = TEST_ACCOUNTS.find(
      (acc) => acc.identifier.toLowerCase() === trimmed.toLowerCase()
    );

    if (matchedTest) {
      if (matchedTest.password !== password) {
        set({
          isLoading: false,
          error: 'Contraseña incorrecta para la cuenta de prueba.',
        });
        return false;
      }

      set({
        isLoading: false,
        isAuthenticated: true,
        token: `mock_jwt_${matchedTest.id}`,
        user: {
          id: matchedTest.id,
          name: matchedTest.name,
          identifier: matchedTest.identifier,
          method: matchedTest.method,
          verified: true,
        },
      });
      return true;
    }

    if (password.length < 6) {
      set({ isLoading: false, error: 'Credenciales inválidas. Verifica tu contraseña.' });
      return false;
    }

    const isEmail = trimmed.includes('@');
    set({
      isLoading: false,
      isAuthenticated: true,
      token: 'mock_jwt_safemeet_mvp_token',
      user: {
        id: 'usr_lima_001',
        name: 'Peatón SafeMeet',
        identifier: trimmed,
        method: isEmail ? 'email' : 'phone',
        verified: true,
      },
    });
    return true;
  },

  loginWithTestAccount: async (accountId) => {
    const account = TEST_ACCOUNTS.find((acc) => acc.id === accountId);
    if (!account) return false;

    set({ isLoading: true, error: null });
    await new Promise((resolve) => setTimeout(resolve, 350));

    set({
      isLoading: false,
      isAuthenticated: true,
      token: `mock_jwt_${account.id}`,
      user: {
        id: account.id,
        name: account.name,
        identifier: account.identifier,
        method: account.method,
        verified: true,
      },
    });
    return true;
  },

  logout: () =>
    set({
      isAuthenticated: false,
      user: null,
      token: null,
      error: null,
    }),
}));
