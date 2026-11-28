import { api } from './api';
import type { AuthTokens, User } from '@/types';

export async function login(email: string, password: string): Promise<AuthTokens> {
  const { data } = await api.post<AuthTokens>('/auth/login', { email, password });
  return data;
}

export async function getMe(): Promise<User> {
  const { data } = await api.get<User>('/auth/me');
  return data;
}

export function saveToken(token: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('phoenix_token', token);
  }
}

export function clearToken() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('phoenix_token');
  }
}

export function getToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('phoenix_token');
  }
  return null;
}

