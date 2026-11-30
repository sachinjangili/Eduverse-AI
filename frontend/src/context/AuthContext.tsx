import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, User } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (credentials: any) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
  updateProfile: (data: any) => Promise<void>;
  updatePreferences: (prefs: any) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('eduverse_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const profile = await api.getMe();
        setUser(profile);
      } catch (err) {
        console.error('Failed to load profile:', err);
        localStorage.removeItem('eduverse_token');
        setToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }
    loadUser();
  }, [token]);

  const login = async (credentials: any) => {
    const res = await api.login(credentials);
    localStorage.setItem('eduverse_token', res.access_token);
    setToken(res.access_token);
    const profile = await api.getMe();
    setUser(profile);
  };

  const register = async (data: any) => {
    const res = await api.register(data);
    localStorage.setItem('eduverse_token', res.access_token);
    setToken(res.access_token);
    const profile = await api.getMe();
    setUser(profile);
  };

  const logout = () => {
    localStorage.removeItem('eduverse_token');
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  const updateProfile = async (data: any) => {
    const updated = await api.updateProfile(data);
    setUser(updated);
  };

  const updatePreferences = async (prefs: any) => {
    const updated = await api.updatePreferences(prefs);
    setUser(updated);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, updateProfile, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
