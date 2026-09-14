import { create } from 'zustand';

export interface AppUser {
  uid: string;
  email: string;
  displayName?: string;
  farmId?: string;
  phone?: string;
  profileImageUrl?: string;
  notificationPrefs?: {
    sms: boolean;
    email: boolean;
  };
  token?: string; // JWT from AWS
}

interface AuthState {
  user: AppUser | null;
  loading: boolean;
  error: string | null;
  setUser: (user: AppUser | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true, // Start true while checking initial auth state
  error: null,
  setUser: (user) => set({ user, loading: false, error: null }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
  logout: () => set({ user: null, loading: false, error: null }),
}));
