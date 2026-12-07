import { useEffect, useMemo, useState } from "react";
import { getRedirectResult, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, checkPendingCloudSync, clearOfflineFirestoreCache, db } from "./lib/firebase";
import {
  clearAllLocalMatchDrafts,
  getSyncStatusSnapshot,
  isDemoMode,
  redeemInvite,
  subscribeCustomFormations,
  subscribeLeague,
  subscribeMatches,
  subscribePlayers,
  subscribeSchools,
} from "./lib/dataStore";
import {
  ADMIN_BLACK,
  DEFAULT_LEAGUE_GREEN,
  buildHeaderTheme,
  formatDivisionLabel,
} from "./lib/constants";

import OfflineSyncBadge from "./components/OfflineSyncBadge";
import LoginView, { PENDING_INVITE_STORAGE_KEY } from "./components/LoginView";
import AdminLoginPage, {
  ADMIN_REDIRECT_STORAGE_KEY,
  isAuthorizedSuperAdminUser,
} from "./components/AdminLoginPage";
import PublicStandingsPage from "./components/PublicStandingsPage";
import TeamStatsPage from "./components/TeamStatsPage";
import RecordsPage from "./components/RecordsPage";
import TeamRosterManager from "./components/TeamRosterManager";
import ScheduleManager from "./components/ScheduleManager";
import LivePitchTracker from "./components/LivePitchTracker";
import MatchBoxScore from "./components/MatchBoxScore";
import LeagueAdminPanel from "./components/LeagueAdminPanel";
import HelpFeedbackModal from "./components/HelpFeedbackModal";
import PrivacyPolicyPage from "./components/PrivacyPolicyPage";

const DEMO_SESSION_KEY = "district_soccer_demo_user_v1";

function parsePrivacyRoute() {
  if (typeof window === "undefined") return false;
  const pathname = window.location.pathname || "/";
  if (pathname === "/privacy" || pathname.startsWith("/privacy/")) {
    return true;
  }
  const params = new URLSearchParams(window.location.search);
  return params.has("privacy");
}

function parseAdminRoute() {
  if (typeof window === "undefined") return false;
  const pathname = window.location.pathname || "/";
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export default function App() {
  // Auth & Profile State
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [userProfile, setUserProfile] = useState(() => {
    if (!isDemoMode) return null;
    try {
      const saved = sessionStorage.getItem(DEMO_SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(!isDemoMode);
  const [authRedirectError, setAuthRedirectError] = useState("");

  // League Data
  const [league, setLeague] = useState(null);
  const [schools, setSchools] = useState([]);
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [customFormations, setCustomFormations] = useState([]);

  // Invite URL detection (?invite=CODE)
  const [initialInviteCode, setInitialInviteCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("invite") || "";
  });

  // Navigation State
  const [publicTab, setPublicTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("invite") ? "login" : "standings";
  });
  const [staffTab, setStaffTab] = useState("schedule");
  const [publicDivision, setPublicDivision] = useState("boys");
  const [selectedPublicTeamId, setSelectedPublicTeamId] = useState("");
  const [activeMatchId, setActiveMatchId] = useState("");
  const [boxScoreMatchId, setBoxScoreMatchId] = useState("");
  const [boxScoreBackTarget, setBoxScoreBackTarget] = useState("standings");

  // Coach / Admin active workspace context (School & Boys/Girls Division)
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [staffDivision, setStaffDivision] = useState("boys");

  // Modals & Mobile Drawer
  const [privacyView, setPrivacyView] = useState(() => parsePrivacyRoute());
  const [adminView, setAdminView] = useState(() => parseAdminRoute());
  const [adminAuthError, setAdminAuthError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [liveMatchUnfinished, setLiveMatchUnfinished] = useState(false);
  const [pendingLeaveAction, setPendingLeaveAction] = useState(null);
  const [signOutSyncWarning, setSignOutSyncWarning] = useState(null); // null | { reason: "offline" | "pending_writes" }
  const [checkingSignOutSync, setCheckingSignOutSync] = useState(false);

  // Sync /privacy and /admin routes with browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setPrivacyView(parsePrivacyRoute());
      setAdminView(parseAdminRoute());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function openPrivacyPage() {
    setAdminView(false);
    setPrivacyView(true);
    setMobileMenuOpen(false);
    try {
      window.history.pushState({}, "", "/privacy");
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function exitPrivacyPage() {
    setPrivacyView(false);
    try {
      window.history.pushState({}, "", "/");
    } catch {
      // ignore
    }
  }

  function openAdminLogin() {
    setAdminAuthError("");
    setPrivacyView(false);
    setAdminView(true);
    setMobileMenuOpen(false);
    try {
      window.history.pushState({}, "", "/admin");
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function exitAdminLogin(openAdminTab = false) {
    setAdminView(false);
    setAdminAuthError("");
    if (openAdminTab) {
      setStaffTab("admin");
    }
    try {
      window.history.replaceState({}, "", "/");
    } catch {
      // ignore
    }
  }

  // Strip ?invite from URL after reading
  useEffect(() => {
    if (window.location.search.includes("invite=")) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Firebase Auth listener + Redirect result handler (completes invite redemption or admin bootstrap after redirect!)
  useEffect(() => {
    if (isDemoMode || !auth) return;

    getRedirectResult(auth)
      .then(async (result) => {
        if (!result?.user) return;
        const fbUser = result.user;
        const email = (fbUser.email || "").toLowerCase();
        const isAdminRedirect =
          localStorage.getItem(ADMIN_REDIRECT_STORAGE_KEY) === "1" ||
          parseAdminRoute();
        localStorage.removeItem(ADMIN_REDIRECT_STORAGE_KEY);

        if (isAdminRedirect) {
          if (!isAuthorizedSuperAdminUser(fbUser)) {
            const attemptedEmail = (fbUser.email || "").trim();
            await signOut(auth);
            setAdminAuthError(
              attemptedEmail
                ? `Access denied for ${attemptedEmail}. Only the authorized Super Admin Google account is permitted here. You have been signed out.`
                : "Access denied. Only the authorized Super Admin Google account is permitted here. You have been signed out."
            );
            setAdminView(true);
            return;
          }
          const userSnap = await getDoc(doc(db, "users", fbUser.uid));
          if (!userSnap.exists()) {
            await setDoc(doc(db, "users", fbUser.uid), {
              name: fbUser.displayName || "League Admin",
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
            setAdminAuthError(
              "Your Super Admin account is currently marked inactive."
            );
            setAdminView(true);
            return;
          }
          setAdminView(false);
          setAdminAuthError("");
          setStaffTab("admin");
          try {
            window.history.replaceState({}, "", "/");
          } catch {
            // ignore
          }
          return;
        }

        const pendingCode = localStorage.getItem(PENDING_INVITE_STORAGE_KEY) || "";

        if (pendingCode) {
          try {
            await redeemInvite(
              pendingCode,
              fbUser.uid,
              email,
              fbUser.displayName || email.split("@")[0]
            );
            localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
            setInitialInviteCode("");
          } catch (err) {
            localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
            await signOut(auth);
            setAuthRedirectError(err?.message || "Could not redeem invite after Google Sign-In.");
            setPublicTab("login");
          }
          return;
        }

        const userSnap = await getDoc(doc(db, "users", fbUser.uid));
        if (!userSnap.exists()) {
          if (isAuthorizedSuperAdminUser(fbUser)) {
            await setDoc(doc(db, "users", fbUser.uid), {
              name: fbUser.displayName || "League Admin",
              email,
              role: "admin",
              schoolId: "",
              schoolName: "",
              divisions: ["boys", "girls"],
              active: true,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
          } else {
            await signOut(auth);
            setAuthRedirectError(
              "No active coach or manager account found for that Google email. Ask your League Admin or Coach for an invite link."
            );
            setPublicTab("login");
          }
        }
      })
      .catch((err) => {
        const wasAdminRedirect =
          localStorage.getItem(ADMIN_REDIRECT_STORAGE_KEY) === "1" ||
          parseAdminRoute();
        localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
        localStorage.removeItem(ADMIN_REDIRECT_STORAGE_KEY);
        if (err?.code && err.code !== "auth/popup-closed-by-user") {
          const msg =
            "Google Sign-In could not finish in this browser view. If you opened this link inside Gmail/Mail, tap 'Open in Safari / Chrome' and try again.";
          if (wasAdminRedirect) {
            setAdminAuthError(msg);
            setAdminView(true);
          } else {
            setAuthRedirectError(msg);
            setPublicTab("login");
          }
        }
      });

    return onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserProfile(null);
        setAuthLoading(false);
      }
    });
  }, []);

  // Firestore user profile listener (live mode)
  useEffect(() => {
    if (isDemoMode || !firebaseUser || !db) return;
    return onSnapshot(doc(db, "users", firebaseUser.uid), async (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.active === false) {
          setUserProfile(null);
          await signOut(auth);
        } else {
          setUserProfile({ id: snap.id, ...data });
        }
      } else {
        setUserProfile(null);
      }
      setAuthLoading(false);
    });
  }, [firebaseUser]);

  // Core League Data Subscriptions
  useEffect(() => {
    const u1 = subscribeLeague(setLeague);
    const u2 = subscribeSchools(setSchools);
    const u3 = subscribeMatches(setMatches);
    return () => {
      u1?.();
      u2?.();
      u3?.();
    };
  }, []);

  const role = (userProfile?.role || "").toLowerCase();
  const isSignedIn = Boolean(userProfile);
  const isAdmin = role === "admin";
  const isCoach = role === "coach";
  const isManager = role === "manager";

  // If already signed in as verified Super Admin and visiting /admin, land directly in League Admin
  useEffect(() => {
    if (adminView && isSignedIn && isAdmin) {
      setAdminView(false);
      setAdminAuthError("");
      setStaffTab("admin");
      try {
        window.history.replaceState({}, "", "/");
      } catch {
        // ignore
      }
    }
  }, [adminView, isSignedIn, isAdmin]);

  const allowedDivisions = useMemo(() => {
    if (!userProfile) return ["boys", "girls"];
    if (isAdmin) return ["boys", "girls"];
    const divs = Array.isArray(userProfile.divisions) && userProfile.divisions.length
      ? userProfile.divisions
      : ["boys"];
    return divs;
  }, [userProfile, isAdmin]);

  // Sync coach's default school & division whenever profile or schools load
  useEffect(() => {
    if (!userProfile) return;
    if (isAdmin) {
      if (!selectedSchoolId && schools.length > 0) {
        setSelectedSchoolId(schools[0].id);
      }
    } else if (userProfile.schoolId) {
      setSelectedSchoolId(userProfile.schoolId);
    }
    if (!allowedDivisions.includes(staffDivision)) {
      setStaffDivision(allowedDivisions[0] || "boys");
    }
  }, [userProfile, isAdmin, schools, selectedSchoolId, allowedDivisions, staffDivision]);

  const effectiveSchoolId = isAdmin
    ? selectedSchoolId || schools[0]?.id || ""
    : userProfile?.schoolId || "";

  // Subscribe to players & custom formations (only needed for signed-in staff/coaches/managers)
  useEffect(() => {
    if (!isSignedIn) {
      setPlayers([]);
      setCustomFormations([]);
      return;
    }
    const targetSchool = isAdmin ? "" : effectiveSchoolId;
    const uPlayers = subscribePlayers(targetSchool, setPlayers);
    const uForms = subscribeCustomFormations(targetSchool, setCustomFormations);
    return () => {
      uPlayers?.();
      uForms?.();
    };
  }, [isSignedIn, isAdmin, effectiveSchoolId]);

  const activeSchool = useMemo(
    () => schools.find((s) => s.id === effectiveSchoolId) || null,
    [schools, effectiveSchoolId]
  );

  // Dynamic Header Theme (matches xc-timing-app: Public = Green, Admin = Black, Coach/Manager = School Color)
  const headerThemeHex = !isSignedIn
    ? DEFAULT_LEAGUE_GREEN
    : isAdmin
    ? ADMIN_BLACK
    : activeSchool?.primaryColor || DEFAULT_LEAGUE_GREEN;

  const theme = useMemo(() => buildHeaderTheme(headerThemeHex), [headerThemeHex]);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", headerThemeHex);
  }, [headerThemeHex]);

  const activeLiveMatch = useMemo(
    () => matches.find((m) => m.id === activeMatchId) || null,
    [matches, activeMatchId]
  );

  const activeBoxScoreMatch = useMemo(
    () => matches.find((m) => m.id === boxScoreMatchId) || null,
    [matches, boxScoreMatchId]
  );

  function handleDemoOrCodeSignIn(profile) {
    setUserProfile(profile);
    if (isDemoMode) {
      try {
        sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
    }
    const r = (profile.role || "").toLowerCase();
    setStaffTab(r === "admin" ? "admin" : "schedule");
    setActiveMatchId("");
    setBoxScoreMatchId("");
    if (profile.divisions?.length) {
      setStaffDivision(profile.divisions[0]);
    }
  }

  function guardLivePitchExit(actionFn) {
    if (isSignedIn && activeLiveMatch && liveMatchUnfinished) {
      setPendingLeaveAction(() => actionFn);
      return;
    }
    actionFn();
  }

  async function executeSignOut() {
    setSignOutSyncWarning(null);
    setMobileMenuOpen(false);
    setActiveMatchId("");
    setBoxScoreMatchId("");
    setLiveMatchUnfinished(false);
    setUserProfile(null);
    setPublicTab("standings");
    clearAllLocalMatchDrafts();
    try {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // ignore
    }
    if (!isDemoMode && auth) {
      try {
        await signOut(auth);
      } catch {
        // ignore
      }
      await clearOfflineFirestoreCache();
      try {
        sessionStorage.clear();
      } catch {
        // ignore
      }
      window.location.replace("/");
    }
  }

  async function attemptGuardedSignOut() {
    if (isDemoMode) {
      await executeSignOut();
      return;
    }
    setCheckingSignOutSync(true);
    try {
      const snap = getSyncStatusSnapshot();
      const syncRes = await checkPendingCloudSync(3000);
      if (!syncRes.synced || !snap.isOnline || snap.pendingWrites > 0) {
        setSignOutSyncWarning({
          reason: !snap.isOnline || syncRes.reason === "offline" ? "offline" : "pending_writes",
        });
        return;
      }
      await executeSignOut();
    } finally {
      setCheckingSignOutSync(false);
    }
  }

  function handleSignOut() {
    guardLivePitchExit(() => {
      attemptGuardedSignOut();
    });
  }

  function openPublicTeamStats(schoolId, division) {
    setSelectedPublicTeamId(schoolId);
    setPublicDivision(division || publicDivision);
    setBoxScoreMatchId("");
    if (isSignedIn) {
      setStaffTab("teamStats");
      if (isAdmin) setSelectedSchoolId(schoolId);
    } else {
      setPublicTab("teamStats");
    }
  }

  function openBoxScore(match, fromTab) {
    setBoxScoreBackTarget(fromTab);
    setBoxScoreMatchId(match.id);
    setActiveMatchId("");
  }

  function launchLivePitch(match) {
    setActiveMatchId(match.id);
    setBoxScoreMatchId("");
    if (isAdmin && match.homeSchoolId) {
      setSelectedSchoolId(match.homeSchoolId);
    }
  }

  if (privacyView) {
    return (
      <PrivacyPolicyPage
        isSignedIn={isSignedIn}
        leagueName={league?.leagueName || "District Soccer Stats"}
        onExitPrivacy={exitPrivacyPage}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 font-semibold">
        Loading District Soccer Stats...
      </div>
    );
  }

  if (adminView) {
    return (
      <AdminLoginPage
        leagueName={league?.leagueName || "District Soccer League"}
        externalAuthError={adminAuthError}
        currentUserProfile={userProfile}
        onAdminAuthenticated={() => exitAdminLogin(true)}
        onDemoAdminSignIn={(acc) => {
          handleDemoOrCodeSignIn(acc);
          exitAdminLogin(true);
        }}
        onBackToApp={() => exitAdminLogin(false)}
        onOpenPrivacy={openPrivacyPage}
      />
    );
  }

  // Navigation Definitions
  const publicNav = [
    { id: "standings", label: "🏆 Standings & Scores" },
    { id: "teamStats", label: "📊 Team Stats" },
    { id: "records", label: "⚡ League Records" },
    { id: "login", label: "🔐 Coach / Manager Login" },
  ];

  const staffNav = [
    { id: "schedule", label: "📅 Schedule & Live Pitch", roles: ["admin", "coach", "manager"] },
    { id: "roster", label: "🏫 Team, Roster & Managers", roles: ["admin", "coach"] },
    { id: "teamStats", label: "📊 My Team Stats & Records", roles: ["admin", "coach", "manager"] },
    { id: "standings", label: "🏆 League Standings", roles: ["admin", "coach", "manager"] },
    { id: "records", label: "⚡ League Records", roles: ["admin", "coach", "manager"] },
    { id: "admin", label: "⚙️ League Admin", roles: ["admin"] },
  ].filter((t) => t.roles.includes(role));

  const currentNavItems = isSignedIn ? staffNav : publicNav;
  const activeNavId = isSignedIn ? staffTab : publicTab;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* TOP BRANDED HEADER */}
      <header
        className="no-print sticky top-0 z-40 shadow-md"
        style={{ backgroundColor: theme.headerBg, color: theme.headerText }}
      >
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          {/* Left Logo + Title */}
          <div className="flex items-center gap-3 min-w-0">
            {isSignedIn && activeSchool?.logoUrl && !isAdmin ? (
              <img
                src={activeSchool.logoUrl}
                alt={activeSchool.name}
                className="h-10 w-10 rounded-xl bg-white p-0.5 object-contain shrink-0"
              />
            ) : (
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                style={{ backgroundColor: theme.badgeBg, border: `1px solid ${theme.badgeBorder}` }}
              >
                ⚽
              </div>
            )}

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                {league?.leagueName || "District Soccer League"}
              </h1>
              <p className="text-xs truncate" style={{ color: theme.subText }}>
                {isSignedIn
                  ? isAdmin
                    ? `League Admin · ${userProfile.name}`
                    : `${activeSchool?.name || userProfile.schoolName || "Team"} · ${allowedDivisions
                        .map(formatDivisionLabel)
                        .join(" & ")} (${role.toUpperCase()})`
                  : `${league?.districtName || "District Athletics"} · Public Live Stats & Standings`}
              </p>
            </div>
          </div>

          {/* Right Status + Help + Sign Out + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <OfflineSyncBadge />
            </div>

            {isSignedIn && (
              <>
                <button
                  type="button"
                  onClick={() => setShowHelpModal(true)}
                  className="hidden md:inline-flex items-center rounded-xl px-3 py-1.5 text-xs font-bold transition"
                  style={{ backgroundColor: theme.badgeBg, border: `1px solid ${theme.badgeBorder}` }}
                >
                  ❓ Help
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="hidden md:inline-flex items-center rounded-xl px-3 py-1.5 text-xs font-bold transition hover:opacity-90"
                  style={{ backgroundColor: "rgba(0,0,0,0.24)" }}
                >
                  Sign Out
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden rounded-xl px-3 py-1.5 text-sm font-bold"
              style={{ backgroundColor: theme.badgeBg, border: `1px solid ${theme.badgeBorder}` }}
            >
              {mobileMenuOpen ? "✕" : "☰ Menu"}
            </button>
          </div>
        </div>

        {/* Desktop Sub-Nav Bar */}
        <nav
          className="hidden md:block border-t border-white/10"
          style={{ backgroundColor: theme.subBg }}
        >
          <div className="mx-auto max-w-7xl px-4 py-2 flex items-center gap-1.5 overflow-x-auto">
            {currentNavItems.map((item) => {
              const isActive = activeNavId === item.id && !activeMatchId && !boxScoreMatchId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    guardLivePitchExit(() => {
                      setActiveMatchId("");
                      setBoxScoreMatchId("");
                      if (isSignedIn) setStaffTab(item.id);
                      else setPublicTab(item.id);
                    });
                  }}
                  className="rounded-xl px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition"
                  style={
                    isActive
                      ? { backgroundColor: theme.activePillBg, color: theme.activePillText }
                      : { color: theme.idleTabText }
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className="md:hidden px-4 py-3 space-y-2 border-t border-white/15"
            style={{ backgroundColor: theme.subBg }}
          >
            <div className="pb-1">
              <OfflineSyncBadge />
            </div>
            {currentNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  guardLivePitchExit(() => {
                    setActiveMatchId("");
                    setBoxScoreMatchId("");
                    if (isSignedIn) setStaffTab(item.id);
                    else setPublicTab(item.id);
                  });
                }}
                className="w-full text-left rounded-xl px-3.5 py-2.5 text-sm font-bold"
                style={
                  activeNavId === item.id
                    ? { backgroundColor: theme.activePillBg, color: theme.activePillText }
                    : { backgroundColor: "rgba(255,255,255,0.08)", color: theme.idleTabText }
                }
              >
                {item.label}
              </button>
            ))}
            {isSignedIn && (
              <div className="pt-2 border-t border-white/15 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowHelpModal(true);
                  }}
                  className="flex-1 rounded-xl bg-white/15 py-2 text-xs font-bold"
                >
                  ❓ Help &amp; Feedback
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex-1 rounded-xl bg-red-600/80 text-white py-2 text-xs font-bold"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {/* LIVE PITCH TRACKER (Full Focus Mode) */}
        {isSignedIn && activeLiveMatch ? (
          <LivePitchTracker
            match={activeLiveMatch}
            matches={matches}
            school={
              schools.find(
                (s) =>
                  s.id ===
                  (isAdmin
                    ? activeLiveMatch.homeSchoolId || effectiveSchoolId
                    : effectiveSchoolId)
              ) || activeSchool
            }
            players={players}
            customFormations={customFormations}
            onUnfinishedStateChange={setLiveMatchUnfinished}
            onBackToSchedule={() =>
              guardLivePitchExit(() => {
                setActiveMatchId("");
              })
            }
            onOpenBoxScore={(m) =>
              guardLivePitchExit(() => {
                openBoxScore(m, "schedule");
              })
            }
          />
        ) : activeBoxScoreMatch ? (
          /* MATCH BOX SCORE VIEW */
          <MatchBoxScore
            match={activeBoxScoreMatch}
            schools={schools}
            players={isSignedIn ? players : []}
            defaultSchoolId={isSignedIn ? effectiveSchoolId : selectedPublicTeamId}
            publicOnly={!isSignedIn}
            isAdmin={isAdmin}
            canEdit={
              isSignedIn &&
              (isAdmin ||
                activeBoxScoreMatch.homeSchoolId === effectiveSchoolId ||
                activeBoxScoreMatch.awaySchoolId === effectiveSchoolId)
            }
            onBack={() => {
              setBoxScoreMatchId("");
              if (isSignedIn) setStaffTab(boxScoreBackTarget || "schedule");
              else setPublicTab(boxScoreBackTarget || "standings");
            }}
            onLaunchLivePitch={isSignedIn ? launchLivePitch : null}
          />
        ) : !isSignedIn ? (
          /* PUBLIC SITE VIEWS */
          <>
            {publicTab === "standings" && (
              <PublicStandingsPage
                league={league}
                schools={schools}
                matches={matches}
                division={publicDivision}
                onChangeDivision={setPublicDivision}
                onSelectTeam={openPublicTeamStats}
                onOpenBoxScore={(m) => openBoxScore(m, "standings")}
              />
            )}

            {publicTab === "teamStats" && (
              <TeamStatsPage
                schoolId={selectedPublicTeamId || schools[0]?.id || ""}
                division={publicDivision}
                schools={schools}
                players={[]}
                matches={matches}
                league={league}
                publicOnly={true}
                canSwitchDivision={true}
                onChangeSchool={setSelectedPublicTeamId}
                onChangeDivision={setPublicDivision}
                onBackToStandings={() => setPublicTab("standings")}
                onOpenBoxScore={(m) => openBoxScore(m, "teamStats")}
              />
            )}

            {publicTab === "records" && (
              <RecordsPage
                schools={schools}
                players={[]}
                matches={matches}
                league={league}
                division={publicDivision}
                onChangeDivision={setPublicDivision}
                publicOnly={true}
                onSelectTeam={openPublicTeamStats}
              />
            )}

            {publicTab === "login" && (
              <LoginView
                initialInviteCode={initialInviteCode}
                externalAuthError={authRedirectError}
                leagueName={league?.leagueName}
                onDemoSignIn={handleDemoOrCodeSignIn}
                onManagerCodeSignIn={handleDemoOrCodeSignIn}
                onClearInvite={() => setInitialInviteCode("")}
                onOpenPrivacy={openPrivacyPage}
                onOpenAdminLogin={openAdminLogin}
              />
            )}
          </>
        ) : (
          /* SIGNED-IN COACH, MANAGER & LEAGUE ADMIN VIEWS */
          <>
            {staffTab === "schedule" && (
              <ScheduleManager
                userProfile={userProfile}
                league={league}
                schools={schools}
                matches={matches}
                activeSchoolId={effectiveSchoolId}
                activeDivision={staffDivision}
                onSelectDivision={setStaffDivision}
                allowedDivisions={allowedDivisions}
                isAdmin={isAdmin}
                isManager={isManager}
                onLaunchLivePitch={launchLivePitch}
                onOpenBoxScore={(m) => openBoxScore(m, "schedule")}
              />
            )}

            {staffTab === "roster" && (isCoach || isAdmin) && (
              <TeamRosterManager
                userProfile={userProfile}
                schools={schools}
                players={players}
                league={league}
                activeSchoolId={effectiveSchoolId}
                onSelectSchoolId={setSelectedSchoolId}
                activeDivision={staffDivision}
                onSelectDivision={setStaffDivision}
                allowedDivisions={allowedDivisions}
                isAdmin={isAdmin}
              />
            )}

            {staffTab === "teamStats" && (
              <TeamStatsPage
                schoolId={effectiveSchoolId}
                division={staffDivision}
                schools={schools}
                players={players}
                matches={matches}
                league={league}
                publicOnly={false}
                canSwitchDivision={isAdmin || allowedDivisions.length > 1}
                onChangeSchool={isAdmin ? setSelectedSchoolId : null}
                onChangeDivision={setStaffDivision}
                onOpenBoxScore={(m) => openBoxScore(m, "teamStats")}
              />
            )}

            {staffTab === "standings" && (
              <PublicStandingsPage
                league={league}
                schools={schools}
                matches={matches}
                division={staffDivision}
                onChangeDivision={setStaffDivision}
                onSelectTeam={openPublicTeamStats}
                onOpenBoxScore={(m) => openBoxScore(m, "standings")}
              />
            )}

            {staffTab === "records" && (
              <RecordsPage
                schools={schools}
                players={players}
                matches={matches}
                league={league}
                division={staffDivision}
                onChangeDivision={setStaffDivision}
                publicOnly={false}
                defaultSchoolId={isAdmin ? "ALL" : effectiveSchoolId}
                onSelectTeam={openPublicTeamStats}
              />
            )}

            {staffTab === "admin" && isAdmin && (
              <LeagueAdminPanel
                currentUser={userProfile}
                league={league}
                schools={schools}
              />
            )}
          </>
        )}
      </main>

      {/* Public & Signed-In Footer with Student Data & Privacy Policy Link */}
      {!(isSignedIn && activeLiveMatch) && (
        <footer className="no-print border-t border-slate-200 bg-white py-3.5 px-4 text-center text-[11px] text-slate-500">
          <span>
            {league?.leagueName || "District Soccer Stats"} • K–12 Privacy Protected (Public views show First Name &amp; Last Initial only)
          </span>
          {" • "}
          <button
            type="button"
            onClick={openPrivacyPage}
            className="font-bold text-emerald-800 hover:underline"
          >
            Student Data &amp; Privacy Policy
          </button>
        </footer>
      )}

      {/* Desktop Floating Help & Features Button (hidden on live pitch & mobile so it never overlaps controls) */}
      {isSignedIn && !activeLiveMatch && (
        <button
          type="button"
          onClick={() => setShowHelpModal(true)}
          className="no-print hidden lg:inline-flex fixed bottom-4 left-4 z-40 items-center gap-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-extrabold shadow-lg border border-white/15 transition"
        >
          <span>❓</span>
          <span>Help &amp; Features</span>
        </button>
      )}

      {/* Help & Feedback Modal */}
      {showHelpModal && (
        <HelpFeedbackModal
          userProfile={userProfile}
          schoolName={activeSchool?.name || userProfile?.schoolName || ""}
          currentTab={activeLiveMatch ? "livePitch" : activeBoxScoreMatch ? "boxScore" : staffTab}
          isAdmin={isAdmin}
          onOpenPrivacy={() => {
            setShowHelpModal(false);
            openPrivacyPage();
          }}
          onClose={() => setShowHelpModal(false)}
        />
      )}

      {/* Unfinished Match Exit Warning Modal */}
      {pendingLeaveAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
          onClick={() => setPendingLeaveAction(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-amber-600 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-amber-100">Match In Progress</p>
                <h3 className="text-base font-extrabold">⚠️ Leave Unfinished Game?</h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingLeaveAction(null)}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                This match has started and has not been finalized yet. Leaving the live pitch screen will{" "}
                <strong className="text-slate-900">pause the match clock</strong> (your recorded stats and current clock time are saved automatically).
              </p>
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingLeaveAction(null)}
                  className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 text-xs font-extrabold"
                >
                  Stay on Live Pitch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingLeaveAction;
                    setPendingLeaveAction(null);
                    setLiveMatchUnfinished(false);
                    action?.();
                  }}
                  className="rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 px-4 py-2.5 text-xs font-extrabold"
                >
                  Leave Live Pitch
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Unsynced Offline Data Sign-Out Guard Modal */}
      {signOutSyncWarning && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
          onClick={() => setSignOutSyncWarning(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-amber-600 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-amber-100">
                  Unsynced Offline Data Guard
                </p>
                <h3 className="text-base font-extrabold">
                  ⚠️ Unsynced Game Data Detected
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSignOutSyncWarning(null)}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                {signOutSyncWarning.reason === "offline" ? (
                  <>
                    This device is currently <strong>offline</strong>. Because
                    signing out clears the device&apos;s local offline cache for
                    student privacy, signing out now would{" "}
                    <strong className="text-rose-700">
                      permanently discard any unsynced match stats
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    Some match changes are still{" "}
                    <strong>waiting to sync to the cloud</strong>. Signing out
                    clears the local offline cache for student privacy, which
                    would{" "}
                    <strong className="text-rose-700">
                      permanently discard unsynced changes
                    </strong>
                    .
                  </>
                )}
              </p>
              <p className="text-xs text-slate-500">
                Reconnect to Wi-Fi or cellular and stay signed in until the top
                badge says <strong>Online &amp; Synced</strong>, then sign out
                safely.
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSignOutSyncWarning(null)}
                  className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 text-xs font-extrabold"
                >
                  Stay Signed In &amp; Wait for Sync (Recommended)
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={checkingSignOutSync}
                    onClick={() => attemptGuardedSignOut()}
                    className="flex-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-2 text-xs font-bold disabled:opacity-50"
                  >
                    {checkingSignOutSync ? "Checking Sync..." : "🔄 Retry Sync Check"}
                  </button>
                  <button
                    type="button"
                    onClick={() => executeSignOut()}
                    className="flex-1 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 px-3 py-2 text-xs font-bold"
                  >
                    Sign Out &amp; Discard
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
