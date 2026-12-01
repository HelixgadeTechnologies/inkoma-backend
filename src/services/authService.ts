import {
  apiClient,
  setAuthToken,
  clearAuthToken,
  getAuthToken,
  AUTH_CLEARED_EVENT,
} from "@/src/services/api";

export interface AuthUser {
  uid: string;
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified?: boolean;
  metadata?: {
    creationTime?: string;
  };
}

export interface FirestoreUserData {
  uid: string;
  username?: string;
  displayName: string;
  email: string;
  photoURL?: string;
  bio?: string;
  penName?: string;
  country?: string;
  traditionSpecialty?: string;
  role: "author" | "reader" | "writer" | "storyteller";
  favoriteGenres?: string[];
  followersCount?: number;
  followingCount?: number;
  badges?: unknown[];
  emailVerified?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type UserData = FirestoreUserData;

const AUTH_FLAG_KEY = "inkoma_authenticated";
const AUTH_USER_KEY = "inkoma_auth_user";
const USER_PROFILE_KEY = "inkoma_user_profile";
const PENDING_PEN_NAME_KEY = "inkoma_pending_pen_name";

// Auth state subscribers
type AuthListener = (user: AuthUser | null) => void;
const listeners: Set<AuthListener> = new Set();
let authClearListenerAttached = false;

function notifyListeners(user: AuthUser | null) {
  listeners.forEach((listener) => {
    try {
      listener(user);
    } catch (e) {
      console.error("[AuthService] Error in listener:", e);
    }
  });
}

function attachGlobalAuthClearListener() {
  if (typeof window === "undefined" || authClearListenerAttached) return;
  authClearListenerAttached = true;
  window.addEventListener(AUTH_CLEARED_EVENT, () => {
    notifyListeners(null);
  });
}

function readStoredItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(key) ?? sessionStorage.getItem(key);
}

function getActiveStorage(rememberMe?: boolean): Storage | null {
  if (typeof window === "undefined") return null;
  if (rememberMe === true) return localStorage;
  if (rememberMe === false) return sessionStorage;
  if (localStorage.getItem("inkoma_auth_token")) return localStorage;
  if (sessionStorage.getItem("inkoma_auth_token")) return sessionStorage;
  return localStorage;
}

function clearStoredSessionKeys() {
  if (typeof window === "undefined") return;
  clearAuthToken(false);
  [localStorage, sessionStorage].forEach((store) => {
    store.removeItem(AUTH_FLAG_KEY);
    store.removeItem(AUTH_USER_KEY);
    store.removeItem(USER_PROFILE_KEY);
  });
}

export function getCurrentAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const token = getAuthToken();
  if (!token) return null;
  try {
    const raw = readStoredItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getStoredUserProfile(): FirestoreUserData | null {
  if (typeof window === "undefined") return null;
  if (!getAuthToken()) return null;
  try {
    const raw = readStoredItem(USER_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistSession(
  user: AuthUser,
  profile: FirestoreUserData,
  token?: string,
  rememberMe = true
) {
  if (typeof window === "undefined") return;
  // Never mark a user as authenticated without a real JWT token
  if (!token) {
    clearStoredSessionKeys();
    return;
  }

  setAuthToken(token, rememberMe);
  const targetStorage = rememberMe ? localStorage : sessionStorage;
  const otherStorage = rememberMe ? sessionStorage : localStorage;

  otherStorage.removeItem(AUTH_FLAG_KEY);
  otherStorage.removeItem(AUTH_USER_KEY);
  otherStorage.removeItem(USER_PROFILE_KEY);

  targetStorage.setItem(AUTH_FLAG_KEY, "true");
  targetStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  targetStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  notifyListeners(user);
}

function extractAuthPayload(
  res: any,
  fallbackEmail: string,
  fallbackName: string,
  fallbackRole: FirestoreUserData["role"],
  defaultVerified: boolean
): { token: string; authUser: AuthUser; profile: FirestoreUserData } {
  const dataObj = res?.data || res || {};
  const token: string = dataObj.token || res?.token || res?.accessToken || "";
  const rawUser = dataObj.user || res?.user || res?.profile || {};
  const uid = String(rawUser.id || rawUser._id || rawUser.uid || "");

  const resolvedVerified =
    rawUser.emailVerified !== undefined
      ? Boolean(rawUser.emailVerified)
      : rawUser.isEmailVerified !== undefined
        ? Boolean(rawUser.isEmailVerified)
        : rawUser.isVerified !== undefined
          ? Boolean(rawUser.isVerified)
          : defaultVerified;

  const displayName =
    rawUser.name || rawUser.displayName || rawUser.penName || fallbackName || "Storyteller";
  const email = rawUser.email || fallbackEmail;
  const photoURL = rawUser.avatarUrl || rawUser.avatar || rawUser.photoURL || "";

  const authUser: AuthUser = {
    uid,
    id: uid,
    displayName,
    email,
    photoURL,
    emailVerified: resolvedVerified,
    metadata: {
      creationTime: rawUser.createdAt || new Date().toISOString(),
    },
  };

  const profile: FirestoreUserData = {
    uid,
    username: rawUser.username,
    displayName,
    email,
    photoURL,
    bio: rawUser.bio || "",
    penName: rawUser.penName || "",
    role: rawUser.role || fallbackRole,
    country: rawUser.country,
    traditionSpecialty: rawUser.traditionSpecialty,
    favoriteGenres: Array.isArray(rawUser.favoriteGenres) ? rawUser.favoriteGenres : undefined,
    followersCount: rawUser.followersCount,
    followingCount: rawUser.followingCount,
    badges: Array.isArray(rawUser.badges) ? rawUser.badges : undefined,
    emailVerified: resolvedVerified,
    createdAt: rawUser.createdAt || new Date().toISOString(),
    updatedAt: rawUser.updatedAt || new Date().toISOString(),
  };

  return { token, authUser, profile };
}

async function syncPendingPenNameIfAny(profile: FirestoreUserData): Promise<FirestoreUserData> {
  if (typeof window === "undefined") return profile;
  const pendingPenName = sessionStorage.getItem(PENDING_PEN_NAME_KEY);
  if (!pendingPenName) return profile;

  sessionStorage.removeItem(PENDING_PEN_NAME_KEY);
  if (profile.penName) return profile;

  try {
    await updateUserProfileDoc(profile.uid, { penName: pendingPenName });
    return { ...profile, penName: pendingPenName };
  } catch {
    return profile;
  }
}

/**
 * Verify user email address with 6-digit confirmation OTP
 */
export async function verifyEmailWithOtp(
  email: string,
  otp: string
): Promise<{ user: AuthUser | null; profile: FirestoreUserData }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = otp.trim();

  const res = await apiClient.post<any>("/auth/verify-email", {
    email: cleanEmail,
    otp: cleanOtp,
  });

  const { token, authUser, profile: extractedProfile } = extractAuthPayload(
    res,
    cleanEmail,
    "Storyteller",
    "author",
    true
  );

  if (token) {
    persistSession(authUser, extractedProfile, token, true);
    const updatedProfile = await syncPendingPenNameIfAny(extractedProfile);
    if (updatedProfile !== extractedProfile) {
      persistSession(authUser, updatedProfile, token, true);
    }
    return { user: authUser, profile: updatedProfile };
  }

  return { user: authUser, profile: extractedProfile };
}

/**
 * Resend email confirmation OTP via backend
 */
export async function resendVerificationOtp(
  email: string
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const res = await apiClient.post<any>("/auth/resend-verification-otp", {
    email: cleanEmail,
  });
  return {
    success: true,
    message: res?.message || "A new verification code was dispatched to your email.",
  };
}

/**
 * Send email verification OTP to user via backend
 */
export async function sendVerificationEmail(targetUser?: AuthUser | null): Promise<void> {
  const targetEmail = targetUser?.email;
  if (!targetEmail) return;
  try {
    await resendVerificationOtp(targetEmail);
  } catch (err) {
    console.warn("[AuthService] Verification email request notice:", err);
  }
}

/**
 * Check if current user's email has been verified
 */
export async function checkEmailVerification(targetUser?: AuthUser | null): Promise<boolean> {
  if (!targetUser?.uid && !targetUser?.email) return false;
  try {
    const profile = await getUserProfile(targetUser.uid);
    return Boolean(profile?.emailVerified);
  } catch {
    return false;
  }
}

/**
 * Sign up a new user with Email, Password, and DisplayName (JWT Auth)
 */
export async function signUpUser(
  email: string,
  password: string,
  displayName: string,
  role: "author" | "reader" = "author",
  penName?: string
): Promise<{ user: AuthUser | null; profile: FirestoreUserData }> {
  const cleanName = (displayName || "").trim() || "Storyteller";
  const cleanEmail = (email || "").trim().toLowerCase();
  const cleanPenName = (penName || "").trim();

  if (cleanName.length < 2) {
    throw new Error("Name must be at least 2 characters long.");
  }

  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please provide a valid email address.");
  }

  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }

  if (
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new Error(
      "Password must contain at least one uppercase letter, one lowercase letter, and one number."
    );
  }

  try {
    const payload: Record<string, string> = {
      name: cleanName,
      email: cleanEmail,
      password,
    };
    if (cleanPenName) {
      payload.penName = cleanPenName;
    }

    const res = await apiClient.post<any>("/auth/register", payload);

    const { token, authUser, profile } = extractAuthPayload(
      res,
      cleanEmail,
      cleanName,
      role,
      false
    );

    if (cleanPenName && typeof window !== "undefined") {
      sessionStorage.setItem(PENDING_PEN_NAME_KEY, cleanPenName);
    }

    if (token) {
      persistSession(authUser, profile, token, true);
      const updatedProfile = await syncPendingPenNameIfAny(profile);
      if (updatedProfile !== profile) {
        persistSession(authUser, updatedProfile, token, true);
      }
      return { user: authUser, profile: updatedProfile };
    }

    // Registration succeeded without a token (awaiting email OTP verification)
    clearStoredSessionKeys();
    notifyListeners(null);
    return { user: authUser, profile };
  } catch (error) {
    console.error("[AuthService] Sign-up failed:", error);
    throw error;
  }
}

/**
 * Log in an existing user with Email and Password
 */
export async function loginUser(
  email: string,
  password: string,
  rememberMe = true
): Promise<{ user: AuthUser | null; profile: FirestoreUserData | null }> {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error("Email and password are required.");
  }

  try {
    const res = await apiClient.post<any>("/auth/login", {
      email: cleanEmail,
      password,
    });

    const { token, authUser, profile } = extractAuthPayload(
      res,
      cleanEmail,
      "Storyteller",
      "author",
      true
    );

    if (!token) {
      if (!authUser.emailVerified) {
        return { user: authUser, profile };
      }
      throw new Error("Sign in succeeded, but no session token was returned by the server.");
    }

    persistSession(authUser, profile, token, rememberMe);
    const updatedProfile = await syncPendingPenNameIfAny(profile);
    if (updatedProfile !== profile) {
      persistSession(authUser, updatedProfile, token, rememberMe);
    }
    return { user: authUser, profile: updatedProfile };
  } catch (error) {
    console.error("[AuthService] Login failed:", error);
    throw error;
  }
}

/**
 * Log in or Sign up via Google OAuth
 */
export async function loginWithGoogle(): Promise<{
  user: AuthUser | null;
  profile: FirestoreUserData | null;
}> {
  throw new Error("Google sign-in is not yet enabled on the server. Please use email and password.");
}

/**
 * Request a 6-digit OTP for password recovery via backend
 */
export async function sendPasswordResetOtp(
  email: string
): Promise<{ success: boolean; message: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const res = await apiClient.post<any>("/auth/forgot-password", {
    email: normalizedEmail,
  });

  return {
    success: true,
    message:
      res?.message || `A 6-digit verification code has been dispatched to ${normalizedEmail}.`,
  };
}

/**
 * Verify a 6-digit OTP for password recovery
 */
export async function verifyPasswordResetOtp(
  email: string,
  otp: string
): Promise<{ success: boolean; valid: boolean; message: string }> {
  const res = await fetch("/api/auth/verify-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim() }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Invalid or expired verification code.");
  }
  return { success: true, valid: Boolean(data.valid), message: data.message };
}

/**
 * Reset password using verified OTP and new password via backend
 */
export async function resetPasswordWithOtp(
  email: string,
  otp: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> {
  const res = await apiClient.post<any>("/auth/reset-password", {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
    newPassword,
  });

  return {
    success: true,
    message: res?.message || "Your password has been successfully reset. You can now log in.",
  };
}

/**
 * Log out current user
 */
export async function logoutUser(): Promise<void> {
  clearStoredSessionKeys();
  notifyListeners(null);
}

/**
 * Get authenticated user profile document from /users/me
 */
export async function getUserProfile(uid?: string): Promise<FirestoreUserData | null> {
  if (!getAuthToken()) return null;

  try {
    const res = await apiClient.get<any>("/users/me");
    const rawUser = res?.data?.user || res?.data || res?.user || res;
    if (rawUser && (rawUser._id || rawUser.id || rawUser.uid || rawUser.email)) {
      const resolvedUid = String(rawUser.id || rawUser._id || rawUser.uid || uid || "");
      const displayName =
        rawUser.name || rawUser.displayName || rawUser.penName || "Storyteller";
      const profile: FirestoreUserData = {
        uid: resolvedUid,
        username: rawUser.username,
        displayName,
        email: rawUser.email || "",
        photoURL: rawUser.avatarUrl || rawUser.avatar || rawUser.photoURL || "",
        bio: rawUser.bio || "",
        penName: rawUser.penName || "",
        country: rawUser.country,
        traditionSpecialty: rawUser.traditionSpecialty,
        role: rawUser.role || "author",
        favoriteGenres: Array.isArray(rawUser.favoriteGenres)
          ? rawUser.favoriteGenres
          : undefined,
        followersCount: rawUser.followersCount,
        followingCount: rawUser.followingCount,
        badges: Array.isArray(rawUser.badges) ? rawUser.badges : undefined,
        emailVerified:
          rawUser.emailVerified ?? rawUser.isEmailVerified ?? rawUser.isVerified ?? true,
        createdAt: rawUser.createdAt,
        updatedAt: rawUser.updatedAt,
      };

      const storage = getActiveStorage();
      if (storage && getAuthToken()) {
        storage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
      }
      return profile;
    }
  } catch (error) {
    console.warn("[AuthService] Could not fetch profile from /users/me:", error);
  }

  return getStoredUserProfile();
}

/**
 * Update authenticated user profile via PUT /users/me/profile
 */
export async function updateUserProfileDoc(
  uid: string,
  data: Partial<FirestoreUserData>
): Promise<void> {
  const payload: Record<string, unknown> = { ...data };
  if (data.displayName && !payload.name) {
    payload.name = data.displayName;
  }
  delete payload.uid;

  try {
    await apiClient.put("/users/me/profile", payload);
  } catch (error) {
    console.warn("[AuthService] Backend profile update error:", error);
    throw error;
  }

  if (typeof window !== "undefined") {
    const storage = getActiveStorage();
    const stored = readStoredItem(USER_PROFILE_KEY);
    if (storage && stored) {
      try {
        const parsed = JSON.parse(stored);
        storage.setItem(
          USER_PROFILE_KEY,
          JSON.stringify({ ...parsed, ...data, uid: parsed.uid || uid, updatedAt: new Date().toISOString() })
        );
      } catch {}
    }
  }
}

/**
 * Subscribe to auth changes
 */
export function onAuthChange(callback: (user: AuthUser | null) => void) {
  attachGlobalAuthClearListener();
  listeners.add(callback);
  callback(getCurrentAuthUser());
  return () => {
    listeners.delete(callback);
  };
}
