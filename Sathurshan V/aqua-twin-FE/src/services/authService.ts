import axios from 'axios';
import { API_BASE_URL } from '@env';
import type { AppUser } from '../store/useAuthStore';
import { setAuthToken } from '../api/axiosInstance';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function login(email: string, password: string): Promise<AppUser> {
  const response = await api.post('/auth/login', { email, password });
  const { user, token } = response.data.data;
  setAuthToken(token);
  return {
    uid: user.uid || user._id,
    email: user.email,
    displayName: user.displayName,
    farmId: user.farmId,
    phone: user.phone,
    profileImageUrl: user.profileImageUrl,
    notificationPrefs: user.notificationPrefs,
    token,
  };
}

export async function register(
  email: string,
  password: string,
  displayName?: string,
  phone?: string
): Promise<AppUser> {
  const response = await api.post('/auth/register', { email, password, displayName, phone });
  const { user, token } = response.data.data;
  setAuthToken(token);
  return {
    uid: user.uid || user._id,
    email: user.email,
    displayName: user.displayName,
    farmId: user.farmId,
    phone: user.phone,
    profileImageUrl: user.profileImageUrl,
    notificationPrefs: user.notificationPrefs,
    token,
  };
}

export async function verifyToken(): Promise<AppUser | null> {
  const response = await api.post('/auth/verify');
  const user = response.data.data.user;
  return {
    uid: user.uid || user._id,
    email: user.email,
    displayName: user.displayName,
    farmId: user.farmId,
    phone: user.phone,
    profileImageUrl: user.profileImageUrl,
    notificationPrefs: user.notificationPrefs,
  };
}

export async function updateProfile(payload: {
  displayName?: string;
  phone?: string;
  profileImageUrl?: string;
  notificationPrefs?: { sms: boolean; email: boolean };
}): Promise<Partial<AppUser>> {
  const response = await api.patch('/auth/profile', payload);
  const user = response.data.data.user;
  return {
    displayName: user.displayName,
    phone: user.phone,
    profileImageUrl: user.profileImageUrl,
    notificationPrefs: user.notificationPrefs,
  };
}
