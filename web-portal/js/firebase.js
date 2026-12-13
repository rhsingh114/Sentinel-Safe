// Firebase Web SDK v11 initialization targeting the exact Sentinel Safe named Firestore DB.
// Uses deploy-time window.SENTINEL_FIREBASE_CONFIG or browser-local setup config (no hardcoded keys).

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

export const NAMED_DATABASE_ID = "ai-studio-android-sentinel-76a4ef80-0fa8-4433-97e0-ec3ebb7ac5d9";
export const SUPER_ADMIN_EMAIL = "rhsingh411@gmail.com";
const LOCAL_CONFIG_STORAGE_KEY = "sentinel_safe_firebase_web_config_v1";

export function isValidFirebaseConfig(cfg) {
  return Boolean(
    cfg &&
    typeof cfg === "object" &&
    typeof cfg.apiKey === "string" &&
    cfg.apiKey.length > 10 &&
    !cfg.apiKey.includes("REPLACE_") &&
    typeof cfg.projectId === "string" &&
    cfg.projectId.length > 3 &&
    typeof cfg.appId === "string" &&
    cfg.appId.length > 5
  );
}

export function loadFirebaseWebConfig() {
  if (isValidFirebaseConfig(window.SENTINEL_FIREBASE_CONFIG)) {
    return { config: window.SENTINEL_FIREBASE_CONFIG, source: "deploy" };
  }
  try {
    const raw = localStorage.getItem(LOCAL_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidFirebaseConfig(parsed)) {
        return { config: parsed, source: "local" };
      }
    }
  } catch {
    // Ignore malformed localStorage value
  }
  return { config: null, source: "none" };
}

export function saveLocalFirebaseConfig(configObj) {
  if (!isValidFirebaseConfig(configObj)) {
    throw new Error("Invalid Firebase Web config JSON. Ensure apiKey, authDomain, projectId, and appId are present.");
  }
  localStorage.setItem(LOCAL_CONFIG_STORAGE_KEY, JSON.stringify(configObj));
}

export function clearLocalFirebaseConfig() {
  localStorage.removeItem(LOCAL_CONFIG_STORAGE_KEY);
}

let appInstance = null;
let authInstance = null;
let dbInstance = null;

export function initFirebase() {
  const loaded = loadFirebaseWebConfig();
  if (!loaded.config) return null;
  if (!appInstance) {
    appInstance = initializeApp(loaded.config);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance, NAMED_DATABASE_ID);
  }
  return { app: appInstance, auth: authInstance, db: dbInstance, configSource: loaded.source };
}

export async function signInWithGoogle() {
  if (!authInstance) throw new Error("Firebase is not configured yet.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    return await signInWithPopup(authInstance, provider);
  } catch (err) {
    if (err?.code === "auth/popup-blocked") {
      await signInWithRedirect(authInstance, provider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser() {
  if (!authInstance) return;
  await signOut(authInstance);
}

export function isSuperAdminEmail(email) {
  return typeof email === "string" && email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export async function broadcastWorkspaceNotification(db, ctx, { moduleKey, actionType, recordId, recordTitle, summaryText }) {
  try {
    const id = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await setDoc(doc(db, "workspaceNotifications", id), {
      workspaceId: ctx.workspaceId,
      actorUid: ctx.user.uid,
      actorName: (ctx.displayName || "Team Member").slice(0, 150),
      moduleKey,
      actionType,
      recordId: String(recordId || "").slice(0, 128),
      recordTitle: String(recordTitle || "Update").slice(0, 240),
      summaryText: String(summaryText || "").slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Notification broadcast is best-effort and never blocks primary writes
  }
}

export {
  onAuthStateChanged,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Timestamp,
};
