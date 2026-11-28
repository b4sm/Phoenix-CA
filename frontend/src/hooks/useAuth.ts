'use client';

import { create } from 'zustand';
import { getMe, login as apiLogin, saveToken, clearToken } from '@/lib/auth';
import type { User } from '@/types';

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  initialize: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: false,
  initialized: false,

  login: async (username, password) => {
    set({ loading: true });
    try {
      const tokens = await apiLogin(username, password);
      saveToken(tokens.access_token);
      const user = await getMe();
      set({ user, loading: false });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: () => {
    clearToken();
    set({ user: null });
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  },

  initialize: async () => {
    const { getToken } = await import('@/lib/auth');
    const token = getToken();
    if (!token) {
      set({ initialized: true });
      return;
    }
    try {
      const user = await getMe();
      set({ user, initialized: true });
    } catch {
      clearToken();
      set({ initialized: true });
    }
  },
}));

