import { createContext } from 'react';

export interface AuthContextValue {
  token: string | null;
  isAuthenticated: boolean;
  /** true μέχρι να φορτωθεί το προφίλ (από αυτό προκύπτει το isAdmin) */
  isProfileLoading: boolean;
  isAdmin: boolean;
  /** null μέχρι να φορτωθεί το προφίλ (ή αν δεν έχει γίνει σύνδεση) */
  userID: string | null;
  login: (token: string) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
