import { useEffect, useState } from "react";
import { signInWithPopup, signInWithRedirect, signOut } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, buildGoogleProvider, db } from "../lib/firebase";
import {
  canToggleLiveFirebase,
  enterLocalDemoMode,
  exitLocalDemoMode,
  getDemoAccounts,
  isDemoMode,
  redeemInvite,
  resetDemoData,
  signInWithManagerAccessCode,
  verifyInvite,
} from "../lib/dataStore";
import { SUPER_ADMIN_EMAIL } from "../lib/constants";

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

export const PENDING_INVITE_STORAGE_KEY = "district_soccer_pending_invite_v1";

function shouldPreferRedirectAuth() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /FxiOS|CriOS|EdgiOS|GSA|FBAN|FBAV|Instagram/i.test(ua) ||
    Boolean(window.navigator?.standalone)
  );
}

export default function LoginView({
  initialInviteCode = "",
  externalAuthError = "",
  leagueName = "District Soccer League",
  onDemoSignIn,
  onManagerCodeSignIn,
  onClearInvite,
  onOpenPrivacy,
  onOpenAdminLogin,
}) {
  const [mode, setMode] = useState(initialInviteCode ? "invite" : "signin");
  const [inviteCode, setInviteCode] = useState(initialInviteCode.trim().toUpperCase());
  const [inviteData, setInviteData] = useState(null);
  const [checkingInvite, setCheckingInvite] = useState(Boolean(initialInviteCode));

  const [managerCode, setManagerCode] = useState("");
  const [managerName, setManagerName] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(externalAuthError || "");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    if (externalAuthError) setErrorMsg(externalAuthError);
  }, [externalAuthError]);

  const demoAccounts = isDemoMode ? getDemoAccounts() : [];

  useEffect(() => {
    const clean = initialInviteCode.trim().toUpperCase();
    if (!clean) return;
    let active = true;
    verifyInvite(clean).then((res) => {
      if (!active) return;
      if (res.ok) {
        setInviteData(res.invite);
        setErrorMsg("");
      } else {
        setErrorMsg(res.error);
      }
      setCheckingInvite(false);
    });
    return () => {
      active = false;
    };
  }, [initialInviteCode]);

  async function handleVerifyInvite(e) {
    e.preventDefault();
    setErrorMsg("");
    setCheckingInvite(true);
    try {
      const res = await verifyInvite(inviteCode);
      if (!res.ok) {
        setInviteData(null);
        setErrorMsg(res.error);
      } else {
        setInviteData(res.invite);
      }
    } finally {
      setCheckingInvite(false);
    }
  }

  async function handleGoogleSignIn(forceRedirect = false) {
    if (isDemoMode) {
      setErrorMsg("Firebase is not configured yet. Choose one of the Demo accounts below to explore.");
      return;
    }
    setErrorMsg("");
    setLoading(true);
    const provider = buildGoogleProvider();

    if (forceRedirect || shouldPreferRedirectAuth()) {
      try {
        localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
        await signInWithRedirect(auth, provider);
        return;
      } catch (err) {
        setErrorMsg(err.message || "Google sign-in redirect failed.");
        setLoading(false);
        return;
      }
    }

    try {
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      const email = (user.email || "").toLowerCase();
      const userSnap = await getDoc(doc(db, "users", user.uid));

      if (!userSnap.exists()) {
        const isGoogle = Boolean(
          user.providerData?.some((p) => p?.providerId === "google.com")
        );
        if (email === SUPER_ADMIN_EMAIL && user.emailVerified && isGoogle) {
          await setDoc(doc(db, "users", user.uid), {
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
          return;
        }
        await signOut(auth);
        setErrorMsg(
          "No active coach or manager account found for that Google email. Ask your League Admin or Coach for an invite link, or use the Invite Code tab."
        );
      } else if (userSnap.data().active === false) {
        await signOut(auth);
        setErrorMsg("Your account is currently inactive. Contact the League Admin.");
      }
    } catch (err) {
      if (err.code === "auth/popup-closed-by-user") {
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
      if (fallbackCodes.includes(err.code)) {
        try {
          localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr) {
          setErrorMsg(redirectErr.message || "Google sign-in failed.");
        }
      } else {
        setErrorMsg(err.message || "Google sign-in failed.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRedeemInviteWithGoogle(forceRedirect = false) {
    if (!inviteData) return;
    setErrorMsg("");
    setLoading(true);
    try {
      if (isDemoMode) {
        const uid = `demo_invited_${Date.now()}`;
        const email = inviteData.email || `coach_${Date.now()}@district.edu`;
        const profile = await redeemInvite(inviteData.code, uid, email, inviteData.email ? inviteData.email.split("@")[0] : "Invited Staff");
        onDemoSignIn?.(profile);
        onClearInvite?.();
        return;
      }

      const provider = buildGoogleProvider(inviteData.email || "");
      if (forceRedirect || shouldPreferRedirectAuth()) {
        localStorage.setItem(PENDING_INVITE_STORAGE_KEY, inviteData.code);
        await signInWithRedirect(auth, provider);
        return;
      }

      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      const email = (user.email || "").toLowerCase();
      if (inviteData.email && inviteData.email.toLowerCase() !== email) {
        await signOut(auth);
        setErrorMsg(`This invite is restricted to ${inviteData.email}. You signed in as ${email}.`);
        return;
      }
      await redeemInvite(inviteData.code, user.uid, email, user.displayName || email.split("@")[0]);
      localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
      onClearInvite?.();
    } catch (err) {
      if (err.code === "auth/popup-closed-by-user") {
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
      if (fallbackCodes.includes(err.code)) {
        try {
          localStorage.setItem(PENDING_INVITE_STORAGE_KEY, inviteData.code);
          await signInWithRedirect(auth, buildGoogleProvider(inviteData.email || ""));
          return;
        } catch (redirectErr) {
          setErrorMsg(redirectErr.message || "Could not redeem invite.");
        }
      } else {
        setErrorMsg(err.message || "Could not redeem invite.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleManagerCodeSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const profile = await signInWithManagerAccessCode(managerCode, managerName);
      onManagerCodeSignIn?.(profile);
    } catch (err) {
      setErrorMsg(err.message || "Could not sign in with that code.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="bg-emerald-900 px-6 py-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
            {leagueName}
          </p>
          <h2 className="mt-1 text-xl font-bold">Coach, Manager &amp; Admin Sign In</h2>
          <p className="mt-1 text-sm text-emerald-100">
            Report scores, manage Boys &amp; Girls rosters, and run the offline-ready live pitch tracker.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMsg("");
            }}
            className={`py-3 px-2 text-center transition ${
              mode === "signin"
                ? "bg-white text-emerald-800 border-b-2 border-emerald-700"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Coach / Staff
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("managerCode");
              setErrorMsg("");
            }}
            className={`py-3 px-2 text-center transition ${
              mode === "managerCode"
                ? "bg-white text-emerald-800 border-b-2 border-emerald-700"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Manager Code
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("invite");
              setErrorMsg("");
            }}
            className={`py-3 px-2 text-center transition ${
              mode === "invite"
                ? "bg-white text-emerald-800 border-b-2 border-emerald-700"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Have Invite Code
          </button>
        </div>

        <div className="p-6 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {statusMsg}
            </div>
          )}

          {/* TAB 1: Coach / Admin Google Sign-In */}
          {mode === "signin" && (
            <div className="space-y-4">
              {!isDemoMode && (
                <div className="space-y-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleGoogleSignIn(false)}
                    className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 active:scale-[0.99] transition disabled:opacity-60"
                  >
                    <GoogleIcon />
                    {loading ? "Signing in..." : "Sign in with Google"}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleGoogleSignIn(true)}
                    className="w-full text-center text-xs font-semibold text-slate-500 hover:text-emerald-800 underline"
                  >
                    Popup blocked or district SSO? Use full-page Google Sign-In →
                  </button>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                      <p className="font-bold text-slate-800">🧪 Want to practice locally?</p>
                      <p className="mt-0.5">
                        Test with sample Menifee teams &amp; live pitch stats offline without touching live Firebase data.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={enterLocalDemoMode}
                      className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-900 shrink-0"
                    >
                      Launch Local Demo
                    </button>
                  </div>
                </div>
              )}

              {isDemoMode && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-amber-950">Local Offline Demo Mode Active</p>
                      <p className="mt-1">
                        Running strictly in local browser storage with sample Menifee District teams — zero writes to live Firebase.
                      </p>
                    </div>
                    {canToggleLiveFirebase && (
                      <button
                        type="button"
                        onClick={exitLocalDemoMode}
                        className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-bold shrink-0"
                      >
                        Switch to Live Firebase →
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Quick Sign-In as Demo Account
                    </p>
                    {demoAccounts.map((acc) => {
                      const divBadge =
                        acc.role === "admin"
                          ? "All Schools · Boys & Girls"
                          : `${acc.schoolName} · ${(acc.divisions || [])
                              .map((d) => (d === "girls" ? "Girls" : "Boys"))
                              .join(" & ")}`;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => onDemoSignIn?.(acc)}
                          className="w-full text-left rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 px-4 py-3 transition flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                              {acc.name}
                              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                                {acc.role}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">{divBadge}</div>
                          </div>
                          <span className="text-emerald-700 font-bold text-sm">Enter →</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setStatusMsg("Demo league data reset to initial sample season.");
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
                    >
                      Reset Demo Data
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Sideline Manager Access Code */}
          {mode === "managerCode" && (
            <form onSubmit={handleManagerCodeSubmit} className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
                Student managers can sign into a sideline device without a Google account using the{" "}
                <strong className="text-slate-900">Manager Access Code</strong> generated by their coach.
                {isDemoMode && (
                  <span className="block mt-1 font-semibold text-emerald-800">
                    Demo Code to try: <code className="bg-emerald-100 px-1.5 py-0.5 rounded">HHSOCCER</code>
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Manager Access Code
                </label>
                <input
                  type="text"
                  required
                  value={managerCode}
                  onChange={(e) => setManagerCode(e.target.value.toUpperCase())}
                  placeholder="e.g. HHSOCCER"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-mono font-bold tracking-widest uppercase focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Your Name (Optional)
                </label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="e.g. Jordan (Sideline iPad)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !managerCode.trim()}
                className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 text-sm transition disabled:opacity-50"
              >
                {loading ? "Connecting..." : "Enter Sideline Stat Tracker"}
              </button>
            </form>
          )}

          {/* TAB 3: Invite Redemption */}
          {mode === "invite" && (
            <div className="space-y-4">
              {!inviteData ? (
                <form onSubmit={handleVerifyInvite} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Invite Code
                    </label>
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="Enter 8-character invite code"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-mono font-bold tracking-widest uppercase focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={checkingInvite || !inviteCode.trim()}
                    className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 text-sm transition disabled:opacity-50"
                  >
                    {checkingInvite ? "Verifying..." : "Verify Invite Code"}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1 text-sm">
                    <p className="font-bold text-emerald-950">Invite Verified ✓</p>
                    <p className="text-emerald-900">
                      Role: <strong className="uppercase">{inviteData.role}</strong>
                    </p>
                    {inviteData.schoolName && (
                      <p className="text-emerald-900">
                        School: <strong>{inviteData.schoolName}</strong>
                      </p>
                    )}
                    {inviteData.divisions?.length > 0 && (
                      <p className="text-emerald-900">
                        Team(s):{" "}
                        <strong>
                          {inviteData.divisions
                            .map((d) => (d === "girls" ? "Girls" : "Boys"))
                            .join(" & ")}{" "}
                          Soccer
                        </strong>
                      </p>
                    )}
                    {inviteData.email && (
                      <p className="text-xs text-emerald-800 pt-1">
                        Invited email: {inviteData.email}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRedeemInviteWithGoogle(false)}
                    className="w-full flex items-center justify-center gap-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-4 py-3 text-sm transition disabled:opacity-50"
                  >
                    {!isDemoMode && <GoogleIcon />}
                    {loading
                      ? "Activating..."
                      : isDemoMode
                      ? "Activate Invited Account (Demo)"
                      : "Continue with Google to Activate"}
                  </button>
                  {!isDemoMode && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleRedeemInviteWithGoogle(true)}
                      className="w-full text-center text-xs font-semibold text-slate-500 hover:text-emerald-800 underline"
                    >
                      Opened from email app or district SSO? Use full-page Google Sign-In →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex flex-col items-center gap-2 text-center">
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-xs font-semibold text-emerald-800 hover:underline"
              >
                🔒 Student Data &amp; Privacy Policy
              </button>
            )}
            <a
              href="/admin"
              onClick={(e) => {
                if (
                  onOpenAdminLogin &&
                  !e.metaKey &&
                  !e.ctrlKey &&
                  !e.shiftKey &&
                  !e.altKey &&
                  e.button === 0
                ) {
                  e.preventDefault();
                  onOpenAdminLogin();
                }
              }}
              className="text-[11px] font-medium text-slate-400 hover:text-slate-600 hover:underline transition"
            >
              Super Admin Login
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
