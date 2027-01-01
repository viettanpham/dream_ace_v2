import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import generatedConfig from '../../firebase-applet-config.json';

export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface FirebaseRuntimeServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  config: FirebaseAppletConfig;
}

export type AdminAuthErrorCode =
  | 'firebase_not_configured'
  | 'popup_blocked'
  | 'popup_closed'
  | 'provider_not_enabled'
  | 'unauthorized_domain'
  | 'network_error'
  | 'not_admin'
  | 'unknown';

export interface AdminAuthUserSummary {
  uid: string;
  isAnonymous: boolean;
  displayName?: string | null;
  email?: string | null;
}

export interface SignInWithGoogleResult {
  ok: boolean;
  user?: AdminAuthUserSummary;
  isAdmin?: boolean;
  errorCode?: AdminAuthErrorCode;
  errorMessage?: string;
}

export interface AdminAuthTestOverrides {
  currentUser?: AdminAuthUserSummary | null;
  isAdmin?: boolean | ((uid: string) => boolean | Promise<boolean>);
  signInWithGoogle?: () => Promise<SignInWithGoogleResult>;
  signOutGoogle?: () => Promise<void>;
}

const REMIX_PLACEHOLDER_PROJECT_ID = 'remixed-project-id';

let configOverride: Partial<FirebaseAppletConfig> | null | undefined = undefined;
let cachedServices: FirebaseRuntimeServices | null = null;
let initAttempted = false;
let initFailed = false;
let pendingAnonSignIn: Promise<User | null> | null = null;
let adminCheckCache: { uid: string; isAdmin: boolean } | null = null;
let adminAuthTestOverrides: AdminAuthTestOverrides | null = null;

export function isValidFirebaseConfig(
  raw: unknown
): raw is FirebaseAppletConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return false;
  }
  const obj = raw as Record<string, unknown>;
  const projectId =
    typeof obj.projectId === 'string' ? obj.projectId.trim() : '';
  const apiKey = typeof obj.apiKey === 'string' ? obj.apiKey.trim() : '';
  const appId = typeof obj.appId === 'string' ? obj.appId.trim() : '';

  if (!projectId || !apiKey || !appId) {
    return false;
  }
  if (projectId === REMIX_PLACEHOLDER_PROJECT_ID) {
    return false;
  }
  return true;
}

function resolveActiveConfig(): unknown {
  if (configOverride !== undefined) {
    return configOverride;
  }
  return generatedConfig;
}

/**
 * Lazily initializes Firebase App, Auth, and Firestore using the generated
 * `firebase-applet-config.json` committed in the repository.
 * Never throws; returns null if config is missing/invalid or SDK init fails.
 */
export function getFirebaseServices(): FirebaseRuntimeServices | null {
  if (cachedServices) {
    return cachedServices;
  }
  if (initAttempted && initFailed) {
    return null;
  }

  initAttempted = true;
  const activeConfig = resolveActiveConfig();
  if (!isValidFirebaseConfig(activeConfig)) {
    initFailed = true;
    return null;
  }

  try {
    const existingApps = getApps();
    const app =
      existingApps.length > 0 ? existingApps[0] : initializeApp(activeConfig);
    const auth = getAuth(app);
    const db = activeConfig.firestoreDatabaseId
      ? getFirestore(app, activeConfig.firestoreDatabaseId)
      : getFirestore(app);
    cachedServices = { app, auth, db, config: activeConfig };
    initFailed = false;
    return cachedServices;
  } catch {
    initFailed = true;
    cachedServices = null;
    return null;
  }
}

/**
 * Returns true if Firebase config is valid and SDK services initialize cleanly.
 * Never throws, allowing the game to boot completely offline.
 */
export function isFirebaseConfigured(): boolean {
  return getFirebaseServices() !== null;
}

/**
 * Ensures an authenticated Firebase session using Anonymous Auth before any
 * Firestore read/write. Coalesces concurrent calls and never throws on boot.
 */
export async function ensureAnonymousAuth(): Promise<User | null> {
  const services = getFirebaseServices();
  if (!services) {
    return null;
  }
  // A reload restores the saved session asynchronously. Wait for it, otherwise an
  // early cloud call would replace a signed-in account with an anonymous one.
  await services.auth.authStateReady();
  if (services.auth.currentUser) {
    return services.auth.currentUser;
  }
  if (!pendingAnonSignIn) {
    pendingAnonSignIn = signInAnonymously(services.auth)
      .then((cred) => cred.user)
      .finally(() => {
        pendingAnonSignIn = null;
      });
  }
  return pendingAnonSignIn;
}

function summarizeUser(user: User | null | undefined): AdminAuthUserSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    isAnonymous: Boolean(user.isAnonymous),
    displayName: user.displayName ?? null,
    email: user.email ?? null,
  };
}

export function getCurrentAuthUser(): AdminAuthUserSummary | null {
  if (adminAuthTestOverrides && 'currentUser' in adminAuthTestOverrides) {
    return adminAuthTestOverrides.currentUser ?? null;
  }
  const services = getFirebaseServices();
  return summarizeUser(services?.auth.currentUser);
}

export function isGoogleSignedInUser(
  user: AdminAuthUserSummary | null | undefined
): user is AdminAuthUserSummary {
  return Boolean(user && !user.isAnonymous && user.uid.length > 0);
}

export function mapFirebaseAuthErrorCode(error: unknown): AdminAuthErrorCode {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const combined = `${code} ${msg}`.toLowerCase();

  if (combined.includes('auth/popup-blocked') || combined.includes('popup-blocked')) {
    return 'popup_blocked';
  }
  if (
    combined.includes('auth/popup-closed-by-user') ||
    combined.includes('auth/cancelled-popup-request')
  ) {
    return 'popup_closed';
  }
  if (
    combined.includes('auth/operation-not-allowed') ||
    combined.includes('auth/configuration-not-found')
  ) {
    return 'provider_not_enabled';
  }
  if (combined.includes('auth/unauthorized-domain')) {
    return 'unauthorized_domain';
  }
  if (combined.includes('auth/network-request-failed')) {
    return 'network_error';
  }
  return 'unknown';
}

export function clearAdminCheckCache(): void {
  adminCheckCache = null;
}

export function getCachedAdminStatus(): { uid: string | null; isAdmin: boolean } {
  const user = getCurrentAuthUser();
  const uid = user?.uid ?? null;
  if (!isGoogleSignedInUser(user)) {
    return { uid, isAdmin: false };
  }
  if (adminCheckCache && adminCheckCache.uid === user.uid) {
    return { uid: user.uid, isAdmin: adminCheckCache.isAdmin };
  }
  return { uid: user.uid, isAdmin: false };
}

/**
 * Checks whether the signed-in account is an owner (`admins/{uid}` exists) or has the
 * `isAdmin` flag set on its `users/{uid}` document and is not locked.
 * Result is cached for the session per uid until sign-out or forceRefresh.
 */
export async function isAdminUser(forceRefresh = false): Promise<boolean> {
  const user = getCurrentAuthUser();
  if (!isGoogleSignedInUser(user)) {
    adminCheckCache = null;
    return false;
  }

  if (!forceRefresh && adminCheckCache && adminCheckCache.uid === user.uid) {
    return adminCheckCache.isAdmin;
  }

  if (adminAuthTestOverrides && adminAuthTestOverrides.isAdmin !== undefined) {
    const val =
      typeof adminAuthTestOverrides.isAdmin === 'function'
        ? await adminAuthTestOverrides.isAdmin(user.uid)
        : adminAuthTestOverrides.isAdmin;
    const isAdmin = Boolean(val);
    adminCheckCache = { uid: user.uid, isAdmin };
    return isAdmin;
  }

  const services = getFirebaseServices();
  if (!services) {
    return false;
  }

  try {
    const ownerSnap = await getDoc(doc(services.db, 'admins', user.uid));
    let isAdmin = ownerSnap.exists();
    if (!isAdmin) {
      const userSnap = await getDoc(doc(services.db, 'users', user.uid));
      const data = userSnap.data() as
        | { isAdmin?: unknown; isLocked?: unknown }
        | undefined;
      isAdmin = data?.isAdmin === true && data?.isLocked === false;
    }
    adminCheckCache = { uid: user.uid, isAdmin };
    return isAdmin;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    if (code === 'permission-denied') {
      adminCheckCache = { uid: user.uid, isAdmin: false };
    }
    return false;
  }
}

/**
 * Signs in an admin account via Google Popup.
 * Normal players stay on Anonymous Auth and never call this function.
 */
export async function signInWithGoogle(): Promise<SignInWithGoogleResult> {
  if (adminAuthTestOverrides?.signInWithGoogle) {
    adminCheckCache = null;
    const res = await adminAuthTestOverrides.signInWithGoogle();
    if (res.ok && res.user && !res.user.isAnonymous) {
      if (typeof res.isAdmin === 'boolean') {
        adminCheckCache = { uid: res.user.uid, isAdmin: res.isAdmin };
      }
    }
    return res;
  }

  const services = getFirebaseServices();
  if (!services) {
    return {
      ok: false,
      errorCode: 'firebase_not_configured',
      errorMessage: 'Firebase is not configured.',
    };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(services.auth, provider);
    adminCheckCache = null;
    const summary = summarizeUser(cred.user);
    if (!summary) {
      return {
        ok: false,
        errorCode: 'unknown',
        errorMessage: 'Sign-in returned no user.',
      };
    }
    const isAdmin = await isAdminUser(true);
    return {
      ok: true,
      user: summary,
      isAdmin,
      errorCode: isAdmin ? undefined : 'not_admin',
    };
  } catch (error) {
    const errorCode = mapFirebaseAuthErrorCode(error);
    return {
      ok: false,
      errorCode,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

export type PasswordSignInErrorCode =
  | 'firebase_not_configured'
  | 'wrong_credentials'
  | 'too_many_requests'
  | 'provider_not_enabled'
  | 'network_error'
  | 'unknown';

function readAuthErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code ?? '')
    : '';
}

export function mapPasswordSignInError(error: unknown): PasswordSignInErrorCode {
  switch (readAuthErrorCode(error)) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
    case 'auth/user-disabled':
      return 'wrong_credentials';
    case 'auth/too-many-requests':
      return 'too_many_requests';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'provider_not_enabled';
    case 'auth/network-request-failed':
      return 'network_error';
    default:
      return 'unknown';
  }
}

/** Signs a beta account in with its pseudo email and password. */
export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ ok: true } | { ok: false; errorCode: PasswordSignInErrorCode }> {
  const services = getFirebaseServices();
  if (!services) return { ok: false, errorCode: 'firebase_not_configured' };
  try {
    adminCheckCache = null;
    await signInWithEmailAndPassword(services.auth, email, password);
    return { ok: true };
  } catch (error) {
    return { ok: false, errorCode: mapPasswordSignInError(error) };
  }
}

export type CreateAuthUserResult =
  | { ok: true; uid: string }
  | {
      ok: false;
      errorCode:
        | 'firebase_not_configured'
        | 'email_in_use'
        | 'too_many_requests'
        | 'provider_not_enabled'
        | 'network_error'
        | 'unknown';
    };

/**
 * Opens a second, in-memory Firebase app so the admin stays signed in while
 * accounts are created. Call `dispose()` when the batch is finished.
 */
export async function openAccountCreator(): Promise<{
  create: (email: string, password: string) => Promise<CreateAuthUserResult>;
  dispose: () => Promise<void>;
} | null> {
  const services = getFirebaseServices();
  if (!services) return null;
  const app = initializeApp(services.config, `account-creator-${Date.now()}`);
  const auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  return {
    create: async (email, password) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        return { ok: true, uid: cred.user.uid };
      } catch (error) {
        const code = readAuthErrorCode(error);
        if (code === 'auth/email-already-in-use') {
          return { ok: false, errorCode: 'email_in_use' };
        }
        const mapped = mapPasswordSignInError(error);
        return {
          ok: false,
          errorCode: mapped === 'wrong_credentials' ? 'unknown' : mapped,
        };
      }
    },
    dispose: async () => {
      try {
        await signOut(auth);
        await deleteApp(app);
      } catch {
        // The temporary app is discarded on reload anyway
      }
    },
  };
}

/**
 * Signs out the current account and clears the cached admin check.
 */
export async function signOutGoogle(): Promise<void> {
  adminCheckCache = null;
  if (adminAuthTestOverrides?.signOutGoogle) {
    await adminAuthTestOverrides.signOutGoogle();
    return;
  }
  const services = getFirebaseServices();
  if (!services) return;
  try {
    if (services.auth.currentUser && !services.auth.currentUser.isAnonymous) {
      await signOut(services.auth);
    }
  } catch {
    // Ignore sign-out errors when offline
  }
}

/**
 * Subscribes to Firebase auth state changes; clears cached admin flag on user change.
 */
export function onFirebaseAuthChange(
  listener: (user: AdminAuthUserSummary | null) => void
): () => void {
  if (adminAuthTestOverrides) {
    listener(getCurrentAuthUser());
    return () => {};
  }
  const services = getFirebaseServices();
  if (!services) {
    listener(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, (user) => {
    const summary = summarizeUser(user);
    if (!summary || summary.isAnonymous || adminCheckCache?.uid !== summary.uid) {
      adminCheckCache = null;
    }
    listener(summary);
  });
}

/**
 * Diagnostic connectivity probe for Firestore (opt-in; never called on offline boot or unit tests).
 */
export async function testFirestoreConnection(): Promise<boolean> {
  const services = getFirebaseServices();
  if (!services) return false;
  try {
    await getDocFromServer(doc(services.db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const services = getFirebaseServices();
  const user = services?.auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Test helper to override or clear the Firebase config without touching disk.
 */
export function setFirebaseConfigOverrideForTests(
  override: Partial<FirebaseAppletConfig> | null | undefined
): void {
  configOverride = override;
  cachedServices = null;
  initAttempted = false;
  initFailed = false;
  pendingAnonSignIn = null;
  adminCheckCache = null;
}

/**
 * Test helper to stub Google auth & admin lookup without network calls.
 */
export function setAdminAuthOverridesForTests(
  overrides: AdminAuthTestOverrides | null
): void {
  adminAuthTestOverrides = overrides;
  adminCheckCache = null;
}

let publicBuildOverrideForTests: boolean | null = null;

/**
 * Returns true when built with VITE_PUBLIC_BUILD=true (Cloudflare public hosting).
 * Default is false (dev / AI Studio behaves as today).
 */
export function isPublicBuild(): boolean {
  if (publicBuildOverrideForTests !== null) {
    return publicBuildOverrideForTests;
  }
  return import.meta.env.VITE_PUBLIC_BUILD === 'true';
}

export function setPublicBuildOverrideForTests(value: boolean | null): void {
  publicBuildOverrideForTests = value;
}

/**
 * In public builds, Admin CP may only be opened when the signed-in Google user
 * has been verified as an admin (`admins/{uid}` exists).
 */
export function canAccessAdminCp(): boolean {
  if (!isPublicBuild()) {
    return true;
  }
  return getCachedAdminStatus().isAdmin;
}
