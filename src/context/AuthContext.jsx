import { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';

const Ctx = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ps_usuario')); } catch { return null; }
  });

  const login = useCallback(async (username, password) => {
    const { data } = await api.post('/auth/login', { username, password });
    localStorage.setItem('ps_token',   data.token);
    localStorage.setItem('ps_usuario', JSON.stringify(data.usuario));
    setUsuario(data.usuario);
    return data.usuario;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('ps_token');
    localStorage.removeItem('ps_usuario');
    setUsuario(null);
  }, []);

  return <Ctx.Provider value={{ usuario, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
