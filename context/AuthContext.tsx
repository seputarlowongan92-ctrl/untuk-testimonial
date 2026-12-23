import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { User, AuthStatus, UserProfileUpdate, SavedBankAccount } from '../types';
import * as authService from '../services/authService';

interface AuthContextType {
  user: User | null;
  status: AuthStatus;
  login: (identifier: string, passwordAttempt: string) => Promise<boolean>;
  register: (userData: Omit<User, 'id' | 'username' | 'isAdmin' | 'isVerified' | 'balance' | 'notifications' | 'profilePictureUrl'> & { password: string }) => Promise<boolean>;
  claimAdminAccount: (adminData: { fullName: string; email: string; phoneNumber?: string; password: string }) => Promise<{ success: boolean; error: string | null }>;
  hasClaimedCustomAdmin: boolean;
  logout: () => void;
  isLoading: boolean;
  error: string | null;
  verifyEmail: (email: string) => Promise<boolean>;
  refreshUser: () => void;
  updateProfile: (updatedData: UserProfileUpdate) => Promise<boolean>;
  savedBankAccounts: SavedBankAccount[];
  addBankAccount: (accountData: { bankName: string; accountNumber: string; accountHolderName: string; isPrimary?: boolean }) => Promise<boolean>;
  removeBankAccount: (accountId: string) => Promise<boolean>;
  setPrimaryBankAccount: (accountId: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<React.PropsWithChildren<{}>> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(AuthStatus.LOADING);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    setIsLoading(true);
    const currentUser = await authService.getCurrentUser();
    setUser(currentUser);
    setStatus(currentUser ? AuthStatus.AUTHENTICATED : AuthStatus.UNAUTHENTICATED);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier: string, passwordAttempt: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    const result = await authService.login(identifier, passwordAttempt);
    if (result.user) {
      setUser(result.user);
      setStatus(AuthStatus.AUTHENTICATED);
      setIsLoading(false);
      return true;
    } else {
      setError(result.error || 'Login failed.');
      setStatus(AuthStatus.UNAUTHENTICATED);
      setIsLoading(false);
      return false;
    }
  };

  const register = async (userData: Omit<User, 'id' | 'username' | 'isAdmin' | 'isVerified' | 'balance' | 'notifications' | 'profilePictureUrl'> & { password: string }): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    const result = await authService.register(userData);
    if (result.user) {
      setIsLoading(false);
      return true;
    } else {
      setError(result.error || 'Registration failed.');
      setIsLoading(false);
      return false;
    }
  };

  const claimAdminAccount = async (adminData: { fullName: string; email: string; phoneNumber?: string; password: string }): Promise<{ success: boolean; error: string | null }> => {
    setIsLoading(true);
    setError(null);
    const result = await authService.claimAdminAccount(adminData);
    if (result.user) {
      setUser(result.user);
      setStatus(AuthStatus.AUTHENTICATED);
      setIsLoading(false);
      return { success: true, error: null };
    } else {
      const errMsg = result.error || 'Gagal membuat akun Admin Panel.';
      setError(errMsg);
      setIsLoading(false);
      return { success: false, error: errMsg };
    }
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
    setStatus(AuthStatus.UNAUTHENTICATED);
    setError(null);
  };

  const verifyEmail = async (email: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    const success = await authService.verifyEmail(email);
    if (success) {
      refreshUser();
    } else {
      setError('Email verification failed.');
    }
    setIsLoading(false);
    return success;
  };

  const updateProfile = async (updatedData: UserProfileUpdate): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    if (!user) {
      setError("No user logged in.");
      setIsLoading(false);
      return false;
    }
    try {
      await authService.updateUserInfo({ ...updatedData, id: user.id });
      refreshUser();
      setIsLoading(false);
      return true;
    } catch (e: any) {
      setError(e.message || "Failed to update profile.");
      setIsLoading(false);
      return false;
    }
  };

  const addBankAccount = async (accountData: { bankName: string; accountNumber: string; accountHolderName: string; isPrimary?: boolean }): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    if (!user) {
      setError("No user logged in.");
      setIsLoading(false);
      return false;
    }
    try {
      const result = await authService.addSavedBankAccount(user.id, accountData);
      if (result) {
        refreshUser();
        setIsLoading(false);
        return true;
      }
      setIsLoading(false);
      return false;
    } catch (e: any) {
      setError(e.message || "Gagal menambahkan rekening.");
      setIsLoading(false);
      return false;
    }
  };

  const removeBankAccount = async (accountId: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    if (!user) {
      setError("No user logged in.");
      setIsLoading(false);
      return false;
    }
    try {
      const ok = await authService.removeSavedBankAccount(user.id, accountId);
      if (ok) {
        refreshUser();
      }
      setIsLoading(false);
      return ok;
    } catch (e: any) {
      setError(e.message || "Gagal menghapus rekening.");
      setIsLoading(false);
      return false;
    }
  };

  const setPrimaryBankAccount = async (accountId: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    if (!user) {
      setError("No user logged in.");
      setIsLoading(false);
      return false;
    }
    try {
      const ok = await authService.setPrimarySavedBankAccount(user.id, accountId);
      if (ok) {
        refreshUser();
      }
      setIsLoading(false);
      return ok;
    } catch (e: any) {
      setError(e.message || "Gagal mengubah rekening utama.");
      setIsLoading(false);
      return false;
    }
  };

  const value = {
    user,
    status,
    login,
    register,
    claimAdminAccount,
    hasClaimedCustomAdmin: authService.hasClaimedCustomAdmin(),
    logout,
    isLoading,
    error,
    verifyEmail,
    refreshUser,
    updateProfile,
    savedBankAccounts: user?.savedBankAccounts || [],
    addBankAccount,
    removeBankAccount,
    setPrimaryBankAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};