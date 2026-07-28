import React, { createContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import { getAccessToken } from '../api/axiosInstance';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initialize auth state on mount by attempting silent refresh
  const initAuth = useCallback(async () => {
    try {
      setLoading(true);
      const refreshData = await authService.refreshToken();
      if (refreshData?.user) {
        setUser(refreshData.user);
      } else {
        const userData = await authService.getCurrentUser();
        setUser(userData.user);
      }
    } catch (err) {
      // Failed silently if no active refresh token cookie
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();

    const handleUnauthorized = () => {
      setUser(null);
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [initAuth]);

  const login = async (credentials) => {
    try {
      setError(null);
      const data = await authService.login(credentials);
      setUser(data.user);
      return data;
    } catch (err) {
      const message = err.response?.data?.message || 'Login failed. Please check your credentials.';
      setError(message);
      throw new Error(message);
    }
  };

  const register = async (userData) => {
    try {
      setError(null);
      const data = await authService.register(userData);
      setUser(data.user);
      return data;
    } catch (err) {
      const message = err.response?.data?.message || 'Registration failed.';
      setError(message);
      throw new Error(message);
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken: getAccessToken(),
        isAuthenticated: !!user,
        loading,
        error,
        login,
        register,
        logout,
        initAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
