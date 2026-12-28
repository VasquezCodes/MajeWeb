'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { auth } from '@/lib/firebaseAuth';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let activo = true;
    const unsubscribe = onAuthStateChanged(auth, async (cuenta) => {
      const token = await cuenta?.getIdTokenResult().catch(() => null);
      if (!activo || cuenta !== auth.currentUser) return;
      setUser(token?.claims.admin === true ? cuenta : null);
      setLoading(false);
    });

    return () => {
      activo = false;
      unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    const credencial = await signInWithEmailAndPassword(auth, email, password);
    if ((await credencial.user.getIdTokenResult()).claims.admin !== true) {
      await signOut(auth);
      throw Object.assign(new Error('Sin permiso de administración'), { code: 'auth/not-admin' });
    }
    return credencial;
  };

  const logout = async () => {
    return signOut(auth);
  };

  const value = {
    user,
    loading,
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
