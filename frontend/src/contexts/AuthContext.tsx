import { useState, type ReactNode } from 'react';
import { clearStoredToken, getStoredToken, storeToken } from '@/utils/token';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getStoredToken);

  const login = (newToken: string) => {
    storeToken(newToken);
    setToken(newToken);
  };

  const logout = () => {
    clearStoredToken();
    setToken(null);
  };

  return (
    <AuthContext value={{ token, isAuthenticated: token !== null, login, logout }}>
      {children}
    </AuthContext>
  );
}
