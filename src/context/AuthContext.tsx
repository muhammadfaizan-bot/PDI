import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { isAuthorizedAdminUser } from '../services/guideService';
import { AUTHORIZED_ADMIN_EMAIL } from '../types/guide';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  needsEmailVerification: boolean;
  authError: string | null;
  signingIn: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication -> Sign-in method, or click "Continue with Google" below.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return `Invalid email or password. Make sure ${AUTHORIZED_ADMIN_EMAIL} is added under Authentication -> Users in Firebase Console.`;
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `This domain (${window.location.hostname}) is not authorized in Firebase yet. Add "${window.location.hostname}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completion.';
  }
  return err instanceof Error
    ? err.message
    : 'Unable to sign in. Please check your credentials and try again.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [, setVersion] = useState(0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
      setAuthError(`Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized to log in.`);
      return;
    }
    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }
    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email?.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        setAuthError(`Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized to log in.`);
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const sendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    await sendEmailVerification(auth.currentUser);
  };

  const refreshUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setVersion((v) => v + 1);
  };

  const signOutAdmin = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const isEmailAuthorized =
    Boolean(user?.email) &&
    user?.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase();

  const needsEmailVerification = Boolean(user && isEmailAuthorized && !user.emailVerified);
  const isAdmin = isAuthorizedAdminUser(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        needsEmailVerification,
        authError,
        signingIn,
        signInWithEmail,
        signInWithGoogle,
        sendVerification,
        refreshUser,
        signOutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
