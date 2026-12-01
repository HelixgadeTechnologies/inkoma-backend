"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  AuthUser,
  FirestoreUserData,
  signUpUser,
  loginUser,
  loginWithGoogle,
  logoutUser,
  getUserProfile,
  getStoredUserProfile,
  updateUserProfileDoc,
  onAuthChange,
  sendVerificationEmail,
  checkEmailVerification,
} from "@/src/services/authService";
import { getAuthToken } from "@/src/services/api";

export interface AuthContextType {
  user: AuthUser | null;
  profile: FirestoreUserData | null;
  loading: boolean;
  isAuthenticated: boolean;
  emailVerified: boolean;
  loginWithEmail: (
    email: string,
    pass: string,
    rememberMe?: boolean
  ) => Promise<{ user: AuthUser | null; profile: FirestoreUserData | null }>;
  signupWithEmail: (
    email: string,
    pass: string,
    displayName: string,
    role?: "author" | "reader",
    penName?: string
  ) => Promise<{ user: AuthUser | null; profile: FirestoreUserData }>;
  loginWithGoogleProvider: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<FirestoreUserData>) => Promise<void>;
  sendVerification: () => Promise<void>;
  checkVerification: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<FirestoreUserData | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth listener
  useEffect(() => {
    const unsubscribe = onAuthChange(async (authUser) => {
      if (authUser && getAuthToken()) {
        setUser(authUser);
        const cachedProfile = getStoredUserProfile();
        if (cachedProfile) setProfile(cachedProfile);
        const userDoc = await getUserProfile(authUser.uid);
        if (getAuthToken()) {
          setProfile(userDoc);
        } else {
          setUser(null);
          setProfile(null);
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = useCallback(async (email: string, pass: string, rememberMe = true) => {
    setLoading(true);
    try {
      const result = await loginUser(email, pass, rememberMe);
      if (getAuthToken()) {
        if (result.user) setUser(result.user);
        if (result.profile) setProfile(result.profile);
      }
      return result;
    } finally {
      setLoading(false);
    }
  }, []);

  const signupWithEmail = useCallback(
    async (
      email: string,
      pass: string,
      displayName: string,
      role: "author" | "reader" = "author",
      penName?: string
    ) => {
      setLoading(true);
      try {
        const result = await signUpUser(email, pass, displayName, role, penName);
        if (getAuthToken()) {
          if (result.user) setUser(result.user);
          if (result.profile) setProfile(result.profile);
        }
        return result;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loginWithGoogleProvider = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result.user) setUser(result.user);
      if (result.profile) setProfile(result.profile);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await logoutUser();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateProfile = useCallback(
    async (data: Partial<FirestoreUserData>) => {
      if (profile?.uid) {
        await updateUserProfileDoc(profile.uid, data);
        setProfile((prev) => (prev ? { ...prev, ...data } : null));
      }
    },
    [profile]
  );

  const sendVerification = useCallback(async () => {
    if (user) {
      await sendVerificationEmail(user);
    }
  }, [user]);

  const checkVerification = useCallback(async () => {
    if (!user) return false;
    const isVerified = await checkEmailVerification(user);
    if (isVerified) {
      setUser((prev) => (prev ? { ...prev, emailVerified: true } : null));
      setProfile((prev) => (prev ? { ...prev, emailVerified: true } : null));
    }
    return isVerified;
  }, [user]);

  const isVerified = !!user?.emailVerified || !!profile?.emailVerified;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthenticated: !!user || !!profile,
        emailVerified: isVerified,
        loginWithEmail,
        signupWithEmail,
        loginWithGoogleProvider,
        logout,
        updateProfile,
        sendVerification,
        checkVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthContext must be used within an AuthProvider");
  }
  return context;
}
