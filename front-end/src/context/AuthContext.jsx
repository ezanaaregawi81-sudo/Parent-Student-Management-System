import { useEffect, useState } from 'react';
import api, { errorMessage, setCsrfToken } from '../api/api';
import { AuthContext } from './auth-context';

const readStoredUser = () => {
  try {
    const storedUser = localStorage.getItem('user');
    return storedUser ? JSON.parse(storedUser) : null;
  } catch {
    localStorage.removeItem('user');
    return null;
  }
};

const saveUser = (user) => {
  if (user) localStorage.setItem('user', JSON.stringify(user));
  else localStorage.removeItem('user');
};

export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(readStoredUser);
  const [loading, setLoading] = useState(true);

  const setUser = (next) => {
    saveUser(next);
    setUserState(next);
  };

  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        const csrfResponse = await api.get('/api/auth/csrf');
        setCsrfToken(csrfResponse.data.csrf_token);
        const response = await api.get('/api/auth/me');
        if (!cancelled) {
          const restored = {
            id: response.data.user_id,
            username: response.data.username,
            role: response.data.role,
            full_name: response.data.full_name,
            must_change_password: response.data.must_change_password,
          };
          saveUser(restored);
          setUserState(restored);
        }
      } catch (error) {
        if (error.response?.status !== 401) {
          console.error('Unable to restore the authenticated session:', error);
        }
        saveUser(null);
        if (!cancelled) setUserState(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (username, password) => {
    try {
      const response = await api.post('/token', { username, password });
      setCsrfToken(response.data.csrf_token);
      setUser({
        id: response.data.user_id,
        role: response.data.role,
        full_name: response.data.full_name,
        must_change_password: response.data.must_change_password,
        username,
      });
      return { success: true, role: response.data.role };
    } catch (error) {
      return {
        success: false,
        message: errorMessage(error, 'Invalid username or password'),
      };
    }
  };

  const completePasswordChange = (session) => {
    setCsrfToken(session.csrf_token);
    setUser({ ...user, must_change_password: false });
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      console.error('Server logout failed:', error);
    } finally {
      setCsrfToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        loading,
        isAuthenticated: !!user,
        login,
        logout,
        completePasswordChange,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
