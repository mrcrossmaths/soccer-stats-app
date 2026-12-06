import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { signInAnonymously } from "firebase/auth";
import { auth, db, isFirebaseConfigured } from "./firebase";
import { createDemoSeedData } from "./demoSeed";
import { formatPlayerName, generateCode } from "./constants";

const DEMO_STORAGE_KEY = "district_soccer_stats_demo_v2";
const OFFLINE_DRAFT_PREFIX = "district_soccer_match_draft_v2_";
const FORCE_DEMO_KEY = "district_soccer_force_demo_v1";

function detectInitialDemoMode() {
  if (!isFirebaseConfigured) return true;
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      sessionStorage.setItem(FORCE_DEMO_KEY, "1");
      return true;
    }
    if (params.get("demo") === "0") {
      sessionStorage.removeItem(FORCE_DEMO_KEY);
      return false;
    }
    return sessionStorage.getItem(FORCE_DEMO_KEY) === "1";
  } catch {
    return false;
  }
}

export const isDemoMode = detectInitialDemoMode();
export const canToggleLiveFirebase = isFirebaseConfigured;

export function enterLocalDemoMode() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(FORCE_DEMO_KEY, "1");
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("demo");
  window.location.href = url.toString();
}

export function exitLocalDemoMode() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(FORCE_DEMO_KEY);
    sessionStorage.removeItem("district_soccer_demo_user_v1");
  } catch {
    // ignore
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("demo");
  window.location.href = url.toString();
}

// ============================================================
// Sync & Connectivity Tracker
// ============================================================
const syncListeners = new Set();
let syncState = {
  isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
  pendingWrites: 0,
  lastSavedAt: null,
  demoMode: isDemoMode,
};

function notifySync() {
  syncListeners.forEach((fn) => fn({ ...syncState }));
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    syncState = { ...syncState, isOnline: true };
    notifySync();
  });
  window.addEventListener("offline", () => {
    syncState = { ...syncState, isOnline: false };
    notifySync();
  });
}

export function subscribeSyncStatus(callback) {
  syncListeners.add(callback);
  callback({ ...syncState });
  return () => syncListeners.delete(callback);
}

export function getSyncStatusSnapshot() {
  return { ...syncState };
}

function markWriteStart() {
  syncState = { ...syncState, pendingWrites: syncState.pendingWrites + 1 };
  notifySync();
}

function markWriteDone() {
  syncState = {
    ...syncState,
    pendingWrites: Math.max(0, syncState.pendingWrites - 1),
    lastSavedAt: new Date().toISOString(),
  };
  notifySync();
}

// ============================================================
// Local Match Draft Safety Cache (Offline Sideline Protection)
// ============================================================
export function saveLocalMatchDraft(matchId, schoolId, payload) {
  if (typeof localStorage === "undefined" || !matchId || !schoolId) return;
  try {
    localStorage.setItem(
      `${OFFLINE_DRAFT_PREFIX}${matchId}_${schoolId}`,
      JSON.stringify({ savedAt: Date.now(), payload })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalMatchDraft(matchId, schoolId) {
  if (typeof localStorage === "undefined" || !matchId || !schoolId) return null;
  try {
    const raw = localStorage.getItem(`${OFFLINE_DRAFT_PREFIX}${matchId}_${schoolId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocalMatchDraft(matchId, schoolId) {
  if (typeof localStorage === "undefined" || !matchId || !schoolId) return;
  try {
    localStorage.removeItem(`${OFFLINE_DRAFT_PREFIX}${matchId}_${schoolId}`);
  } catch {
    // Ignore
  }
}

export function clearAllLocalMatchDrafts() {
  if (typeof localStorage === "undefined") return;
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(OFFLINE_DRAFT_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}

function toLastInitial(rawLastName) {
  const clean = String(rawLastName || "").trim().replace(/\.+$/, "");
  if (!clean) return "";
  return `${clean.charAt(0).toUpperCase()}.`;
}

/**
 * K-12 Privacy Sanitizer for publicly readable matches/{matchId}.teamSheets:
 * - Converts full lastName -> 1-letter initial ("A.") so full student names are NEVER stored publicly.
 * - Clears grade -> "" so grade levels live ONLY in the private players/{playerId} collection.
 * - Strips any studentId field.
 * - Masks event playerLabel & detail text to First Name + Last Initial only.
 * Coaches/Managers/Super Admin hydrate full names & grades from the private players collection.
 */
export function sanitizeTeamSheetForPublicMatch(teamSheet) {
  if (!teamSheet || typeof teamSheet !== "object") return teamSheet;

  const rawStats = teamSheet.playerStats || {};
  const sanitizedStats = {};
  const safeLabelsByPlayerId = {};

  Object.entries(rawStats).forEach(([pid, ps]) => {
    if (!ps || typeof ps !== "object") return;
    const cleanPs = { ...ps };
    delete cleanPs.studentId;
    cleanPs.firstName = String(ps.firstName || "").trim();
    cleanPs.lastName = toLastInitial(ps.lastName);
    cleanPs.grade = "";
    sanitizedStats[pid] = cleanPs;

    const maskedName = formatPlayerName(cleanPs.firstName, cleanPs.lastName, true);
    const numPrefix = cleanPs.jerseyNumber ? `#${cleanPs.jerseyNumber} ` : "";
    safeLabelsByPlayerId[pid] = `${numPrefix}${maskedName}`.trim();
  });

  const rawEvents = Array.isArray(teamSheet.events) ? teamSheet.events : [];
  const sanitizedEvents = rawEvents.map((ev) => {
    if (!ev || typeof ev !== "object") return ev;
    let safeLabel = String(ev.playerLabel || "").trim();
    let safeDetail = String(ev.detail || "").trim();

    if (ev.playerId && safeLabelsByPlayerId[ev.playerId]) {
      safeLabel = safeLabelsByPlayerId[ev.playerId];
    } else if (ev.type === "sub") {
      safeLabel = "Team Substitution";
      safeDetail = "";
    }

    if (ev.assistPlayerId && safeLabelsByPlayerId[ev.assistPlayerId]) {
      safeDetail = `Assist: ${safeLabelsByPlayerId[ev.assistPlayerId]}`;
    } else if (safeDetail && /^Assist:/i.test(safeDetail)) {
      safeDetail = "Assist recorded";
    } else if (ev.type === "sub") {
      safeDetail = "";
    }

    return {
      ...ev,
      playerLabel: safeLabel,
      detail: safeDetail,
    };
  });

  return {
    ...teamSheet,
    playerStats: sanitizedStats,
    events: sanitizedEvents,
  };
}

// ============================================================
// Demo Mode In-Memory + LocalStorage Store
// ============================================================
const demoListeners = new Set();
let demoStore = null;

function loadDemoStore() {
  if (demoStore) return demoStore;
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      demoStore = JSON.parse(raw);
      return demoStore;
    }
  } catch {
    // Fallback to seed
  }
  demoStore = createDemoSeedData();
  persistDemoStore();
  return demoStore;
}

function persistDemoStore() {
  if (!demoStore) return;
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoStore));
  } catch {
    // Ignore quota errors
  }
  syncState = { ...syncState, lastSavedAt: new Date().toISOString() };
  notifySync();
  demoListeners.forEach((fn) => fn(demoStore));
}

function subscribeDemo(selector, callback) {
  const store = loadDemoStore();
  callback(selector(store));
  const listener = (nextStore) => callback(selector(nextStore));
  demoListeners.add(listener);
  return () => demoListeners.delete(listener);
}

export function resetDemoData() {
  demoStore = createDemoSeedData();
  persistDemoStore();
}

export function getDemoAccounts() {
  const store = loadDemoStore();
  return store.users || [];
}

// ============================================================
// League Config
// ============================================================
export function subscribeLeague(callback) {
  if (isDemoMode) {
    return subscribeDemo((s) => s.league, callback);
  }
  return onSnapshot(doc(db, "league", "config"), (snap) => {
    if (snap.exists()) {
      callback({ id: snap.id, ...snap.data() });
    } else {
      callback({
        id: "config",
        leagueName: "District Soccer League",
        districtName: "School District",
        currentSeason: `${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(-2)}`,
        availableSeasons: [`${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(-2)}`],
        defaultHalfLengthMin: 30,
        defaultOtLengthMin: 10,
        defaultPlayersOnField: 11,
        pointsForWin: 3,
        pointsForTie: 1,
        pointsForLoss: 0,
      });
    }
  });
}

export async function saveLeagueConfig(updates) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    store.league = { ...store.league, ...updates, updatedAt: now };
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await setDoc(doc(db, "league", "config"), { ...updates, updatedAt: now }, { merge: true });
  } finally {
    markWriteDone();
  }
}

// ============================================================
// Schools (Teams)
// ============================================================
export function subscribeSchools(callback) {
  if (isDemoMode) {
    return subscribeDemo(
      (s) => [...(s.schools || [])].sort((a, b) => (a.name || "").localeCompare(b.name || "")),
      callback
    );
  }
  return onSnapshot(collection(db, "teams"), (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    callback(list);
  });
}

export async function saveSchool(schoolId, data) {
  const id = schoolId || `school_${Date.now()}`;
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = store.schools.findIndex((s) => s.id === id);
    if (idx >= 0) {
      store.schools[idx] = { ...store.schools[idx], ...data, id, updatedAt: now };
    } else {
      store.schools.push({ ...data, id, active: true, createdAt: now, updatedAt: now });
    }
    persistDemoStore();
    return id;
  }
  markWriteStart();
  try {
    await setDoc(
      doc(db, "teams", id),
      { ...data, active: data.active !== false, updatedAt: now, createdAt: data.createdAt || now },
      { merge: true }
    );
    return id;
  } finally {
    markWriteDone();
  }
}

export async function deleteSchool(schoolId) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.schools = store.schools.filter((s) => s.id !== schoolId);
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await deleteDoc(doc(db, "teams", schoolId));
  } finally {
    markWriteDone();
  }
}

// ============================================================
// Players (Rosters per School + Division + Season)
// ============================================================
export function subscribePlayers(schoolId, callback) {
  if (isDemoMode) {
    return subscribeDemo((s) => {
      const list = (s.players || []).filter((p) => !schoolId || p.schoolId === schoolId);
      return [...list].sort(
        (a, b) => Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999)
      );
    }, callback);
  }
  const q = schoolId
    ? query(collection(db, "players"), where("schoolId", "==", schoolId))
    : collection(db, "players");
  return onSnapshot(q, (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999));
    callback(list);
  });
}

export async function addPlayer(data) {
  const now = new Date().toISOString();
  const payload = {
    schoolId: data.schoolId,
    division: data.division === "girls" ? "girls" : "boys",
    season: String(data.season || ""),
    jerseyNumber: String(data.jerseyNumber ?? "").trim(),
    firstName: String(data.firstName || "").trim(),
    lastName: String(data.lastName || "").trim(),
    grade: String(data.grade || "").trim(),
    primaryPosition: data.primaryPosition || "MID",
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  if (isDemoMode) {
    const store = loadDemoStore();
    const id = `player_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    store.players.push({ id, ...payload });
    persistDemoStore();
    return id;
  }
  markWriteStart();
  try {
    const ref = await addDoc(collection(db, "players"), payload);
    return ref.id;
  } finally {
    markWriteDone();
  }
}

export async function bulkAddPlayers(schoolId, division, season, rows) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    rows.forEach((r, idx) => {
      store.players.push({
        id: `player_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        schoolId,
        division: division === "girls" ? "girls" : "boys",
        season: String(season || ""),
        jerseyNumber: String(r.jerseyNumber ?? "").trim(),
        firstName: String(r.firstName || "").trim(),
        lastName: String(r.lastName || "").trim(),
        grade: String(r.grade || "").trim(),
        primaryPosition: r.primaryPosition || "MID",
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    });
    persistDemoStore();
    return rows.length;
  }
  markWriteStart();
  try {
    const batch = writeBatch(db);
    rows.forEach((r) => {
      const ref = doc(collection(db, "players"));
      batch.set(ref, {
        schoolId,
        division: division === "girls" ? "girls" : "boys",
        season: String(season || ""),
        jerseyNumber: String(r.jerseyNumber ?? "").trim(),
        firstName: String(r.firstName || "").trim(),
        lastName: String(r.lastName || "").trim(),
        grade: String(r.grade || "").trim(),
        primaryPosition: r.primaryPosition || "MID",
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    });
    await batch.commit();
    return rows.length;
  } finally {
    markWriteDone();
  }
}

export async function updatePlayer(playerId, updates) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = store.players.findIndex((p) => p.id === playerId);
    if (idx >= 0) {
      store.players[idx] = { ...store.players[idx], ...updates, updatedAt: now };
      persistDemoStore();
    }
    return;
  }
  markWriteStart();
  try {
    await updateDoc(doc(db, "players", playerId), { ...updates, updatedAt: now });
  } finally {
    markWriteDone();
  }
}

export async function deletePlayer(playerId) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.players = store.players.filter((p) => p.id !== playerId);
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await deleteDoc(doc(db, "players", playerId));
  } finally {
    markWriteDone();
  }
}

// ============================================================
// Custom Formations per School
// ============================================================
export function subscribeCustomFormations(schoolId, callback) {
  if (isDemoMode) {
    return subscribeDemo(
      (s) => (s.customFormations || []).filter((f) => !schoolId || f.schoolId === schoolId),
      callback
    );
  }
  const q = schoolId
    ? query(collection(db, "formations"), where("schoolId", "==", schoolId))
    : collection(db, "formations");
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function saveCustomFormation(data) {
  const now = new Date().toISOString();
  const id = data.id || `form_${Date.now()}`;
  const payload = {
    schoolId: data.schoolId,
    name: String(data.name || "Custom Formation").trim(),
    playerCount: Number(data.playerCount) || 11,
    slots: data.slots || [],
    updatedAt: now,
    createdAt: data.createdAt || now,
  };
  if (isDemoMode) {
    const store = loadDemoStore();
    if (!store.customFormations) store.customFormations = [];
    const idx = store.customFormations.findIndex((f) => f.id === id);
    if (idx >= 0) store.customFormations[idx] = { id, ...payload };
    else store.customFormations.push({ id, ...payload });
    persistDemoStore();
    return id;
  }
  markWriteStart();
  try {
    await setDoc(doc(db, "formations", id), payload, { merge: true });
    return id;
  } finally {
    markWriteDone();
  }
}

export async function deleteCustomFormation(formationId) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.customFormations = (store.customFormations || []).filter((f) => f.id !== formationId);
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await deleteDoc(doc(db, "formations", formationId));
  } finally {
    markWriteDone();
  }
}

// ============================================================
// Matches (Schedule, Scores, Live Pitch Stats)
// ============================================================
export function subscribeMatches(callback) {
  if (isDemoMode) {
    return subscribeDemo(
      (s) => [...(s.matches || [])].sort((a, b) => (b.date || "").localeCompare(a.date || "")),
      callback
    );
  }
  return onSnapshot(collection(db, "matches"), (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    callback(list);
  });
}

export async function createMatch(data) {
  const now = new Date().toISOString();
  const payload = {
    season: String(data.season || ""),
    division: data.division === "girls" ? "girls" : "boys",
    date: String(data.date || ""),
    time: String(data.time || ""),
    fieldLocation: String(data.fieldLocation || "").trim(),
    homeSchoolId: data.homeSchoolId || "",
    homeTeamName: String(data.homeTeamName || "").trim(),
    awaySchoolId: data.awaySchoolId || "",
    awayTeamName: String(data.awayTeamName || "").trim(),
    isLeagueGame: data.isLeagueGame !== false,
    isPostSeason: Boolean(data.isPostSeason),
    halfLengthMin: Math.max(5, Math.min(60, Number(data.halfLengthMin) || 30)),
    otLengthMin: Math.max(5, Math.min(30, Number(data.otLengthMin) || 10)),
    playersOnField: Math.max(5, Math.min(11, Number(data.playersOnField) || 11)),
    status: data.status || "scheduled",
    scores: data.scores || {
      home: { h1: 0, h2: 0, ot: 0, final: 0 },
      away: { h1: 0, h2: 0, ot: 0, final: 0 },
    },
    wentToOvertime: Boolean(data.wentToOvertime),
    wentToPenalties: Boolean(data.wentToPenalties),
    penaltyShootout: data.penaltyShootout || { home: 0, away: 0, winner: "" },
    teamSheets: data.teamSheets || {},
    createdBy: data.createdBy || "",
    createdAt: now,
    updatedAt: now,
  };
  if (isDemoMode) {
    const store = loadDemoStore();
    const id = `match_${Date.now()}`;
    store.matches.push({ id, ...payload });
    persistDemoStore();
    return id;
  }
  markWriteStart();
  try {
    const ref = await addDoc(collection(db, "matches"), payload);
    return ref.id;
  } finally {
    markWriteDone();
  }
}

export async function updateMatch(matchId, updates) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = store.matches.findIndex((m) => m.id === matchId);
    if (idx >= 0) {
      store.matches[idx] = { ...store.matches[idx], ...updates, updatedAt: now };
      persistDemoStore();
    }
    return;
  }
  markWriteStart();
  try {
    await updateDoc(doc(db, "matches", matchId), { ...updates, updatedAt: now });
  } finally {
    markWriteDone();
  }
}

/**
 * Save a single team's live stat sheet (and optional scoreboard/status update) safely.
 * Always saves to localStorage immediately for 100% offline safety, then writes to Firestore.
 */
export async function saveMatchTeamSheet(matchId, schoolId, teamSheet, matchPatch = {}) {
  const now = new Date().toISOString();
  const safeSheet = sanitizeTeamSheetForPublicMatch(teamSheet);
  saveLocalMatchDraft(matchId, schoolId, { teamSheet: safeSheet, matchPatch });

  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = store.matches.findIndex((m) => m.id === matchId);
    if (idx >= 0) {
      const existing = store.matches[idx];
      store.matches[idx] = {
        ...existing,
        ...matchPatch,
        teamSheets: {
          ...existing.teamSheets,
          [schoolId]: { ...safeSheet, updatedAt: now },
        },
        updatedAt: now,
      };
      persistDemoStore();
    }
    return;
  }

  markWriteStart();
  try {
    // Dot-notation update preserves the opposing school's teamSheet if both schools track the same match!
    const updatePayload = {
      ...matchPatch,
      [`teamSheets.${schoolId}`]: { ...safeSheet, updatedAt: now },
      updatedAt: now,
    };
    await updateDoc(doc(db, "matches", matchId), updatePayload);
  } finally {
    markWriteDone();
  }
}

/**
 * Super Admin one-click privacy utility:
 * Sanitizes all existing matches/{matchId}.teamSheets documents so no legacy full last names
 * or student grade levels remain in publicly readable match documents.
 */
export async function adminScrubPublicMatchPii() {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    let matchesUpdated = 0;
    let playersScrubbed = 0;
    store.matches = (store.matches || []).map((m) => {
      if (!m.teamSheets || !Object.keys(m.teamSheets).length) return m;
      const nextSheets = {};
      let changed = false;
      Object.entries(m.teamSheets).forEach(([sid, sheet]) => {
        const before = JSON.stringify(sheet);
        const sanitized = sanitizeTeamSheetForPublicMatch(sheet);
        if (JSON.stringify(sanitized) !== before) {
          changed = true;
          playersScrubbed += Object.keys(sanitized.playerStats || {}).length;
        }
        nextSheets[sid] = sanitized;
      });
      if (changed) matchesUpdated += 1;
      return changed ? { ...m, teamSheets: nextSheets, updatedAt: now } : m;
    });
    persistDemoStore();
    return { matchesUpdated, playersScrubbed };
  }

  markWriteStart();
  try {
    const snap = await getDocs(collection(db, "matches"));
    let matchesUpdated = 0;
    let playersScrubbed = 0;
    const batch = writeBatch(db);
    let ops = 0;

    snap.docs.forEach((docSnap) => {
      const m = docSnap.data();
      if (!m.teamSheets || !Object.keys(m.teamSheets).length) return;
      const nextSheets = {};
      let changed = false;
      Object.entries(m.teamSheets).forEach(([sid, sheet]) => {
        const before = JSON.stringify(sheet);
        const sanitized = sanitizeTeamSheetForPublicMatch(sheet);
        if (JSON.stringify(sanitized) !== before) {
          changed = true;
          playersScrubbed += Object.keys(sanitized.playerStats || {}).length;
        }
        nextSheets[sid] = sanitized;
      });
      if (changed) {
        batch.update(doc(db, "matches", docSnap.id), {
          teamSheets: nextSheets,
          updatedAt: now,
        });
        matchesUpdated += 1;
        ops += 1;
      }
    });

    if (ops > 0) {
      await batch.commit();
    }
    return { matchesUpdated, playersScrubbed };
  } finally {
    markWriteDone();
  }
}

export async function deleteMatch(matchId) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.matches = store.matches.filter((m) => m.id !== matchId);
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await deleteDoc(doc(db, "matches", matchId));
  } finally {
    markWriteDone();
  }
}

// ============================================================
// Users, Invites & Sideline Manager Access Codes
// ============================================================
export function subscribeUsers(callback) {
  if (isDemoMode) {
    return subscribeDemo((s) => [...(s.users || [])], callback);
  }
  return onSnapshot(collection(db, "users"), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function updateUserProfile(uid, updates) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = store.users.findIndex((u) => u.id === uid);
    if (idx >= 0) {
      store.users[idx] = { ...store.users[idx], ...updates, updatedAt: now };
      persistDemoStore();
    }
    return;
  }
  markWriteStart();
  try {
    await updateDoc(doc(db, "users", uid), { ...updates, updatedAt: now });
  } finally {
    markWriteDone();
  }
}

export function subscribeInvites(schoolId, callback) {
  if (isDemoMode) {
    return subscribeDemo((s) => {
      const list = (s.invites || []).filter((i) => !schoolId || i.schoolId === schoolId);
      return [...list].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    }, callback);
  }
  const q = schoolId
    ? query(collection(db, "invites"), where("schoolId", "==", schoolId))
    : collection(db, "invites");
  return onSnapshot(q, (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    callback(list);
  });
}

export async function createInvite({ email = "", role = "coach", schoolId = "", schoolName = "", divisions = ["boys"], createdBy = "" }) {
  const code = generateCode(8);
  const now = new Date().toISOString();
  const payload = {
    code,
    email: email.trim().toLowerCase(),
    role,
    schoolId: role === "admin" ? "" : schoolId,
    schoolName: role === "admin" ? "" : schoolName,
    divisions: role === "admin" ? ["boys", "girls"] : divisions.length ? divisions : ["boys"],
    used: false,
    createdBy,
    createdAt: now,
  };
  if (isDemoMode) {
    const store = loadDemoStore();
    store.invites.push({ id: code, ...payload });
    persistDemoStore();
    return payload;
  }
  markWriteStart();
  try {
    await setDoc(doc(db, "invites", code), payload);
    return payload;
  } finally {
    markWriteDone();
  }
}

export async function verifyInvite(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return { ok: false, error: "Please enter an invite code." };
  if (isDemoMode) {
    const store = loadDemoStore();
    const inv = (store.invites || []).find((i) => i.code === code);
    if (!inv) return { ok: false, error: "Invalid invite code." };
    if (inv.used) return { ok: false, error: "This invite has already been used." };
    return { ok: true, invite: inv };
  }
  const snap = await getDoc(doc(db, "invites", code));
  if (!snap.exists()) return { ok: false, error: "Invalid invite code." };
  const inv = snap.data();
  if (inv.used) return { ok: false, error: "This invite has already been used." };
  return { ok: true, invite: inv };
}

export async function redeemInvite(code, uid, email, displayName) {
  const cleanCode = String(code || "").trim().toUpperCase();
  const now = new Date().toISOString();
  const res = await verifyInvite(cleanCode);
  if (!res.ok) throw new Error(res.error);
  const inv = res.invite;

  const userDoc = {
    name: displayName || email.split("@")[0],
    email: email.trim().toLowerCase(),
    role: inv.role,
    schoolId: inv.schoolId || "",
    schoolName: inv.schoolName || "",
    divisions: inv.divisions || ["boys"],
    inviteCode: cleanCode,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  if (isDemoMode) {
    const store = loadDemoStore();
    store.users.push({ id: uid, ...userDoc });
    const invIdx = store.invites.findIndex((i) => i.code === cleanCode);
    if (invIdx >= 0) {
      store.invites[invIdx] = {
        ...store.invites[invIdx],
        used: true,
        usedByUid: uid,
        usedByEmail: userDoc.email,
        usedAt: now,
      };
    }
    persistDemoStore();
    return { id: uid, ...userDoc };
  }

  await setDoc(doc(db, "users", uid), userDoc);
  await updateDoc(doc(db, "invites", cleanCode), {
    used: true,
    usedByUid: uid,
    usedByEmail: userDoc.email,
    usedAt: now,
  });
  return { id: uid, ...userDoc };
}

export async function recordInviteEmailLog(code, emailLog) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode || !emailLog) return;
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = (store.invites || []).findIndex((i) => i.code === cleanCode);
    if (idx >= 0) {
      store.invites[idx] = { ...store.invites[idx], emailLog };
      persistDemoStore();
    }
    return;
  }
  markWriteStart();
  try {
    await updateDoc(doc(db, "invites", cleanCode), { emailLog });
  } finally {
    markWriteDone();
  }
}

export async function deleteInvite(code) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.invites = (store.invites || []).filter((i) => i.code !== code);
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await deleteDoc(doc(db, "invites", code));
  } finally {
    markWriteDone();
  }
}

// ============================================================
// Sideline Manager Access Codes (No Google Account Needed)
// ============================================================
export function subscribeManagerCodes(schoolId, callback) {
  if (isDemoMode) {
    return subscribeDemo((s) => {
      const list = (s.managerCodes || []).filter((c) => !schoolId || c.schoolId === schoolId);
      return [...list].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    }, callback);
  }
  const q = schoolId
    ? query(collection(db, "managerCodes"), where("schoolId", "==", schoolId))
    : collection(db, "managerCodes");
  return onSnapshot(q, (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    callback(list);
  });
}

export async function createManagerCode({ schoolId, schoolName, divisions = ["boys"], label = "Sideline Manager", createdBy = "" }) {
  const code = generateCode(6);
  const now = new Date().toISOString();
  const payload = {
    code,
    schoolId,
    schoolName,
    divisions: divisions.length ? divisions : ["boys"],
    label: label.trim() || "Sideline Manager",
    active: true,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
  if (isDemoMode) {
    const store = loadDemoStore();
    if (!store.managerCodes) store.managerCodes = [];
    store.managerCodes.push({ id: code, ...payload });
    persistDemoStore();
    return payload;
  }
  markWriteStart();
  try {
    await setDoc(doc(db, "managerCodes", code), payload);
    return payload;
  } finally {
    markWriteDone();
  }
}

export async function toggleManagerCode(code, active) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = (store.managerCodes || []).findIndex((c) => c.code === code);
    if (idx >= 0) {
      store.managerCodes[idx] = { ...store.managerCodes[idx], active, updatedAt: now };
      persistDemoStore();
    }
    return;
  }
  markWriteStart();
  try {
    await updateDoc(doc(db, "managerCodes", code), { active, updatedAt: now });
  } finally {
    markWriteDone();
  }
}

export async function deleteManagerCode(code) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.managerCodes = (store.managerCodes || []).filter((c) => c.code !== code);
    persistDemoStore();
    return;
  }
  markWriteStart();
  try {
    await deleteDoc(doc(db, "managerCodes", code));
  } finally {
    markWriteDone();
  }
}

export async function signInWithManagerAccessCode(rawCode, managerName = "Team Manager") {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) throw new Error("Enter the Manager Access Code provided by your coach.");

  if (isDemoMode) {
    const store = loadDemoStore();
    const mc = (store.managerCodes || []).find((c) => c.code === code);
    if (!mc) throw new Error("Invalid Manager Access Code.");
    if (mc.active === false) throw new Error("This Manager Access Code has been deactivated by the coach.");
    return {
      id: `mgr_code_${code}_${Date.now()}`,
      name: managerName.trim() || mc.label || "Sideline Manager",
      email: "",
      role: "manager",
      schoolId: mc.schoolId,
      schoolName: mc.schoolName,
      divisions: mc.divisions || ["boys"],
      accessCode: code,
      isAccessCodeSession: true,
      active: true,
    };
  }

  const snap = await getDoc(doc(db, "managerCodes", code));
  if (!snap.exists()) throw new Error("Invalid Manager Access Code.");
  const mc = snap.data();
  if (mc.active === false) {
    throw new Error("This Manager Access Code has been deactivated by the coach.");
  }

  const cred = await signInAnonymously(auth);
  const now = new Date().toISOString();
  const profile = {
    name: managerName.trim() || mc.label || "Sideline Manager",
    email: "",
    role: "manager",
    schoolId: mc.schoolId,
    schoolName: mc.schoolName,
    divisions: mc.divisions || ["boys"],
    accessCode: code,
    isAccessCodeSession: true,
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, "users", cred.user.uid), profile);
  return { id: cred.user.uid, ...profile };
}

// ============================================================
// Feedback & Feature Requests
// ============================================================
export function subscribeFeedback(callback) {
  if (isDemoMode) {
    return subscribeDemo(
      (s) => [...(s.feedback || [])].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
      callback
    );
  }
  return onSnapshot(collection(db, "feedback"), (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    callback(list);
  });
}

export async function submitFeedback(data) {
  const now = new Date().toISOString();
  const payload = {
    category: data.category || "suggestion",
    subject: String(data.subject || "").trim(),
    message: String(data.message || "").trim(),
    userId: data.userId || null,
    userName: data.userName || "",
    userRole: data.userRole || "public",
    schoolId: data.schoolId || "",
    schoolName: String(data.schoolName || "").trim(),
    currentTab: String(data.currentTab || "").trim(),
    status: "open",
    createdAt: now,
  };
  if (isDemoMode) {
    const store = loadDemoStore();
    if (!store.feedback) store.feedback = [];
    store.feedback.push({ id: `fb_${Date.now()}`, ...payload });
    persistDemoStore();
    return;
  }
  await addDoc(collection(db, "feedback"), payload);
}

export async function updateFeedbackStatus(feedbackId, status) {
  const now = new Date().toISOString();
  if (isDemoMode) {
    const store = loadDemoStore();
    const idx = (store.feedback || []).findIndex((f) => f.id === feedbackId);
    if (idx >= 0) {
      store.feedback[idx] = {
        ...store.feedback[idx],
        status,
        resolvedAt: status === "resolved" ? now : null,
      };
      persistDemoStore();
    }
    return;
  }
  await updateDoc(doc(db, "feedback", feedbackId), {
    status,
    resolvedAt: status === "resolved" ? now : null,
  });
}

export async function deleteFeedbackItem(feedbackId) {
  if (isDemoMode) {
    const store = loadDemoStore();
    store.feedback = (store.feedback || []).filter((f) => f.id !== feedbackId);
    persistDemoStore();
    return;
  }
  await deleteDoc(doc(db, "feedback", feedbackId));
}
