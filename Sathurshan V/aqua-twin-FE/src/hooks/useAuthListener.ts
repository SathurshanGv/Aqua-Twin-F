import { useEffect } from 'react';
import { BYPASS_AUTH } from '@env';
import { useAuthStore } from '../store/useAuthStore';
import { getAuthToken } from '../api/axiosInstance';

const DEV_USER = {
  uid: 'aquavolt-dev',
  email: 'dev@aquavolt.local',
  farmId: 'aquavolt-farm',
  displayName: 'AquaTwin Dev',
};

export function useAuthListener() {
  const { setUser, setLoading } = useAuthStore();

  useEffect(() => {
    setLoading(true);

    // Dev bypass: skip login screen, inject a dev user
    if (BYPASS_AUTH === 'true' || BYPASS_AUTH === true) {
      setUser(DEV_USER as any);
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    // Token exists in memory; we trust it for now.
    // In production, call /auth/verify here to validate on app startup.
    setLoading(false);
  }, [setUser, setLoading]);
}
