import { useState, type ReactNode } from 'react';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getMyProfile } from '@/services/userService';
import { clearStoredToken, getStoredToken, storeToken } from '@/utils/token';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getStoredToken);

  // Το token δεν περιέχει τον ρόλο, οπότε ρωτάμε το backend. Είναι μόνο για το UI:
  // την πρόσβαση στα /admin endpoints την επιβάλλει το backend (require_admin).
  const { data: profile, isLoading: isProfileLoading } = useAsyncData(token, (signal) =>
    getMyProfile(signal)
  );

  const login = (newToken: string) => {
    storeToken(newToken);
    setToken(newToken);
  };

  const logout = () => {
    clearStoredToken();
    setToken(null);
  };

  return (
    <AuthContext
      value={{
        token,
        isAuthenticated: token !== null,
        isProfileLoading,
        isAdmin: profile?.isAdmin === true,
        userID: profile?.userID ?? null,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext>
  );
}
