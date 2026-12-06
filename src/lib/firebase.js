import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  clearIndexedDbPersistence,
  waitForPendingWrites,
} from "firebase/firestore";

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY || "";
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || "";

export const isFirebaseConfigured = Boolean(
  apiKey &&
    projectId &&
    !String(apiKey).includes("your_api_key") &&
    !String(projectId).includes("your_project_id")
);

const customDomains = (
  import.meta.env.VITE_CUSTOM_AUTH_DOMAINS ||
  "soccer.crosstechnow.com,menifee-soccer.crosstechnow.com"
)
  .split(",")
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

const currentHost =
  typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";

// Use same-origin authDomain on custom domains and *.vercel.app hosts
// (proxied via vercel.json /__/auth/* -> firebaseapp.com) so iOS Safari / PWAs work smoothly!
const useSameOriginAuthProxy =
  Boolean(currentHost) &&
  (customDomains.includes(currentHost) || currentHost.endsWith(".vercel.app"));

const firebaseConfig = isFirebaseConfigured
  ? {
      apiKey,
      authDomain: useSameOriginAuthProxy
        ? currentHost
        : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket:
        import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
        `${projectId}.firebasestorage.app`,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
      appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
    }
  : null;

let app = null;
let auth = null;
let db = null;
let secondaryAuth = null;

if (firebaseConfig) {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      experimentalForceLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = getFirestore(app);
  }

  const secondaryApp =
    getApps().find((a) => a.name === "SecondaryManagerCreator") ||
    initializeApp(firebaseConfig, "SecondaryManagerCreator");
  secondaryAuth = getAuth(secondaryApp);
}

export function buildGoogleProvider(loginHint = "") {
  const provider = new GoogleAuthProvider();
  const params = { prompt: "select_account" };
  if (loginHint) params.login_hint = loginHint;
  provider.setCustomParameters(params);
  return provider;
}

/**
 * Checks whether all local Firestore writes have synced to the cloud before signing out.
 * Prevents wiping unsynced offline match data when a device has no Wi-Fi/cellular signal.
 */
export async function checkPendingCloudSync(timeoutMs = 3000) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: false, reason: "offline" };
  }
  if (!db) return { synced: true };
  try {
    let timerId = null;
    const result = await Promise.race([
      waitForPendingWrites(db).then(() => ({ synced: true })),
      new Promise((resolve) => {
        timerId = setTimeout(
          () => resolve({ synced: false, reason: "pending_writes" }),
          timeoutMs
        );
      }),
    ]);
    if (timerId) clearTimeout(timerId);
    return result;
  } catch {
    return { synced: false, reason: "pending_writes" };
  }
}

/**
 * Clears locally cached Firestore IndexedDB data on Sign Out.
 * Protects private school rosters on shared sideline iPads / Chromebooks.
 */
export async function clearOfflineFirestoreCache() {
  if (db) {
    try {
      await terminate(db);
    } catch {
      // ignore if already terminated
    }
    try {
      await clearIndexedDbPersistence(db);
    } catch {
      // ignore if another tab holds an open lock
    }
  }
  try {
    if (
      typeof window !== "undefined" &&
      window.indexedDB &&
      typeof window.indexedDB.databases === "function"
    ) {
      const dbs = await window.indexedDB.databases();
      await Promise.all(
        (dbs || [])
          .filter((entry) =>
            String(entry?.name || "")
              .toLowerCase()
              .includes("firestore")
          )
          .map(
            (entry) =>
              new Promise((resolve) => {
                try {
                  const req = window.indexedDB.deleteDatabase(entry.name);
                  req.onsuccess = () => resolve();
                  req.onerror = () => resolve();
                  req.onblocked = () => resolve();
                } catch {
                  resolve();
                }
              })
          )
      );
    }
  } catch {
    // ignore browser IndexedDB enumeration restrictions
  }
}

export { app, auth, db, secondaryAuth };
