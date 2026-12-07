import { useEffect, useState } from "react";
import { signInWithPopup, signInWithRedirect, signOut } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, buildGoogleProvider, db } from "../lib/firebase";
import {
  canToggleLiveFirebase,
  exitLocalDemoMode,
  getDemoAccounts,
  isDemoMode,
} from "../lib/dataStore";
import { ADMIN_BLACK, SUPER_ADMIN_EMAIL } from "../lib/constants";
import { PENDING_INVITE_STORAGE_KEY } from "./LoginView";

export const ADMIN_REDIRECT_STORAGE_KEY = "district_soccer_admin_redirect_v1";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function shouldPreferRedirectAuth() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /FxiOS|CriOS|EdgiOS|GSA|FBAN|FBAV|Instagram/i.test(ua) ||
    Boolean(window.navigator?.standalone)
  );
}

export function isAuthorizedSuperAdminUser(fbUser) {
  if (!fbUser) return false;
  const email = (fbUser.email || "").trim().toLowerCase();
  const hasGoogleProvider = Boolean(
    fbUser.providerData?.some((p) => p?.providerId === "google.com")
  );
  return (
    email === SUPER_ADMIN_EMAIL &&
    fbUser.emailVerified === true &&
    hasGoogleProvider
  );
}

export default function AdminLoginPage({
  leagueName = "District Soccer League",
  externalAuthError = "",
  currentUserProfile = null,
  onAdminAuthenticated,
  onDemoAdminSignIn,
  onBackToApp,
  onOpenPrivacy,
}) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(externalAuthError || "");

  useEffect(() => {
    if (externalAuthError) setErrorMsg(externalAuthError);
  }, [externalAuthError]);

  const demoAdminAccount = isDemoMode
    ? getDemoAccounts().find((acc) => acc.role === "admin") || null
    : null;

  async function handleGoogleAdminSignIn(forceRedirect = false) {
    if (isDemoMode || !auth || !db) {
      setErrorMsg(
        "Live Firebase is not active. Switch to Live Firebase or use the Demo Admin option below."
      );
      return;
    }

    setErrorMsg("");
    setLoading(true);
    const provider = buildGoogleProvider(SUPER_ADMIN_EMAIL);

    if (forceRedirect || shouldPreferRedirectAuth()) {
      try {
        localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
        localStorage.setItem(ADMIN_REDIRECT_STORAGE_KEY, "1");
        await signInWithRedirect(auth, provider);
        return;
      } catch (err) {
        localStorage.removeItem(ADMIN_REDIRECT_STORAGE_KEY);
        setErrorMsg(err?.message || "Google Sign-In redirect failed.");
        setLoading(false);
        return;
      }
    }

    try {
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;

      if (!isAuthorizedSuperAdminUser(user)) {
        const attemptedEmail = (user?.email || "").trim();
        await signOut(auth);
        setErrorMsg(
          attemptedEmail
            ? `Access denied for ${attemptedEmail}. Only the authorized Super Admin Google account is permitted here. You have been signed out.`
            : "Access denied. Only the authorized Super Admin Google account is permitted here. You have been signed out."
        );
        return;
      }

      const email = (user.email || "").trim().toLowerCase();
      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        await setDoc(userRef, {
          name: user.displayName || "League Admin",
          email,
          role: "admin",
          schoolId: "",
          schoolName: "",
          divisions: ["boys", "girls"],
          active: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else if (userSnap.data().active === false) {
        await signOut(auth);
        setErrorMsg("Your Super Admin account is currently marked inactive.");
        return;
      }

      onAdminAuthenticated?.();
    } catch (err) {
      if (err?.code === "auth/popup-closed-by-user") {
        setLoading(false);
        return;
      }
      const fallbackCodes = [
        "auth/popup-blocked",
        "auth/internal-error",
        "auth/operation-not-supported-in-this-environment",
        "auth/web-storage-unsupported",
        "auth/cancelled-popup-request",
      ];
      if (fallbackCodes.includes(err?.code)) {
        try {
          localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
          localStorage.setItem(ADMIN_REDIRECT_STORAGE_KEY, "1");
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          localStorage.removeItem(ADMIN_REDIRECT_STORAGE_KEY);
          setErrorMsg(redirectErr?.message || "Google Sign-In failed.");
        }
      } else {
        setErrorMsg(err?.message || "Google Sign-In failed.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-white text-slate-900 shadow-2xl overflow-hidden">
          {/* Dark Admin Header */}
          <div
            className="px-6 py-6 text-white"
            style={{ backgroundColor: ADMIN_BLACK }}
          >
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-xl shrink-0">
                🛡️
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 truncate">
                  {leagueName}
                </p>
                <h1 className="text-xl font-extrabold tracking-tight">
                  Super Admin Login
                </h1>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-300 leading-relaxed">
              Restricted district administration portal. Only the authorized
              Super Administrator Google account is permitted.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {currentUserProfile &&
              (currentUserProfile.role || "").toLowerCase() !== "admin" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  You are currently signed in as{" "}
                  <strong>{currentUserProfile.name}</strong> (
                  {(currentUserProfile.role || "staff").toUpperCase()}). Sign in
                  below with the authorized Super Admin Google account to switch
                  to League Admin mode.
                </div>
              )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {!isDemoMode ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleGoogleAdminSignIn(false)}
                  className="w-full flex items-center justify-center gap-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-3.5 text-sm font-bold shadow-sm active:scale-[0.99] transition disabled:opacity-60"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white">
                    <GoogleIcon />
                  </span>
                  {loading
                    ? "Verifying Super Admin..."
                    : "Sign in with Google"}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleGoogleAdminSignIn(true)}
                  className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
                >
                  Popup blocked or mobile browser? Use full-page Google Sign-In
                  →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-2">
                  <p className="font-bold text-amber-950">
                    Local Demo Mode Active
                  </p>
                  <p>
                    Google Sign-In is disabled while running in local offline
                    demo mode.
                  </p>
                  {canToggleLiveFirebase && (
                    <button
                      type="button"
                      onClick={exitLocalDemoMode}
                      className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-bold"
                    >
                      Switch to Live Firebase →
                    </button>
                  )}
                </div>
                {demoAdminAccount && onDemoAdminSignIn && (
                  <button
                    type="button"
                    onClick={() => onDemoAdminSignIn(demoAdminAccount)}
                    className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 text-sm transition"
                  >
                    Enter Demo Super Admin →
                  </button>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[11px] text-slate-600 leading-relaxed">
              <strong className="text-slate-800">Security Notice:</strong> Any
              unauthorized Google account attempting to sign in here is
              immediately signed out and denied access. Coaches and sideline
              managers should use the standard Sign In page.
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={onBackToApp}
                className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
              >
                ← Back to App
              </button>
              {onOpenPrivacy && (
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Privacy Policy
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
