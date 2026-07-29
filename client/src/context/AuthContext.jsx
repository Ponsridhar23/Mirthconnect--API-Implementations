import { createContext, useContext, useState } from 'react';
import { login as loginRequest, TOKEN_KEY, USER_KEY } from '../api/mirthApi.js';

const AuthContext = createContext(null);

const ROLE_KEY = 'mirthops_role';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [username, setUsername] = useState(() => localStorage.getItem(USER_KEY));
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_KEY));

  async function login(user, password) {
    const data = await loginRequest(user, password); // throws on 401/503, caller catches
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, data.username);
    localStorage.setItem(ROLE_KEY, data.role);
    setToken(data.token);
    setUsername(data.username);
    setRole(data.role);
    return data;
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ROLE_KEY);
    setToken(null);
    setUsername(null);
    setRole(null);
  }

  return (
    <AuthContext.Provider value={{ token, username, role, isAuthenticated: !!token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
