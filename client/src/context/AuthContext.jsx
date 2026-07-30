import { createContext, useContext, useState } from 'react';
import { login as loginRequest, TOKEN_KEY, USER_KEY } from '../api/mirthApi.js';

const AuthContext = createContext(null);

const ROLE_KEY = 'mirthops_role';
const EMAIL_KEY = 'mirthops_email';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  // USER_KEY ('mirthops_user') is kept as the storage key; only the field it
  // carries has changed.
  const [username, setUsername] = useState(() => localStorage.getItem(USER_KEY));
  const [email, setEmail] = useState(() => localStorage.getItem(EMAIL_KEY));
  const [role, setRole] = useState(() => localStorage.getItem(ROLE_KEY));

  // username is the login identifier and the identity shown throughout the
  // app. email is stored only so a future SMTP alert feature has the
  // signed-in user's address to hand; nothing authenticates with it and
  // nothing currently displays it.
  async function login(userUsername, password) {
    const data = await loginRequest(userUsername, password); // throws on 400/401/403/503, caller catches
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, data.username);
    localStorage.setItem(EMAIL_KEY, data.email);
    localStorage.setItem(ROLE_KEY, data.role);
    setToken(data.token);
    setUsername(data.username);
    setEmail(data.email);
    setRole(data.role);
    return data;
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(EMAIL_KEY);
    localStorage.removeItem(ROLE_KEY);
    setToken(null);
    setUsername(null);
    setEmail(null);
    setRole(null);
  }

  return (
    <AuthContext.Provider
      value={{ token, username, email, role, isAuthenticated: !!token, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
