import { createContext } from 'react';

export interface AuthContextValue {
  token: string | null;
  isAuthenticated: boolean;
  /** true μέχρι να φορτωθεί το προφίλ (από αυτό προκύπτει το isAdmin) */
  isProfileLoading: boolean;
  isAdmin: boolean;
  login: (token: string) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
