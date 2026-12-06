import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatDivisionLabel,
  formatPitchShortName,
  formatPlayerName,
} from "../lib/constants";
import {
  buildBalancedFormation,
  getFormationsForCount,
} from "../lib/formations";
import {
  loadLocalMatchDraft,
  saveCustomFormation,
  saveMatchTeamSheet,
} from "../lib/dataStore";
import {
  computeFinalFromHalves,
  createEmptyPlayerMatchStat,
  createEmptyTeamSetPieces,
  formatClockMMSS,
  getSchoolSideInMatch,
  secondsToMinutes,
} from "../lib/statsUtils";
import OfflineSyncBadge from "./OfflineSyncBadge";

const PLAYER_STAT_TYPES = [
  { id: "goal", label: "⚽ Goal (+G, SOG, SH)" },
  { id: "sog", label: "🎯 Shot on Goal (+SOG, SH)" },
  { id: "shot", label: "👟 Shot Off/Blk (+SH)" },
  { id: "assist", label: "🅰️ Assist (+A)" },
  { id: "steal", label: "🛡️ Steal / Tackle (+STL)" },
  { id: "yc", label: "🟨 Yellow Card (+YC)" },
  { id: "rc", label: "🟥 Red Card (+RC)" },
  { id: "save", label: "🧤 GK Save (+SV)" },
  { id: "ga", label: "🥅 Goal Allowed (+GA)" },
];

const STAT_SHORT_LABEL = {
  goal: "Goal",
  sog: "Shot on Goal",
  shot: "Shot (Off/Blk)",
  assist: "Assist",
  steal: "Steal / Tackle",
  yc: "Yellow Card",
  rc: "Red Card",
  save: "GK Save",
  ga: "Goal Allowed",
  opp_goal: "Opponent Goal",
  sub: "Substitution",
  setpiece: "Set Piece",
};

const SET_PIECE_LABELS = {
  corners: "Corner Kick (CK)",
  fouls: "Foul Committed (FLS)",
  offsides: "Offside (OFF)",
  pkAttempts: "PK Attempt",
  pkMade: "PK Made",
};

function getScorePeriodBucket(period) {
  if (period === "h1" || period === "pre" || period === "ht") return "h1";
  if (period === "h2") return "h2";
  if (period === "ot1" || period === "ot2") return "ot";
  return "h2";
}

function getDisplayMinute(
  period,
  periodElapsedSec,
  halfLengthMin,
  otLengthMin,
) {
  const halfSec = (Number(halfLengthMin) || 30) * 60;
  const otSec = (Number(otLengthMin) || 10) * 60;
  let totalSec = periodElapsedSec;
  if (period === "h2") totalSec = halfSec + periodElapsedSec;
  else if (period === "ot1") totalSec = halfSec * 2 + periodElapsedSec;
  else if (period === "ot2") totalSec = halfSec * 2 + otSec + periodElapsedSec;
  return Math.max(1, Math.ceil(totalSec / 60));
}

function applyStatDeltaToPlayerRecord(curr, statType, delta, bucket = "h1") {
  const next = {
    ...curr,
    played: delta > 0 ? true : curr.played,
    goalsByPeriod: { ...(curr.goalsByPeriod || { h1: 0, h2: 0, ot: 0 }) },
  };

  if (statType === "goal") {
    next.goals = Math.max(0, (next.goals || 0) + delta);
    next.shotsOnGoal = Math.max(next.goals, (next.shotsOnGoal || 0) + delta);
    next.shots = Math.max(next.shotsOnGoal, (next.shots || 0) + delta);
    next.goalsByPeriod[bucket] = Math.max(
      0,
      (next.goalsByPeriod[bucket] || 0) + delta,
    );
  } else if (statType === "sog") {
    next.shotsOnGoal = Math.max(
      next.goals || 0,
      (next.shotsOnGoal || 0) + delta,
    );
    next.shots = Math.max(next.shotsOnGoal, (next.shots || 0) + delta);
  } else if (statType === "shot") {
    next.shots = Math.max(next.shotsOnGoal || 0, (next.shots || 0) + delta);
  } else if (statType === "assist") {
    next.assists = Math.max(0, (next.assists || 0) + delta);
  } else if (statType === "steal") {
    next.steals = Math.max(0, (next.steals || 0) + delta);
  } else if (statType === "yc") {
    next.yellowCards = Math.max(0, (next.yellowCards || 0) + delta);
  } else if (statType === "rc") {
    next.redCards = Math.max(0, (next.redCards || 0) + delta);
  } else if (statType === "save") {
    next.saves = Math.max(0, (next.saves || 0) + delta);
  } else if (statType === "ga") {
    next.goalsAllowed = Math.max(0, (next.goalsAllowed || 0) + delta);
  }

  return next;
}

export default function LivePitchTracker({
  match,
  matches = [],
  school,
  players = [],
  customFormations = [],
  onBackToSchedule,
  onOpenBoxScore,
  onUnfinishedStateChange,
}) {
  const schoolId = school?.id || "";
  const ourSide = getSchoolSideInMatch(match, schoolId) || "home";
  const oppSide = ourSide === "home" ? "away" : "home";
  const ourTeamName =
    ourSide === "home" ? match.homeTeamName : match.awayTeamName;
  const oppTeamName =
    oppSide === "home" ? match.homeTeamName : match.awayTeamName;
  const teamColor = school?.primaryColor || "#1D4ED8";

  const rosterPlayers = useMemo(() => {
    return players
      .filter(
        (p) =>
          p.schoolId === schoolId &&
          p.division === match.division &&
          p.active !== false,
      )
      .sort(
        (a, b) => Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999),
      );
  }, [players, schoolId, match.division]);

  const rosterById = useMemo(() => {
    const map = {};
    rosterPlayers.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [rosterPlayers]);

  // Previous games with saved lineups for "Load Previous Lineup"
  const previousLineupMatches = useMemo(() => {
    return matches
      .filter((m) => m.id !== match.id && m.division === match.division)
      .filter((m) => {
        const sh = m.teamSheets?.[schoolId];
        if (!sh) return false;
        const src =
          sh.startingLineup && Object.keys(sh.startingLineup).length > 0
            ? sh.startingLineup
            : sh.lineup;
        return src && Object.keys(src).length > 0;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [matches, match.id, match.division, schoolId]);

  // Hydrate initial state from existing teamSheet OR offline local draft (if newer)
  const initialHydrated = useMemo(() => {
    const remoteSheet = match.teamSheets?.[schoolId] || null;
    const localDraft = loadLocalMatchDraft(match.id, schoolId);
    const remoteUpdated = remoteSheet?.updatedAt
      ? Date.parse(remoteSheet.updatedAt)
      : 0;
    const useLocal = localDraft && localDraft.savedAt > remoteUpdated + 1500;
    const sheet = useLocal ? localDraft.payload?.teamSheet : remoteSheet;
    const scoreSource =
      useLocal && localDraft.payload?.matchPatch?.scores
        ? localDraft.payload.matchPatch.scores
        : match.scores;

    const count = Number(sheet?.playerCount || match.playersOnField || 11);
    const defaultForm = buildBalancedFormation(count);
    const slots = sheet?.formationSlots?.length
      ? sheet.formationSlots
      : defaultForm.slots;

    const statsMap = { ...sheet?.playerStats };
    rosterPlayers.forEach((p) => {
      if (!statsMap[p.id]) {
        statsMap[p.id] = createEmptyPlayerMatchStat(p);
      } else {
        statsMap[p.id] = {
          ...createEmptyPlayerMatchStat(p),
          ...statsMap[p.id],
          jerseyNumber: String(
            p.jerseyNumber ?? statsMap[p.playerId]?.jerseyNumber ?? "",
          ),
          firstName: p.firstName,
          lastName: p.lastName,
          grade: String(p.grade || ""),
        };
      }
    });

    return {
      playerCount: count,
      formationId: sheet?.formationId || defaultForm.id,
      formationName: sheet?.formationName || defaultForm.name,
      formationSlots: slots.map((s) => ({ ...s })),
      lineup: { ...sheet?.lineup },
      startingLineup: { ...sheet?.startingLineup },
      absentPlayerIds: Array.isArray(sheet?.absentPlayerIds)
        ? [...sheet.absentPlayerIds]
        : [],
      playerStats: statsMap,
      setPieces: sheet?.setPieces || createEmptyTeamSetPieces(),
      events: Array.isArray(sheet?.events) ? [...sheet.events] : [],
      period:
        sheet?.clockState?.period ||
        (match.status === "final" ? "final" : "pre"),
      periodElapsedSec: Number(sheet?.clockState?.periodElapsedSec) || 0,
      scores: {
        home: {
          h1: Number(scoreSource?.home?.h1) || 0,
          h2: Number(scoreSource?.home?.h2) || 0,
          ot: Number(scoreSource?.home?.ot) || 0,
          final:
            scoreSource?.home?.final ??
            computeFinalFromHalves(scoreSource?.home),
        },
        away: {
          h1: Number(scoreSource?.away?.h1) || 0,
          h2: Number(scoreSource?.away?.h2) || 0,
          ot: Number(scoreSource?.away?.ot) || 0,
          final:
            scoreSource?.away?.final ??
            computeFinalFromHalves(scoreSource?.away),
        },
      },
      wentToOvertime: Boolean(match.wentToOvertime),
      wentToPenalties: Boolean(match.wentToPenalties),
      penaltyShootout: match.penaltyShootout || {
        home: 0,
        away: 0,
        winner: "",
      },
    };
  }, [match.id, schoolId]);

  const [playerCount, setPlayerCount] = useState(initialHydrated.playerCount);
  const [formationId, setFormationId] = useState(initialHydrated.formationId);
  const [formationName, setFormationName] = useState(
    initialHydrated.formationName,
  );
  const [formationSlots, setFormationSlots] = useState(
    initialHydrated.formationSlots,
  );
  const [lineup, setLineup] = useState(initialHydrated.lineup);
  const [startingLineup, setStartingLineup] = useState(
    initialHydrated.startingLineup,
  );
  const [absentPlayerIds, setAbsentPlayerIds] = useState(
    initialHydrated.absentPlayerIds,
  );
  const [playerStats, setPlayerStats] = useState(initialHydrated.playerStats);
  const [setPieces, setSetPieces] = useState(initialHydrated.setPieces);
  const [events, setEvents] = useState(initialHydrated.events);

  // Match Clock & Scoreboard
  const [period, setPeriod] = useState(initialHydrated.period);
  const [periodElapsedSec, setPeriodElapsedSec] = useState(
    initialHydrated.periodElapsedSec,
  );
  const [clockRunning, setClockRunning] = useState(false);
  const [scores, setScores] = useState(initialHydrated.scores);
  const [wentToOvertime, setWentToOvertime] = useState(
    initialHydrated.wentToOvertime,
  );
  const [wentToPenalties, setWentToPenalties] = useState(
    initialHydrated.wentToPenalties,
  );
  const [penaltyShootout, setPenaltyShootout] = useState(
    initialHydrated.penaltyShootout,
  );

  // Interactive UI States & Modals
  const [pendingBenchSubId, setPendingBenchSubId] = useState("");
  const [selectedFieldSlotId, setSelectedFieldSlotId] = useState("");
  const [assignModeSlotId, setAssignModeSlotId] = useState(""); // Explicit Assign/Move Player picker modal!
  const [assistPrompt, setAssistPrompt] = useState(null);

  // Clean Button-Driven Modals: Formation Picker, Fouls & Set Pieces, Previous Lineup Picker
  const [showFormationModal, setShowFormationModal] = useState(false);
  const [formationModalCount, setFormationModalCount] = useState(
    initialHydrated.playerCount,
  );
  const [showSetPiecesModal, setShowSetPiecesModal] = useState(false);
  const [showPrevLineupModal, setShowPrevLineupModal] = useState(false);
  const [halftimeStartersRestored, setHalftimeStartersRestored] = useState(false);

  // Custom Formation Editor (ONLY shown when coach explicitly chooses Custom Formation!)
  const [editFormationMode, setEditFormationMode] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState("");
  const [customFormationSaveName, setCustomFormationSaveName] = useState("");
  const [draggingSlotId, setDraggingSlotId] = useState("");
  const [toast, setToast] = useState("");

  // Last 5 Entries Edit/Remove State
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [editingEventId, setEditingEventId] = useState("");
  const [eventEditDraft, setEventEditDraft] = useState(null);

  // Undo History (last 20 actions)
  const [undoStack, setUndoStack] = useState([]);

  const pitchRef = useRef(null);
  const saveTimerRef = useRef(null);
  const persistRef = useRef(null);

  const isMatchStartedAndUnfinished = period !== "pre" && period !== "final";

  useEffect(() => {
    onUnfinishedStateChange?.(isMatchStartedAndUnfinished);
  }, [isMatchStartedAndUnfinished, onUnfinishedStateChange]);

  useEffect(() => {
    return () => {
      onUnfinishedStateChange?.(false);
    };
  }, [onUnfinishedStateChange]);

  // Warn on browser refresh / tab close while an unfinished match has started
  useEffect(() => {
    if (!isMatchStartedAndUnfinished) return;
    function handleBeforeUnload(e) {
      persistRef.current?.();
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isMatchStartedAndUnfinished]);

  useEffect(() => {
    setPlayerStats((prev) => {
      let changed = false;
      const next = { ...prev };
      rosterPlayers.forEach((p) => {
        if (!next[p.id]) {
          next[p.id] = createEmptyPlayerMatchStat(p);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [rosterPlayers]);

  const flashToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? "" : curr));
    }, 3000);
  }, []);

  const absentSet = useMemo(() => new Set(absentPlayerIds), [absentPlayerIds]);
  const presentRosterPlayers = useMemo(
    () => rosterPlayers.filter((p) => !absentSet.has(p.id)),
    [rosterPlayers, absentSet],
  );
  const absentPlayers = useMemo(
    () => rosterPlayers.filter((p) => absentSet.has(p.id)),
    [rosterPlayers, absentSet],
  );

  // Map playerId -> slotId for players currently on the field
  const playerSlotMap = useMemo(() => {
    const map = {};
    Object.entries(lineup).forEach(([slotId, pid]) => {
      if (pid) map[pid] = slotId;
    });
    return map;
  }, [lineup]);

  const slotById = useMemo(() => {
    const map = {};
    formationSlots.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [formationSlots]);

  const onFieldPlayerIds = useMemo(
    () => new Set(Object.values(lineup).filter(Boolean)),
    [lineup],
  );

  // Bench players = PRESENT players not currently on the field
  const benchPlayers = useMemo(() => {
    return presentRosterPlayers.filter((p) => !onFieldPlayerIds.has(p.id));
  }, [presentRosterPlayers, onFieldPlayerIds]);

  const openSlotsCount = useMemo(
    () => formationSlots.filter((s) => !lineup[s.id]).length,
    [formationSlots, lineup],
  );

  const activeGkPlayerId = useMemo(() => {
    const gkSlot = formationSlots.find((s) => s.role === "GK" || s.id === "gk");
    return gkSlot ? lineup[gkSlot.id] || "" : "";
  }, [formationSlots, lineup]);

  const persistNow = useCallback(
    (override = {}) => {
      if (!schoolId || !match?.id) return;
      const nextScores = override.scores || scores;
      const nextPeriod = override.period ?? period;
      const nextStatus =
        override.status ||
        (nextPeriod === "final"
          ? "final"
          : nextPeriod === "pre"
            ? match.status || "scheduled"
            : "live");

      const teamSheet = {
        playerCount: override.playerCount ?? playerCount,
        formationId: override.formationId ?? formationId,
        formationName: override.formationName ?? formationName,
        formationSlots: override.formationSlots ?? formationSlots,
        lineup: override.lineup ?? lineup,
        startingLineup: override.startingLineup ?? startingLineup,
        absentPlayerIds: override.absentPlayerIds ?? absentPlayerIds,
        playerStats: override.playerStats ?? playerStats,
        setPieces: override.setPieces ?? setPieces,
        events: override.events ?? events,
        clockState: {
          period: nextPeriod,
          periodElapsedSec: override.periodElapsedSec ?? periodElapsedSec,
        },
      };

      const matchPatch = {
        scores: nextScores,
        status: nextStatus,
        wentToOvertime: override.wentToOvertime ?? wentToOvertime,
        wentToPenalties: override.wentToPenalties ?? wentToPenalties,
        penaltyShootout: override.penaltyShootout ?? penaltyShootout,
      };

      saveMatchTeamSheet(match.id, schoolId, teamSheet, matchPatch).catch(
        () => {},
      );
    },
    [
      schoolId,
      match?.id,
      match?.status,
      playerCount,
      formationId,
      formationName,
      formationSlots,
      lineup,
      startingLineup,
      absentPlayerIds,
      playerStats,
      setPieces,
      events,
      period,
      periodElapsedSec,
      scores,
      wentToOvertime,
      wentToPenalties,
      penaltyShootout,
    ],
  );

  useEffect(() => {
    persistRef.current = persistNow;
  }, [persistNow]);

  // Ensure latest clock/stats are flushed if the user confirms leaving the pitch screen
  useEffect(() => {
    return () => {
      persistRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      persistNow();
    }, 650);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    playerCount,
    formationId,
    formationName,
    formationSlots,
    lineup,
    startingLineup,
    absentPlayerIds,
    playerStats,
    setPieces,
    events,
    period,
    scores,
    wentToOvertime,
    wentToPenalties,
    penaltyShootout,
    persistNow,
  ]);

  // Live 1-Second Match Clock + Automatic Field & GK Minutes Tracking
  useEffect(() => {
    if (!clockRunning) return;
    if (
      period === "pre" ||
      period === "ht" ||
      period === "pk" ||
      period === "final"
    )
      return;

    const timer = setInterval(() => {
      setPeriodElapsedSec((prev) => prev + 1);
      setPlayerStats((prevStats) => {
        const next = { ...prevStats };
        const gkSlotIds = new Set(
          formationSlots
            .filter((s) => s.role === "GK" || s.id === "gk")
            .map((s) => s.id),
        );
        Object.entries(lineup).forEach(([slotId, pid]) => {
          if (!pid) return;
          const base =
            next[pid] ||
            createEmptyPlayerMatchStat(rosterById[pid] || { id: pid });
          const isGk = gkSlotIds.has(slotId);
          next[pid] = {
            ...base,
            played: true,
            fieldSeconds: isGk
              ? base.fieldSeconds || 0
              : (base.fieldSeconds || 0) + 1,
            gkSeconds: isGk ? (base.gkSeconds || 0) + 1 : base.gkSeconds || 0,
          };
        });
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [clockRunning, period, lineup, formationSlots, rosterById]);

  useEffect(() => {
    if (!clockRunning) return;
    const flushTimer = setInterval(() => {
      persistNow();
    }, 15000);
    return () => clearInterval(flushTimer);
  }, [clockRunning, persistNow]);

  function pushUndoSnapshot() {
    setUndoStack((prev) => [
      {
        playerStats: JSON.parse(JSON.stringify(playerStats)),
        setPieces: JSON.parse(JSON.stringify(setPieces)),
        scores: JSON.parse(JSON.stringify(scores)),
        lineup: { ...lineup },
        events: [...events],
      },
      ...prev.slice(0, 19),
    ]);
  }

  function handleUndo() {
    if (!undoStack.length) return;
    const [latest, ...rest] = undoStack;
    setPlayerStats(latest.playerStats);
    setSetPieces(latest.setPieces);
    setScores(latest.scores);
    setLineup(latest.lineup);
    setEvents(latest.events);
    setUndoStack(rest);
    flashToast("Undid last action.");
  }

  function markStartersPlayed(activeLineup = lineup) {
    setPlayerStats((prev) => {
      const next = { ...prev };
      Object.values(activeLineup).forEach((pid) => {
        if (!pid) return;
        const base =
          next[pid] ||
          createEmptyPlayerMatchStat(rosterById[pid] || { id: pid });
        next[pid] = { ...base, played: true };
      });
      return next;
    });
  }

  function handleStartPauseClock() {
    if (clockRunning) {
      setClockRunning(false);
      persistNow();
      return;
    }
    if (period === "pre") {
      // Snapshot the 1st-half Starting Lineup so it can be restored at halftime or loaded in future games!
      const starterSnap = { ...lineup };
      setStartingLineup(starterSnap);
      setPeriod("h1");
      setPeriodElapsedSec(0);
      markStartersPlayed(starterSnap);
      setClockRunning(true);
      persistNow({
        period: "h1",
        periodElapsedSec: 0,
        startingLineup: starterSnap,
        status: "live",
      });
      return;
    } else if (period === "ht") {
      setPeriod("h2");
      setPeriodElapsedSec(0);
      markStartersPlayed(lineup);
      setClockRunning(true);
      persistNow({ period: "h2", periodElapsedSec: 0, status: "live" });
      return;
    } else if (period === "final" || period === "pk") {
      return;
    }
    markStartersPlayed();
    setClockRunning(true);
  }

  function handlePeriodTransition(nextPeriod) {
    setClockRunning(false);
    setPeriod(nextPeriod);
    setPeriodElapsedSec(0);
    if (nextPeriod === "ht") {
      setHalftimeStartersRestored(false);
    }
    if (nextPeriod === "final") {
      setEditFormationMode(false);
      setEditingSlotId("");
      setPendingBenchSubId("");
    }
    if (nextPeriod === "ot1" || nextPeriod === "ot2") {
      setWentToOvertime(true);
    }
    if (nextPeriod === "pk") {
      setWentToPenalties(true);
    }
    if (
      nextPeriod === "h1" ||
      nextPeriod === "h2" ||
      nextPeriod === "ot1" ||
      nextPeriod === "ot2"
    ) {
      markStartersPlayed();
    }
    persistNow({
      period: nextPeriod,
      periodElapsedSec: 0,
      wentToOvertime:
        nextPeriod === "ot1" || nextPeriod === "ot2" ? true : wentToOvertime,
      wentToPenalties: nextPeriod === "pk" ? true : wentToPenalties,
      status:
        nextPeriod === "final"
          ? "final"
          : nextPeriod === "pre"
            ? "scheduled"
            : "live",
    });
  }

  // Mark a player Absent or Present
  function handleToggleAbsent(playerId, makeAbsent) {
    const player = rosterById[playerId];
    if (!player) return;

    if (makeAbsent) {
      setAbsentPlayerIds((prev) =>
        prev.includes(playerId) ? prev : [...prev, playerId],
      );
      // Remove from pitch if they were assigned
      setLineup((prev) => {
        const next = { ...prev };
        Object.keys(next).forEach((slotId) => {
          if (next[slotId] === playerId) delete next[slotId];
        });
        return next;
      });
      if (pendingBenchSubId === playerId) setPendingBenchSubId("");
      flashToast(
        `Marked #${player.jerseyNumber} ${player.firstName} as Absent.`,
      );
    } else {
      setAbsentPlayerIds((prev) => prev.filter((id) => id !== playerId));
      flashToast(
        `Marked #${player.jerseyNumber} ${player.firstName} as Present.`,
      );
    }
  }

  // Assign a player to a formation slot (if already on field elsewhere, MOVES them and highlights vacated spot!)
  function handleAssignPlayerToSlot(slotId, playerId) {
    const targetPlayer = rosterById[playerId];
    if (!targetPlayer || absentSet.has(playerId)) return;

    pushUndoSnapshot();
    const prevSlotId = playerSlotMap[playerId] || "";
    const nextLineup = { ...lineup };

    if (prevSlotId && prevSlotId !== slotId) {
      delete nextLineup[prevSlotId];
    }
    nextLineup[slotId] = playerId;
    setLineup(nextLineup);

    if (period !== "pre") {
      setPlayerStats((prev) => {
        const base = prev[playerId] || createEmptyPlayerMatchStat(targetPlayer);
        return { ...prev, [playerId]: { ...base, played: true } };
      });
    }

    setAssignModeSlotId("");
    const destLabel = slotById[slotId]?.label || slotId;
    if (prevSlotId && prevSlotId !== slotId) {
      const fromLabel = slotById[prevSlotId]?.label || prevSlotId;
      flashToast(
        `Moved #${targetPlayer.jerseyNumber} ${targetPlayer.firstName} from ${fromLabel} → ${destLabel} (${fromLabel} is now open!)`,
      );
    } else {
      flashToast(
        `Assigned #${targetPlayer.jerseyNumber} ${targetPlayer.firstName} to ${destLabel}`,
      );
    }
  }

  // Load Starting Lineup from a Previous Game
  function handleLoadPreviousLineup(prevMatch) {
    const prevSheet = prevMatch?.teamSheets?.[schoolId];
    if (!prevSheet) return;

    pushUndoSnapshot();
    const prevCount = Number(
      prevSheet.playerCount || prevMatch.playersOnField || 11,
    );
    const prevSlots = prevSheet.formationSlots?.length
      ? prevSheet.formationSlots.map((s) => ({ ...s }))
      : buildBalancedFormation(prevCount).slots;

    const sourceLineup =
      prevSheet.startingLineup &&
      Object.keys(prevSheet.startingLineup).length > 0
        ? prevSheet.startingLineup
        : prevSheet.lineup || {};

    const validSlotIds = new Set(prevSlots.map((s) => s.id));
    const loadedLineup = {};
    let skippedAbsent = 0;

    Object.entries(sourceLineup).forEach(([slotId, pid]) => {
      if (!validSlotIds.has(slotId) || !pid) return;
      if (!rosterById[pid]) return;
      if (absentSet.has(pid)) {
        skippedAbsent += 1;
        return;
      }
      loadedLineup[slotId] = pid;
    });

    setPlayerCount(prevCount);
    setFormationId(prevSheet.formationId || `loaded_${prevMatch.id}`);
    setFormationName(prevSheet.formationName || `${prevCount}v${prevCount}`);
    setFormationSlots(prevSlots);
    setLineup(loadedLineup);
    setShowPrevLineupModal(false);

    const filledCount = Object.keys(loadedLineup).length;
    flashToast(
      `Loaded ${filledCount} starters from ${prevMatch.date} vs ${
        prevMatch.homeSchoolId === schoolId
          ? prevMatch.awayTeamName
          : prevMatch.homeTeamName
      }${skippedAbsent > 0 ? ` (${skippedAbsent} absent skipped)` : ""}.`,
    );
  }

  // Halftime: Restore 1st Half Starting Lineup for 2nd Half!
  function handleRestoreStartingLineup() {
    if (!startingLineup || Object.keys(startingLineup).length === 0) {
      flashToast("No 1st-half starting lineup was recorded to restore.");
      return;
    }
    pushUndoSnapshot();
    const validSlotIds = new Set(formationSlots.map((s) => s.id));
    const restored = {};
    let skipped = 0;
    Object.entries(startingLineup).forEach(([slotId, pid]) => {
      if (!validSlotIds.has(slotId) || !pid || !rosterById[pid]) return;
      if (absentSet.has(pid)) {
        skipped += 1;
        return;
      }
      restored[slotId] = pid;
    });
    setLineup(restored);
    setHalftimeStartersRestored(true);
    flashToast(
      `Restored 1st-half starting lineup (${Object.keys(restored).length} players)${
        skipped > 0 ? ` · ${skipped} absent skipped` : ""
      }!`,
    );
  }

  function handleApplyFormation(formationObj) {
    const newSlots = formationObj.slots.map((s) => ({ ...s }));
    const assignedIds = Object.values(lineup).filter(Boolean);
    const nextLineup = {};
    const used = new Set();

    newSlots.forEach((slot) => {
      if (lineup[slot.id] && !used.has(lineup[slot.id])) {
        nextLineup[slot.id] = lineup[slot.id];
        used.add(lineup[slot.id]);
      }
    });
    newSlots.forEach((slot) => {
      if (!nextLineup[slot.id]) {
        const nextPid = assignedIds.find((id) => !used.has(id));
        if (nextPid) {
          nextLineup[slot.id] = nextPid;
          used.add(nextPid);
        }
      }
    });

    setPlayerCount(formationObj.playerCount);
    setFormationId(formationObj.id);
    setFormationName(formationObj.name);
    setFormationSlots(newSlots);
    setLineup(nextLineup);
    setShowFormationModal(false);
    flashToast(`Formation set to ${formationObj.name}`);
  }

  function handleEnterCustomFormationMode() {
    if (formationModalCount !== formationSlots.length) {
      const balanced = buildBalancedFormation(formationModalCount);
      handleApplyFormation(balanced);
    }
    setShowFormationModal(false);
    setPendingBenchSubId("");
    setSelectedFieldSlotId("");
    setAssignModeSlotId("");
    setEditingSlotId("");
    setEditFormationMode(true);
  }

  function handlePitchPointerMove(e) {
    if (!editFormationMode || !draggingSlotId || !pitchRef.current) return;
    const rect = pitchRef.current.getBoundingClientRect();
    const x = Math.max(
      7,
      Math.min(93, Math.round(((e.clientX - rect.left) / rect.width) * 100)),
    );
    const y = Math.max(
      8,
      Math.min(92, Math.round(((e.clientY - rect.top) / rect.height) * 100)),
    );
    setFormationSlots((prev) =>
      prev.map((s) => (s.id === draggingSlotId ? { ...s, x, y } : s)),
    );
  }

  async function handleSaveCustomFormation() {
    const name = customFormationSaveName.trim() || `${formationName} Custom`;
    const id = await saveCustomFormation({
      schoolId,
      name,
      playerCount: formationSlots.length,
      slots: formationSlots,
    });
    setFormationId(id);
    setFormationName(name);
    setCustomFormationSaveName("");
    setEditFormationMode(false);
    setEditingSlotId("");
    flashToast(`Saved custom formation "${name}" to your team!`);
  }

  function handleBenchPlayerClick(benchPlayerId) {
    if (editFormationMode) return;
    if (pendingBenchSubId === benchPlayerId) {
      setPendingBenchSubId("");
      return;
    }
    setSelectedFieldSlotId("");
    setAssignModeSlotId("");
    setPendingBenchSubId(benchPlayerId);
  }

  // Click any position on the field:
  // 1. Custom Formation Mode -> edit slot label/role
  // 2. Bench Player Pending Sub -> IMMEDIATELY swap them in!
  // 3. Pre-Game OR Empty Slot -> open Assign/Move Player Picker modal!
  // 4. Live/Paused Assigned Slot -> open Quick Stat Popover (with option to Reassign/Move when paused!)
  function handleFieldSlotClick(slot) {
    if (editFormationMode) {
      setEditingSlotId(slot.id);
      return;
    }

    if (pendingBenchSubId) {
      const incoming = rosterById[pendingBenchSubId];
      const outgoingId = lineup[slot.id];
      const outgoing = outgoingId ? rosterById[outgoingId] : null;
      if (!incoming) {
        setPendingBenchSubId("");
        return;
      }

      pushUndoSnapshot();
      const nextLineup = { ...lineup, [slot.id]: incoming.id };
      setLineup(nextLineup);

      if (period !== "pre") {
        setPlayerStats((prev) => {
          const base =
            prev[incoming.id] || createEmptyPlayerMatchStat(incoming);
          return {
            ...prev,
            [incoming.id]: { ...base, played: true },
          };
        });

        const min = getDisplayMinute(
          period,
          periodElapsedSec,
          match.halfLengthMin,
          match.otLengthMin,
        );
        setEvents((prev) => [
          {
            id: `ev_${Date.now()}`,
            minute: min,
            period,
            type: "sub",
            playerId: incoming.id,
            playerLabel: `IN #${incoming.jerseyNumber} ${formatPlayerName(incoming.firstName, incoming.lastName, false)}`,
            detail: outgoing
              ? `OUT #${outgoing.jerseyNumber} ${formatPlayerName(outgoing.firstName, outgoing.lastName, false)} (${slot.label})`
              : `Entered at ${slot.label}`,
            meta: {
              slotId: slot.id,
              incomingId: incoming.id,
              outgoingId: outgoing?.id || "",
            },
          },
          ...prev,
        ]);
      }

      setPendingBenchSubId("");
      flashToast(
        outgoing
          ? `Subbed IN #${incoming.jerseyNumber} ${incoming.firstName} for #${outgoing.jerseyNumber} ${outgoing.firstName}`
          : `Placed #${incoming.jerseyNumber} ${incoming.firstName} at ${slot.label}`,
      );
      return;
    }

    // Before match starts OR if the clicked position is unassigned -> open Assign/Move Player picker!
    if (period === "pre" || !lineup[slot.id]) {
      setAssignModeSlotId(slot.id);
      return;
    }

    setSelectedFieldSlotId(slot.id);
  }

  // Record a Player Stat (STRICTLY BLOCKED unless clockRunning!)
  function recordPlayerStat(playerId, statType, delta = 1) {
    if (!clockRunning) {
      flashToast("⏸ Start or resume the match clock before recording stats.");
      return;
    }
    const player = rosterById[playerId];
    if (!player) return;

    pushUndoSnapshot();
    const min = getDisplayMinute(
      period,
      periodElapsedSec,
      match.halfLengthMin,
      match.otLengthMin,
    );
    const bucket = getScorePeriodBucket(period);
    const pName = `#${player.jerseyNumber} ${formatPlayerName(player.firstName, player.lastName, false)}`;

    setPlayerStats((prev) => {
      const curr = prev[playerId] || createEmptyPlayerMatchStat(player);
      return {
        ...prev,
        [playerId]: applyStatDeltaToPlayerRecord(curr, statType, delta, bucket),
      };
    });

    if (statType === "goal") {
      setScores((prev) => {
        const sideObj = { ...prev[ourSide] };
        sideObj[bucket] = Math.max(0, (sideObj[bucket] || 0) + delta);
        sideObj.final = computeFinalFromHalves(sideObj);
        return { ...prev, [ourSide]: sideObj };
      });
      if (delta > 0) {
        const evId = `ev_${Date.now()}`;
        setEvents((prev) => [
          {
            id: evId,
            minute: min,
            period,
            type: "goal",
            playerId,
            playerLabel: pName,
            detail: `Goal (${bucket.toUpperCase()})`,
            meta: { statType: "goal", scoreBucket: bucket, assisterId: "" },
          },
          ...prev,
        ]);
        setSelectedFieldSlotId("");
        setAssistPrompt({
          eventId: evId,
          scorerId: playerId,
          scorerName: pName,
          minute: min,
          period,
        });
        flashToast(`⚽ GOAL by ${pName}!`);
        return;
      }
    }

    if (statType === "ga") {
      setScores((prev) => {
        const sideObj = { ...prev[oppSide] };
        sideObj[bucket] = Math.max(0, (sideObj[bucket] || 0) + delta);
        sideObj.final = computeFinalFromHalves(sideObj);
        return { ...prev, [oppSide]: sideObj };
      });
    }

    if (delta > 0) {
      setEvents((prev) => [
        {
          id: `ev_${Date.now()}`,
          minute: min,
          period,
          type: statType,
          playerId,
          playerLabel: pName,
          detail: STAT_SHORT_LABEL[statType] || statType,
          meta: { statType, scoreBucket: bucket },
        },
        ...prev,
      ]);

      const msgMap = {
        sog: `🎯 Shot on Goal — ${pName}`,
        shot: `👟 Shot — ${pName}`,
        assist: `🅰️ Assist — ${pName}`,
        steal: `🛡️ Steal/Tackle — ${pName}`,
        yc: `🟨 Yellow Card — ${pName}`,
        rc: `🟥 Red Card — ${pName}`,
        save: `🧤 Save — ${pName}`,
        ga: `🥅 Goal Allowed — ${pName}`,
      };
      if (msgMap[statType]) {
        flashToast(msgMap[statType]);
        setSelectedFieldSlotId("");
      }
    }
  }

  function handleRecordOpponentGoal() {
    if (!clockRunning) {
      flashToast("⏸ Start or resume the match clock before recording stats.");
      return;
    }
    pushUndoSnapshot();
    const bucket = getScorePeriodBucket(period);
    const min = getDisplayMinute(
      period,
      periodElapsedSec,
      match.halfLengthMin,
      match.otLengthMin,
    );

    setScores((prev) => {
      const sideObj = { ...prev[oppSide] };
      sideObj[bucket] = (sideObj[bucket] || 0) + 1;
      sideObj.final = computeFinalFromHalves(sideObj);
      return { ...prev, [oppSide]: sideObj };
    });

    let gkLabel = "No GK assigned";
    if (activeGkPlayerId && rosterById[activeGkPlayerId]) {
      const gk = rosterById[activeGkPlayerId];
      gkLabel = `#${gk.jerseyNumber} ${gk.firstName} ${gk.lastName}`;
      setPlayerStats((prev) => {
        const curr = prev[activeGkPlayerId] || createEmptyPlayerMatchStat(gk);
        return {
          ...prev,
          [activeGkPlayerId]: {
            ...curr,
            played: true,
            goalsAllowed: (curr.goalsAllowed || 0) + 1,
          },
        };
      });
    }

    setEvents((prev) => [
      {
        id: `ev_${Date.now()}`,
        minute: min,
        period,
        type: "opp_goal",
        playerId: activeGkPlayerId || "",
        playerLabel: `${oppTeamName} Goal`,
        detail: `GK: ${gkLabel}`,
        meta: {
          statType: "opp_goal",
          scoreBucket: bucket,
          gkId: activeGkPlayerId || "",
        },
      },
      ...prev,
    ]);
    flashToast(`${oppTeamName} Goal recorded (GA credited to ${gkLabel})`);
  }

  function adjustSetPiece(sideKey, field, delta) {
    if (!clockRunning) {
      flashToast(
        "⏸ Start or resume the match clock before recording set pieces.",
      );
      return;
    }
    pushUndoSnapshot();
    setSetPieces((prev) => {
      const nextSide = { ...prev[sideKey] };
      nextSide[field] = Math.max(0, (Number(nextSide[field]) || 0) + delta);
      if (field === "pkMade" && delta > 0) {
        nextSide.pkAttempts = Math.max(
          nextSide.pkMade,
          Number(nextSide.pkAttempts) || 0,
        );
      }
      if (field === "pkAttempts" && delta < 0) {
        nextSide.pkMade = Math.min(nextSide.pkMade || 0, nextSide.pkAttempts);
      }
      return { ...prev, [sideKey]: nextSide };
    });

    if (delta > 0) {
      const min = getDisplayMinute(
        period,
        periodElapsedSec,
        match.halfLengthMin,
        match.otLengthMin,
      );
      const teamLabel =
        sideKey === "our"
          ? ourTeamName.split(" ")[0]
          : oppTeamName.split(" ")[0];
      setEvents((prev) => [
        {
          id: `ev_${Date.now()}`,
          minute: min,
          period,
          type: "setpiece",
          playerId: "",
          playerLabel: `${teamLabel} ${SET_PIECE_LABELS[field] || field}`,
          detail: SET_PIECE_LABELS[field] || field,
          meta: { sideKey, field },
        },
        ...prev,
      ]);
    }
  }

  function handleCreditAssistFromGoalPrompt(assisterId) {
    if (!assistPrompt) return;
    if (assisterId && rosterById[assisterId]) {
      const p = rosterById[assisterId];
      const aName = `#${p.jerseyNumber} ${formatPlayerName(p.firstName, p.lastName, false)}`;
      setPlayerStats((prev) => {
        const curr = prev[assisterId] || createEmptyPlayerMatchStat(p);
        return {
          ...prev,
          [assisterId]: {
            ...curr,
            played: true,
            assists: (curr.assists || 0) + 1,
          },
        };
      });
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === assistPrompt.eventId
            ? {
                ...ev,
                detail: `Assisted by ${aName}`,
                meta: { ...ev.meta, assisterId },
              }
            : ev,
        ),
      );
      flashToast(`🅰️ Assist credited to ${aName}`);
    }
    setAssistPrompt(null);
  }

  // ============================================================
  // REMOVE OR EDIT LAST 5 ENTRIES (ACCURATELY RECONCILES STATS & SCORES)
  // ============================================================
  function reverseEventEffects(ev, statsObj, scoresObj, setPiecesObj) {
    const nextStats = { ...statsObj };
    const nextScores = {
      home: { ...scoresObj.home },
      away: { ...scoresObj.away },
    };
    const nextSp = {
      our: { ...setPiecesObj.our },
      opp: { ...setPiecesObj.opp },
    };

    const bucket =
      ev.meta?.scoreBucket || getScorePeriodBucket(ev.period || "h1");
    const statType = ev.meta?.statType || ev.type;

    if (ev.type === "setpiece" && ev.meta?.sideKey && ev.meta?.field) {
      const sKey = ev.meta.sideKey;
      const fld = ev.meta.field;
      nextSp[sKey][fld] = Math.max(0, (Number(nextSp[sKey][fld]) || 0) - 1);
      return { nextStats, nextScores, nextSp };
    }

    if (statType === "opp_goal") {
      nextScores[oppSide][bucket] = Math.max(
        0,
        (nextScores[oppSide][bucket] || 0) - 1,
      );
      nextScores[oppSide].final = computeFinalFromHalves(nextScores[oppSide]);
      const gkId = ev.meta?.gkId || ev.playerId;
      if (gkId && nextStats[gkId]) {
        nextStats[gkId] = applyStatDeltaToPlayerRecord(
          nextStats[gkId],
          "ga",
          -1,
          bucket,
        );
      }
      return { nextStats, nextScores, nextSp };
    }

    if (
      ev.playerId &&
      nextStats[ev.playerId] &&
      PLAYER_STAT_TYPES.some((t) => t.id === statType)
    ) {
      nextStats[ev.playerId] = applyStatDeltaToPlayerRecord(
        nextStats[ev.playerId],
        statType,
        -1,
        bucket,
      );

      if (statType === "goal") {
        nextScores[ourSide][bucket] = Math.max(
          0,
          (nextScores[ourSide][bucket] || 0) - 1,
        );
        nextScores[ourSide].final = computeFinalFromHalves(nextScores[ourSide]);
        if (ev.meta?.assisterId && nextStats[ev.meta.assisterId]) {
          nextStats[ev.meta.assisterId] = applyStatDeltaToPlayerRecord(
            nextStats[ev.meta.assisterId],
            "assist",
            -1,
            bucket,
          );
        }
      } else if (statType === "ga") {
        nextScores[oppSide][bucket] = Math.max(
          0,
          (nextScores[oppSide][bucket] || 0) - 1,
        );
        nextScores[oppSide].final = computeFinalFromHalves(nextScores[oppSide]);
      }
    }

    return { nextStats, nextScores, nextSp };
  }

  function handleRemoveEvent(ev) {
    pushUndoSnapshot();
    const { nextStats, nextScores, nextSp } = reverseEventEffects(
      ev,
      playerStats,
      scores,
      setPieces,
    );
    setPlayerStats(nextStats);
    setScores(nextScores);
    setSetPieces(nextSp);
    setEvents((prev) => prev.filter((item) => item.id !== ev.id));
    if (editingEventId === ev.id) {
      setEditingEventId("");
      setEventEditDraft(null);
    }
    flashToast(
      `Removed entry (${ev.minute}' ${ev.playerLabel}) and updated stats.`,
    );
  }

  function startEditEvent(ev) {
    setEditingEventId(ev.id);
    setEventEditDraft({
      minute: ev.minute ?? 1,
      playerId: ev.playerId || "",
      statType: ev.meta?.statType || ev.type,
      detail: ev.detail || "",
    });
  }

  function handleSaveEventEdit(ev) {
    if (!eventEditDraft) return;
    pushUndoSnapshot();

    const isPlayerStatEvent = PLAYER_STAT_TYPES.some(
      (t) => t.id === (ev.meta?.statType || ev.type),
    );
    const newMinute = Math.max(
      1,
      Number(eventEditDraft.minute) || ev.minute || 1,
    );

    if (isPlayerStatEvent) {
      const bucket =
        ev.meta?.scoreBucket || getScorePeriodBucket(ev.period || "h1");
      const { nextStats, nextScores, nextSp } = reverseEventEffects(
        ev,
        playerStats,
        scores,
        setPieces,
      );

      const newPlayerId = eventEditDraft.playerId || ev.playerId;
      const newStatType = eventEditDraft.statType || ev.type;
      const targetPlayer = rosterById[newPlayerId];

      if (targetPlayer) {
        const base =
          nextStats[newPlayerId] || createEmptyPlayerMatchStat(targetPlayer);
        nextStats[newPlayerId] = applyStatDeltaToPlayerRecord(
          base,
          newStatType,
          1,
          bucket,
        );
      }

      if (newStatType === "goal") {
        nextScores[ourSide][bucket] = (nextScores[ourSide][bucket] || 0) + 1;
        nextScores[ourSide].final = computeFinalFromHalves(nextScores[ourSide]);
      } else if (newStatType === "ga") {
        nextScores[oppSide][bucket] = (nextScores[oppSide][bucket] || 0) + 1;
        nextScores[oppSide].final = computeFinalFromHalves(nextScores[oppSide]);
      }

      const newLabel = targetPlayer
        ? `#${targetPlayer.jerseyNumber} ${formatPlayerName(targetPlayer.firstName, targetPlayer.lastName, false)}`
        : ev.playerLabel;

      setPlayerStats(nextStats);
      setScores(nextScores);
      setSetPieces(nextSp);
      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                minute: newMinute,
                type: newStatType,
                playerId: newPlayerId,
                playerLabel: newLabel,
                detail:
                  eventEditDraft.detail.trim() ||
                  STAT_SHORT_LABEL[newStatType] ||
                  newStatType,
                meta: {
                  ...item.meta,
                  statType: newStatType,
                  scoreBucket: bucket,
                  assisterId: "",
                },
              }
            : item,
        ),
      );
    } else {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                minute: newMinute,
                detail: eventEditDraft.detail,
              }
            : item,
        ),
      );
    }

    setEditingEventId("");
    setEventEditDraft(null);
    flashToast("Entry updated and stats recalculated.");
  }

  const modalFormations = useMemo(
    () => getFormationsForCount(formationModalCount, customFormations),
    [formationModalCount, customFormations],
  );

  const selectedSlot =
    formationSlots.find((s) => s.id === selectedFieldSlotId) || null;
  const selectedPlayer =
    selectedSlot && lineup[selectedSlot.id]
      ? rosterById[lineup[selectedSlot.id]]
      : null;
  const selectedPlayerStat = selectedPlayer
    ? playerStats[selectedPlayer.id] ||
      createEmptyPlayerMatchStat(selectedPlayer)
    : null;
  const selectedIsGkSlot = Boolean(
    selectedSlot && (selectedSlot.role === "GK" || selectedSlot.id === "gk"),
  );

  const assignSlot =
    formationSlots.find((s) => s.id === assignModeSlotId) || null;
  const assignSlotCurrentPlayerId = assignSlot
    ? lineup[assignSlot.id] || ""
    : "";
  const onFieldPresentPlayers = useMemo(
    () =>
      presentRosterPlayers.filter(
        (p) => onFieldPlayerIds.has(p.id) && p.id !== assignSlotCurrentPlayerId,
      ),
    [presentRosterPlayers, onFieldPlayerIds, assignSlotCurrentPlayerId],
  );

  const pendingSubPlayer = pendingBenchSubId
    ? rosterById[pendingBenchSubId]
    : null;
  const editingSlot =
    formationSlots.find((s) => s.id === editingSlotId) || null;

  const targetPeriodMin =
    period === "ot1" || period === "ot2"
      ? Number(match.otLengthMin) || 10
      : Number(match.halfLengthMin) || 30;

  const periodStatusText =
    period === "pre"
      ? "Pre-Game"
      : period === "h1"
        ? "1st Half"
        : period === "ht"
          ? "Halftime"
          : period === "h2"
            ? "2nd Half"
            : period === "ot1"
              ? "Overtime 1"
              : period === "ot2"
                ? "Overtime 2"
                : period === "pk"
                  ? "PK Shootout"
                  : "Final";

  const visibleEvents = showAllEvents ? events : events.slice(0, 5);
  const totalSetPiecesCount =
    (setPieces.our?.corners || 0) +
    (setPieces.our?.fouls || 0) +
    (setPieces.our?.offsides || 0) +
    (setPieces.opp?.corners || 0) +
    (setPieces.opp?.fouls || 0) +
    (setPieces.opp?.offsides || 0);

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-4 py-4 space-y-4">
      {/* CLEAN TWO-ROW HEADER: TOP = MATCH & COMPACT SCORE | BOTTOM = CLOCK & SINGLE CONTROLS */}
      <div className="rounded-2xl bg-slate-900 text-white shadow-md overflow-hidden">
        {/* ROW 1: Navigation + Compact Scoreboard + Actions */}
        <div className="px-4 py-3 bg-slate-950/75 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                persistNow();
                onBackToSchedule?.();
              }}
              className="rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 font-bold text-white"
            >
              ← Schedule
            </button>
            <span className="font-bold text-emerald-300">
              {formatDivisionLabel(match.division)} ·{" "}
              {match.isPostSeason
                ? "🏆 Post-Season"
                : match.isLeagueGame
                  ? "League"
                  : "Non-League"}
            </span>
            <span className="text-slate-400 hidden sm:inline">
              {match.date} · {match.halfLengthMin || 30}m halves
            </span>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs sm:text-sm">
            <span
              className="font-bold truncate max-w-[120px] sm:max-w-[165px]"
              title={match.homeTeamName}
            >
              {match.homeTeamName}
            </span>
            <span className="rounded-lg bg-slate-950/80 px-2.5 py-0.5 font-mono text-base font-black text-emerald-300 shrink-0">
              {scores.home.final} - {scores.away.final}
            </span>
            <span
              className="font-bold truncate max-w-[120px] sm:max-w-[165px]"
              title={match.awayTeamName}
            >
              {match.awayTeamName}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <OfflineSyncBadge compact />
            <button
              type="button"
              disabled={!undoStack.length}
              onClick={handleUndo}
              className="rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 px-2.5 py-1.5 font-bold"
            >
              ↩ Undo
            </button>
            <button
              type="button"
              onClick={() => {
                persistNow();
                onOpenBoxScore?.(match);
              }}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-bold text-white"
            >
              📊 Box Score
            </button>
          </div>
        </div>

        {/* ROW 2: Uncluttered Match Clock & Single-Action Period Controls */}
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {periodStatusText}
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-black tracking-tight text-white">
                  {formatClockMMSS(periodElapsedSec)}
                </span>
                <span className="text-xs text-slate-400 font-semibold">
                  / {targetPeriodMin}:00
                </span>
              </div>
            </div>

            {clockRunning ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                🔒 Clock Stopped — Stat Buttons Locked
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {period !== "final" && period !== "pk" && (
              <button
                type="button"
                onClick={handleStartPauseClock}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition shadow-xs ${
                  clockRunning
                    ? "bg-amber-400 hover:bg-amber-300 text-slate-950"
                    : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                }`}
              >
                {clockRunning
                  ? "⏸ Pause Clock"
                  : period === "pre"
                    ? "▶ Kickoff (1st Half)"
                    : period === "ht"
                      ? "▶ Start 2nd Half"
                      : "▶ Resume Clock"}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Formation moves into the top bar while clock is running */}
            {clockRunning && (
              <button
                type="button"
                onClick={() => {
                  setFormationModalCount(playerCount);
                  setShowFormationModal(true);
                }}
                title={`Change formation (${formationName} · ${playerCount}v${playerCount})`}
                className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-2 text-xs font-bold text-white"
              >
                📐 {formationName.split(" ")[0]}
              </button>
            )}
            {period === "h1" && (
              <button
                type="button"
                onClick={() => handlePeriodTransition("ht")}
                className="rounded-xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-bold"
              >
                End 1st Half → HT
              </button>
            )}
            {(period === "h2" || period === "ot1" || period === "ot2") && (
              <>
                {period === "h2" && (
                  <button
                    type="button"
                    onClick={() => handlePeriodTransition("ot1")}
                    className="rounded-xl bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500/30 px-2.5 py-2 text-xs font-bold text-amber-200"
                  >
                    + Overtime
                  </button>
                )}
                {period === "ot1" && (
                  <button
                    type="button"
                    onClick={() => handlePeriodTransition("ot2")}
                    className="rounded-xl bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500/30 px-2.5 py-2 text-xs font-bold text-amber-200"
                  >
                    OT 2
                  </button>
                )}
                {(match.isPostSeason || wentToOvertime) && (
                  <button
                    type="button"
                    onClick={() => handlePeriodTransition("pk")}
                    className="rounded-xl bg-purple-500/25 border border-purple-400/50 hover:bg-purple-500/35 px-2.5 py-2 text-xs font-bold text-purple-200"
                  >
                    PK Shootout
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePeriodTransition("final")}
                  className="rounded-xl bg-red-600 hover:bg-red-500 px-3 py-2 text-xs font-extrabold text-white"
                >
                  🏁 End Match
                </button>
              </>
            )}
            {period === "pk" && (
              <button
                type="button"
                onClick={() => handlePeriodTransition("final")}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3 py-2 text-xs font-extrabold"
              >
                🏁 Finalize Match
              </button>
            )}
            <button
              type="button"
              disabled={!clockRunning}
              onClick={handleRecordOpponentGoal}
              title={
                clockRunning
                  ? `Record a goal by ${oppTeamName}`
                  : "Start or resume the clock to record goals"
              }
              className="rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-35 disabled:cursor-not-allowed px-3 py-2 text-xs font-extrabold text-white"
            >
              + {oppTeamName.split(" ")[0]} Goal
            </button>
          </div>
        </div>

        {/* Post-OT Penalty Shootout Strip */}
        {(period === "pk" || wentToPenalties) && (
          <div className="px-4 py-3 bg-amber-950/80 border-t border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-extrabold text-amber-300">
                🏆 Post-OT Penalty Shootout
              </span>
              <span className="text-amber-100/80 ml-2">
                (CIF Rule: Official match score remains tied; shootout winner
                recorded separately)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 font-bold">
                <span>{match.homeTeamName.split(" ")[0]} PKs:</span>
                <input
                  type="number"
                  min={0}
                  value={penaltyShootout.home}
                  onChange={(e) => {
                    const h = Number(e.target.value) || 0;
                    const a = Number(penaltyShootout.away) || 0;
                    setWentToPenalties(true);
                    setPenaltyShootout({
                      home: h,
                      away: a,
                      winner: h > a ? "home" : a > h ? "away" : "",
                    });
                  }}
                  className="w-14 rounded-lg bg-slate-900 border border-amber-400/50 text-center py-1 font-bold text-white"
                />
              </label>
              <label className="flex items-center gap-1.5 font-bold">
                <span>{match.awayTeamName.split(" ")[0]} PKs:</span>
                <input
                  type="number"
                  min={0}
                  value={penaltyShootout.away}
                  onChange={(e) => {
                    const a = Number(e.target.value) || 0;
                    const h = Number(penaltyShootout.home) || 0;
                    setWentToPenalties(true);
                    setPenaltyShootout({
                      home: h,
                      away: a,
                      winner: h > a ? "home" : a > h ? "away" : "",
                    });
                  }}
                  className="w-14 rounded-lg bg-slate-900 border border-amber-400/50 text-center py-1 font-bold text-white"
                />
              </label>
              {penaltyShootout.winner && (
                <span className="rounded-full bg-amber-400 text-slate-950 px-2.5 py-0.5 font-extrabold">
                  Advances:{" "}
                  {penaltyShootout.winner === "home"
                    ? match.homeTeamName
                    : match.awayTeamName}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Toast */}
      {toast && (
        <div className="rounded-xl bg-emerald-800 text-white px-4 py-2.5 text-sm font-bold shadow-sm flex items-center justify-between">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast("")}
            className="text-white/70 hover:text-white text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Halftime Helper Banner: Restore 1st Half Starting Lineup (hides once clicked) */}
      {period === "ht" &&
        !halftimeStartersRestored &&
        Object.keys(startingLineup).length > 0 && (
        <div className="rounded-2xl border border-sky-300 bg-sky-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="text-xs sm:text-sm text-sky-950">
            <strong>Halftime Lineup:</strong> Want to start the 2nd half with
            the same lineup that started the game?
          </div>
          <button
            type="button"
            onClick={handleRestoreStartingLineup}
            className="rounded-xl bg-sky-700 hover:bg-sky-800 text-white px-3.5 py-2 text-xs font-extrabold shadow-xs"
          >
            🔁 Use 1st Half Starting Lineup
          </button>
        </div>
      )}

      {/* Pending Bench Substitution Banner */}
      {pendingSubPlayer && (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="text-sm font-extrabold text-amber-950">
            🔄 Subbing IN{" "}
            <span className="rounded-lg bg-amber-200 px-2 py-0.5">
              #{pendingSubPlayer.jerseyNumber} {pendingSubPlayer.firstName}{" "}
              {pendingSubPlayer.lastName}
            </span>{" "}
            — Tap any position on the field to place or swap them in!
          </div>
          <button
            type="button"
            onClick={() => setPendingBenchSubId("")}
            className="rounded-xl bg-amber-900 text-white px-3.5 py-1.5 text-xs font-bold"
          >
            Cancel Sub
          </button>
        </div>
      )}

      {/* ACTION TOOLBAR (ONLY SHOWN WHEN CLOCK IS STOPPED AND MATCH NOT FINAL — MOVES INTO TOP HEADER WHILE LIVE!) */}
      {!clockRunning && period !== "final" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Formation Button (opens picker modal; Custom Formation reveals drag/name/save!) */}
            <button
              type="button"
              onClick={() => {
                setFormationModalCount(playerCount);
                setShowFormationModal(true);
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-800 flex items-center gap-1.5"
            >
              📐 Formation:{" "}
              <span className="text-emerald-800">{formationName}</span>
              <span className="text-slate-400">
                ({playerCount}v{playerCount})
              </span>
            </button>

            {/* 2. Load Starting Lineup from a Previous Game (hidden when clock is running) */}
            <button
              type="button"
              disabled={previousLineupMatches.length === 0}
              onClick={() => setShowPrevLineupModal(true)}
              title={
                previousLineupMatches.length === 0
                  ? "No previous matches with saved lineups yet"
                  : "Load a starting lineup from a previous game"
              }
              className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-2 text-xs font-bold text-emerald-900"
            >
              📋 Load Previous Lineup
            </button>

            {/* Clear Lineup helper during Pre-Game */}
            {period === "pre" && Object.keys(lineup).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  pushUndoSnapshot();
                  setLineup({});
                  flashToast("Cleared all positions on the field.");
                }}
                className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600"
              >
                Clear Field
              </button>
            )}
          </div>

          {openSlotsCount > 0 && !editFormationMode && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-1.5 text-xs font-extrabold text-amber-900">
                ⚠️ {openSlotsCount} Open Spot{openSlotsCount === 1 ? "" : "s"} —
                Tap to Assign
              </span>
            </div>
          )}
        </div>
      )}

      {/* CUSTOM FORMATION EDITOR BAR (ONLY SHOWN WHEN COACH CHOOSES "CUSTOM FORMATION"!) */}
      {editFormationMode && (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="text-xs text-amber-950 space-y-1">
            <p className="font-extrabold text-sm">
              ✏️ Custom Formation Mode ({formationSlots.length}v
              {formationSlots.length})
            </p>
            <p>
              Drag any position circle on the soccer field below, or tap a
              circle to rename its label/role. Name and save when ready.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customFormationSaveName}
              onChange={(e) => setCustomFormationSaveName(e.target.value)}
              placeholder="Formation name (e.g. 4-1-3-2 Press)"
              className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold w-56"
            />
            <button
              type="button"
              onClick={handleSaveCustomFormation}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-extrabold"
            >
              Save Formation
            </button>
            <button
              type="button"
              onClick={() => {
                setEditFormationMode(false);
                setEditingSlotId("");
              }}
              className="rounded-xl border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 px-3 py-2 text-xs font-bold"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* MAIN GRID: LEFT = INTERACTIVE SOCCER FIELD | RIGHT = BENCH (WITH ABSENT) + LAST 5 ENTRIES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* SOCCER PITCH (7 cols on desktop) */}
        <div className="lg:col-span-7">
          <div
            ref={pitchRef}
            onPointerMove={handlePitchPointerMove}
            onPointerUp={() => setDraggingSlotId("")}
            onPointerLeave={() => setDraggingSlotId("")}
            className="soccer-pitch-bg relative w-full rounded-3xl border-4 border-emerald-950 shadow-lg overflow-hidden select-none touch-none"
            style={{ aspectRatio: "4 / 3", minHeight: "360px", maxHeight: "480px" }}
          >
            {/* Compact Half-Field SVG Markings (iPad-friendly height!) */}
            <svg
              viewBox="0 0 100 76"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full pointer-events-none"
            >
              {/* Half-field boundary (top edge is the halfway line) */}
              <rect
                x="4"
                y="4"
                width="92"
                height="68"
                fill="none"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="0.7"
              />
              {/* Halfway center circle arc & kickoff spot */}
              <path
                d="M 36 4 A 14 14 0 0 0 64 4"
                fill="none"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="0.65"
              />
              <circle cx="50" cy="4" r="1" fill="rgba(255,255,255,0.85)" />

              {/* Bottom corner arcs */}
              <path
                d="M 4 69 A 3 3 0 0 1 7 72"
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="0.6"
              />
              <path
                d="M 93 72 A 3 3 0 0 1 96 69"
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="0.6"
              />

              {/* Penalty area (18-yard box) */}
              <rect
                x="22"
                y="54"
                width="56"
                height="18"
                fill="none"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="0.65"
              />
              {/* Goal area (6-yard box) */}
              <rect
                x="36"
                y="64"
                width="28"
                height="8"
                fill="none"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="0.65"
              />
              {/* Goal frame */}
              <rect
                x="42"
                y="72"
                width="16"
                height="2.6"
                fill="rgba(255,255,255,0.22)"
                stroke="rgba(255,255,255,0.88)"
                strokeWidth="0.65"
              />
              {/* Penalty spot & arc */}
              <circle cx="50" cy="59.5" r="0.75" fill="rgba(255,255,255,0.85)" />
              <path
                d="M 41 54 A 10 10 0 0 1 59 54"
                fill="none"
                stroke="rgba(255,255,255,0.68)"
                strokeWidth="0.65"
              />
            </svg>

            {/* Fouls & Set Pieces Button pinned in the top-right corner of the pitch */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setShowSetPiecesModal(true);
              }}
              className="absolute top-3 right-3 z-20 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/25 px-3 py-1.5 text-xs font-extrabold text-white shadow-md backdrop-blur-xs flex items-center gap-1.5 transition active:scale-95"
            >
              🚩 Fouls &amp; Set Pieces
              {totalSetPiecesCount > 0 && (
                <span className="rounded-full bg-emerald-400 text-slate-950 px-1.5 text-[10px] font-black">
                  {totalSetPiecesCount}
                </span>
              )}
            </button>

            {formationSlots.map((slot) => {
              const pid = lineup[slot.id];
              const player = pid ? rosterById[pid] : null;
              const stat = player ? playerStats[player.id] : null;
              const isGkSlot = slot.role === "GK" || slot.id === "gk";
              const mins = stat
                ? secondsToMinutes(
                    (stat.fieldSeconds || 0) + (stat.gkSeconds || 0),
                    stat.played,
                  )
                : 0;
              const isSubTarget =
                Boolean(pendingBenchSubId) && !editFormationMode;
              const isUnassignedHighlight = !player && !editFormationMode;

              return (
                <div
                  key={slot.id}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  onPointerDown={(e) => {
                    if (editFormationMode) {
                      e.stopPropagation();
                      setDraggingSlotId(slot.id);
                    }
                  }}
                  onClick={() => handleFieldSlotClick(slot)}
                  className={`absolute flex flex-col items-center cursor-pointer transition-transform ${
                    editFormationMode
                      ? "cursor-grab active:cursor-grabbing"
                      : "hover:scale-105 active:scale-95"
                  }`}
                >
                  <div
                    className={`relative h-12 w-12 sm:h-14 sm:w-14 rounded-full border-[3px] flex flex-col items-center justify-center shadow-lg transition ${
                      isSubTarget
                        ? "sub-target-ring border-amber-300"
                        : editFormationMode && editingSlotId === slot.id
                          ? "border-amber-300 ring-4 ring-amber-400/50 bg-amber-500/40"
                          : player
                            ? "border-white"
                            : isUnassignedHighlight
                              ? "sub-target-ring border-dashed border-amber-300 bg-amber-400/25"
                              : "border-dashed border-white/75 bg-black/30"
                    }`}
                    style={
                      player
                        ? {
                            backgroundColor: isGkSlot ? "#d97706" : teamColor,
                          }
                        : undefined
                    }
                  >
                    {player ? (
                      <>
                        <span className="text-base sm:text-lg font-black text-white leading-none">
                          {player.jerseyNumber}
                        </span>
                        <span className="text-[9px] font-bold uppercase text-white/90 leading-none mt-0.5">
                          {slot.label}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-black text-amber-100">
                          {slot.label}
                        </span>
                        <span className="text-[9px] font-extrabold uppercase text-amber-200">
                          {editFormationMode ? "Drag" : "+ Pick"}
                        </span>
                      </>
                    )}

                    {stat && (stat.goals || 0) > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 rounded-full bg-white text-slate-900 border border-slate-300 px-1.5 py-0.5 text-[10px] font-black shadow-xs">
                        ⚽{stat.goals > 1 ? stat.goals : ""}
                      </span>
                    )}
                    {stat && (stat.saves || 0) > 0 && isGkSlot && (
                      <span className="absolute -top-1.5 -left-1.5 rounded-full bg-amber-100 text-amber-950 border border-amber-400 px-1.5 py-0.5 text-[10px] font-black shadow-xs">
                        🧤{stat.saves}
                      </span>
                    )}
                    {stat &&
                      ((stat.yellowCards || 0) > 0 ||
                        (stat.redCards || 0) > 0) && (
                        <span className="absolute -bottom-1 -right-1 flex gap-0.5">
                          {(stat.yellowCards || 0) > 0 && (
                            <span className="h-3.5 w-2.5 rounded-[2px] bg-yellow-400 border border-yellow-700 inline-block" />
                          )}
                          {(stat.redCards || 0) > 0 && (
                            <span className="h-3.5 w-2.5 rounded-[2px] bg-red-600 border border-red-900 inline-block" />
                          )}
                        </span>
                      )}
                  </div>

                  <div
                    className={`mt-1 rounded-md px-2 py-0.5 text-[11px] font-bold whitespace-nowrap shadow-sm flex items-center gap-1 ${
                      player
                        ? "bg-slate-950/85 text-white"
                        : "bg-amber-400 text-slate-950 font-extrabold"
                    }`}
                  >
                    <span>
                      {player
                        ? formatPitchShortName(
                            player.firstName,
                            player.lastName,
                            false,
                          )
                        : "OPEN"}
                    </span>
                    {player && mins > 0 && (
                      <span className="text-[10px] font-mono text-emerald-300">
                        {mins}&apos;
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Slot Label Editor (Only in Custom Formation Mode) */}
          {editFormationMode && editingSlot && (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-extrabold text-slate-700">
                  Selected Slot:
                </span>
                <input
                  type="text"
                  maxLength={5}
                  value={editingSlot.label}
                  onChange={(e) =>
                    setFormationSlots((prev) =>
                      prev.map((s) =>
                        s.id === editingSlot.id
                          ? { ...s, label: e.target.value.toUpperCase() }
                          : s,
                      ),
                    )
                  }
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold uppercase"
                />
                <select
                  value={editingSlot.role}
                  onChange={(e) =>
                    setFormationSlots((prev) =>
                      prev.map((s) =>
                        s.id === editingSlot.id
                          ? { ...s, role: e.target.value }
                          : s,
                      ),
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                >
                  <option value="GK">GK (Goalkeeper)</option>
                  <option value="DEF">DEF (Defender)</option>
                  <option value="MID">MID (Midfielder)</option>
                  <option value="FWD">FWD (Forward)</option>
                </select>
              </div>
              <span className="text-xs text-slate-500">
                Position: X={editingSlot.x}% · Y={editingSlot.y}%
              </span>
            </div>
          )}
        </div>

        {/* RIGHT SIDELINE PANEL (5 cols): BENCH + ABSENT ATTENDANCE + LAST 5 ENTRIES */}
        <div className="lg:col-span-5 space-y-4">
          {/* 1. BENCH RAIL + MARK ABSENT */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  🪑 Available Bench ({benchPlayers.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tap a bench player → tap any field position to sub in. Mark
                  missing players Absent.
                </p>
              </div>
              {pendingBenchSubId && (
                <button
                  type="button"
                  onClick={() => setPendingBenchSubId("")}
                  className="text-xs font-bold text-amber-700 hover:underline shrink-0"
                >
                  Cancel
                </button>
              )}
            </div>

            {benchPlayers.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                All present players are currently assigned on the field.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {benchPlayers.map((p) => {
                  const st = playerStats[p.id];
                  const mins = st
                    ? secondsToMinutes(
                        (st.fieldSeconds || 0) + (st.gkSeconds || 0),
                        st.played,
                      )
                    : 0;
                  const isSelected = pendingBenchSubId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => handleBenchPlayerClick(p.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ")
                          handleBenchPlayerClick(p.id);
                      }}
                      className={`cursor-pointer rounded-xl border px-3 py-2 transition flex items-center justify-between gap-2 ${
                        isSelected
                          ? "border-amber-500 bg-amber-50 ring-2 ring-amber-400"
                          : "border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs text-slate-900 truncate">
                          <span className="inline-block w-7 font-mono text-emerald-800">
                            #{p.jerseyNumber}
                          </span>
                          {p.firstName} {p.lastName}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-2">
                          <span>Gr {p.grade}</span>
                          {mins > 0 && (
                            <span className="text-emerald-700 font-bold">
                              {mins} min
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleAbsent(p.id, true);
                          }}
                          title="Mark player absent so they are excluded from lineup & sub choices"
                          className="rounded-md border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-500"
                        >
                          Absent
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Absent Players Section */}
            {absentPlayers.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  🚫 Absent Today ({absentPlayers.length}) — Hidden from Lineup
                  Choices
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {absentPlayers.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs text-slate-500"
                    >
                      <span className="line-through">
                        #{p.jerseyNumber} {p.firstName} {p.lastName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleAbsent(p.id, false)}
                        className="font-bold text-emerald-700 hover:underline text-[11px]"
                      >
                        Present
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. LAST 5 ENTRIES (WITH EDIT & REMOVE!) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                📋 Last 5 Entries ({events.length} total)
              </h3>
              {events.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllEvents((v) => !v)}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  {showAllEvents
                    ? "Show Last 5"
                    : `Show All (${events.length})`}
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {visibleEvents.length === 0 && (
                <p className="text-xs text-slate-400 py-5 text-center">
                  Start the clock and tap players on the field to log stats.
                  Your last 5 entries will appear here with Edit &amp; Remove
                  controls.
                </p>
              )}
              {visibleEvents.map((ev) => {
                const isEditing = editingEventId === ev.id && eventEditDraft;
                const isPlayerStat = PLAYER_STAT_TYPES.some(
                  (t) => t.id === (ev.meta?.statType || ev.type),
                );

                return (
                  <div
                    key={ev.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs space-y-2"
                  >
                    {!isEditing ? (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono font-extrabold text-emerald-800 mr-1.5">
                            {ev.minute}&apos;
                          </span>
                          <span className="font-bold text-slate-900">
                            {ev.playerLabel}
                          </span>
                          {ev.detail && (
                            <span className="text-slate-500 ml-1.5">
                              · {ev.detail}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditEvent(ev)}
                            className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveEvent(ev)}
                            className="rounded-md border border-red-200 bg-red-50 hover:bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-0.5">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500">
                              Min
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={eventEditDraft.minute}
                              onChange={(e) =>
                                setEventEditDraft({
                                  ...eventEditDraft,
                                  minute: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono font-bold"
                            />
                          </div>
                          {isPlayerStat && (
                            <>
                              <div className="col-span-2">
                                <label className="block text-[10px] font-bold uppercase text-slate-500">
                                  Player
                                </label>
                                <select
                                  value={eventEditDraft.playerId}
                                  onChange={(e) =>
                                    setEventEditDraft({
                                      ...eventEditDraft,
                                      playerId: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold"
                                >
                                  {presentRosterPlayers.map((rp) => (
                                    <option key={rp.id} value={rp.id}>
                                      #{rp.jerseyNumber} {rp.firstName}{" "}
                                      {rp.lastName}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-span-3">
                                <label className="block text-[10px] font-bold uppercase text-slate-500">
                                  Stat Type
                                </label>
                                <select
                                  value={eventEditDraft.statType}
                                  onChange={(e) =>
                                    setEventEditDraft({
                                      ...eventEditDraft,
                                      statType: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold"
                                >
                                  {PLAYER_STAT_TYPES.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </>
                          )}
                          <div className="col-span-3">
                            <label className="block text-[10px] font-bold uppercase text-slate-500">
                              Note
                            </label>
                            <input
                              type="text"
                              value={eventEditDraft.detail}
                              onChange={(e) =>
                                setEventEditDraft({
                                  ...eventEditDraft,
                                  detail: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEventId("");
                              setEventEditDraft(null);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEventEdit(ev)}
                            className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 font-bold"
                          >
                            Save Edit
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          MODAL 1: ASSIGN / MOVE PLAYER TO POSITION SLOT
          ============================================================ */}
      {assignSlot && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-3"
          onClick={() => setAssignModeSlotId("")}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-emerald-900 px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-200">
                  {period === "pre"
                    ? "Starting Lineup Setup"
                    : "Assign Position"}
                </p>
                <h3 className="text-base font-extrabold">
                  Select Player for {assignSlot.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignModeSlotId("")}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {assignSlotCurrentPlayerId &&
                rosterById[assignSlotCurrentPlayerId] && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Currently here:</span>{" "}
                      <strong className="text-slate-900">
                        #{rosterById[assignSlotCurrentPlayerId].jerseyNumber}{" "}
                        {rosterById[assignSlotCurrentPlayerId].firstName}{" "}
                        {rosterById[assignSlotCurrentPlayerId].lastName}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        pushUndoSnapshot();
                        const next = { ...lineup };
                        delete next[assignSlot.id];
                        setLineup(next);
                        setAssignModeSlotId("");
                      }}
                      className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-bold text-red-700 hover:bg-red-100"
                    >
                      Clear Spot
                    </button>
                  </div>
                )}

              {/* Available Bench Players */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Available Players ({benchPlayers.length})
                </p>
                {benchPlayers.length === 0 && (
                  <p className="text-xs text-slate-400 py-2">
                    No bench players left — you can move a player already on the
                    field below.
                  </p>
                )}
                {benchPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        handleAssignPlayerToSlot(assignSlot.id, p.id)
                      }
                      className="flex-1 text-left flex items-center justify-between text-sm font-bold text-slate-900"
                    >
                      <span>
                        <span className="inline-block w-8 font-mono text-emerald-800">
                          #{p.jerseyNumber}
                        </span>
                        {p.firstName} {p.lastName}
                      </span>
                      <span className="text-xs text-slate-500">
                        Gr {p.grade}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleAbsent(p.id, true)}
                      className="rounded-md border border-slate-200 bg-white hover:bg-red-50 hover:text-red-700 px-2 py-1 text-[10px] font-bold text-slate-500"
                    >
                      Absent
                    </button>
                  </div>
                ))}
              </div>

              {/* Players Already On Field (Picking one MOVES them & highlights the vacated spot!) */}
              {onFieldPresentPlayers.length > 0 && (
                <div className="space-y-1.5 pt-3 border-t border-slate-200">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                    Already on Field (Tap to Move Here — Vacated Spot Will
                    Highlight)
                  </p>
                  {onFieldPresentPlayers.map((p) => {
                    const currSlotId = playerSlotMap[p.id];
                    const currSlotLabel =
                      slotById[currSlotId]?.label || currSlotId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          handleAssignPlayerToSlot(assignSlot.id, p.id)
                        }
                        className="w-full text-left rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100 px-3 py-2 flex items-center justify-between text-sm font-bold text-slate-900"
                      >
                        <span>
                          <span className="inline-block w-8 font-mono text-amber-800">
                            #{p.jerseyNumber}
                          </span>
                          {p.firstName} {p.lastName}
                        </span>
                        <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-[11px] font-extrabold text-amber-950">
                          Move from {currSlotLabel} →
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL 2: FORMATION PICKER (AND CUSTOM FORMATION TRIGGER)
          ============================================================ */}
      {showFormationModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-3"
          onClick={() => setShowFormationModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-300">
                  Match Setup
                </p>
                <h3 className="text-base font-extrabold">
                  📐 Select Formation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFormationModal(false)}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-extrabold uppercase text-slate-500 mb-2">
                  Players on Field
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[11, 9, 7, 10, 8, 6, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setFormationModalCount(cnt)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold border transition ${
                        formationModalCount === cnt
                          ? "bg-emerald-700 border-emerald-700 text-white"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {cnt}v{cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-extrabold uppercase text-slate-500">
                  Preset &amp; Saved Team Formations ({formationModalCount}v
                  {formationModalCount})
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {modalFormations.map((f) => {
                    const isCurrent =
                      f.id === formationId && f.playerCount === playerCount;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleApplyFormation(f)}
                        className={`rounded-xl border px-3.5 py-3 text-left transition ${
                          isCurrent
                            ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/40"
                            : "border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/50"
                        }`}
                      >
                        <div className="font-extrabold text-sm text-slate-900">
                          {f.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {f.playerCount} players on pitch
                        </div>
                      </button>
                    );
                  })}
                  {modalFormations.length === 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyFormation(
                          buildBalancedFormation(formationModalCount),
                        )
                      }
                      className="col-span-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-left font-bold text-sm text-emerald-900"
                    >
                      Balanced {formationModalCount}v{formationModalCount}{" "}
                      Formation
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleEnterCustomFormationMode}
                  className="w-full rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold py-3 text-sm shadow-xs"
                >
                  ✏️ Custom Formation (Drag Positions, Name &amp; Save)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL 3: FOULS & SET PIECES (BUTTON-TRIGGERED!)
          ============================================================ */}
      {showSetPiecesModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-3"
          onClick={() => setShowSetPiecesModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-300">
                  Match Totals
                </p>
                <h3 className="text-base font-extrabold">
                  🚩 Fouls &amp; Set Pieces
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSetPiecesModal(false)}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-4 space-y-3">
              {!clockRunning && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
                  🔒 Clock is not running — Start or resume the clock to update
                  Fouls &amp; Set Pieces.
                </div>
              )}

              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-bold text-[11px]">
                    <th className="py-2 text-left">Category</th>
                    <th className="py-2 text-center">
                      {ourTeamName.split(" ")[0]}
                    </th>
                    <th className="py-2 text-center">
                      {oppTeamName.split(" ")[0]}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { key: "corners", label: "Corner Kicks (CK)" },
                    { key: "fouls", label: "Fouls Committed (FLS)" },
                    { key: "offsides", label: "Offsides (OFF)" },
                    { key: "pkAttempts", label: "PK Attempts (Reg/OT)" },
                    { key: "pkMade", label: "PK Made (Reg/OT)" },
                  ].map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 font-bold text-slate-800">
                        {row.label}
                      </td>
                      <td className="py-2">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            disabled={!clockRunning}
                            onClick={() => adjustSetPiece("our", row.key, -1)}
                            className="h-8 w-8 rounded-lg border border-slate-300 bg-slate-50 font-bold hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-mono font-black text-slate-900">
                            {setPieces.our?.[row.key] || 0}
                          </span>
                          <button
                            type="button"
                            disabled={!clockRunning}
                            onClick={() => adjustSetPiece("our", row.key, 1)}
                            className="h-8 w-8 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-2">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            disabled={!clockRunning}
                            onClick={() => adjustSetPiece("opp", row.key, -1)}
                            className="h-8 w-8 rounded-lg border border-slate-300 bg-slate-50 font-bold hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-mono font-black text-slate-900">
                            {setPieces.opp?.[row.key] || 0}
                          </span>
                          <button
                            type="button"
                            disabled={!clockRunning}
                            onClick={() => adjustSetPiece("opp", row.key, 1)}
                            className="h-8 w-8 rounded-lg bg-slate-700 text-white font-bold hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            +
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSetPiecesModal(false)}
                  className="rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-bold"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL 4: LOAD PREVIOUS GAME STARTING LINEUP
          ============================================================ */}
      {showPrevLineupModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-3"
          onClick={() => setShowPrevLineupModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-emerald-900 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-emerald-200">
                  Quick Lineup
                </p>
                <h3 className="text-base font-extrabold">
                  📋 Load Previous Starting Lineup
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrevLineupModal(false)}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2">
              {previousLineupMatches.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  No previous games with a saved lineup found for this team.
                </p>
              ) : (
                previousLineupMatches.map((pm) => {
                  const sh = pm.teamSheets?.[schoolId];
                  const opp =
                    pm.homeSchoolId === schoolId
                      ? pm.awayTeamName
                      : pm.homeTeamName;
                  const src =
                    sh?.startingLineup &&
                    Object.keys(sh.startingLineup).length > 0
                      ? sh.startingLineup
                      : sh?.lineup || {};
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => handleLoadPreviousLineup(pm)}
                      className="w-full text-left rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 p-3.5 transition flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-emerald-700">
                          {pm.date}
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">
                          vs {opp}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {sh?.formationName || "Saved Formation"} ·{" "}
                          {Object.keys(src).length} starters
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-emerald-700 shrink-0">
                        Load →
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL 5: QUICK STAT POPOVER (FOR ASSIGNED PLAYERS DURING MATCH)
          ============================================================ */}
      {selectedSlot && selectedPlayer && selectedPlayerStat && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-3"
          onClick={() => setSelectedFieldSlotId("")}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-4 text-white flex items-center justify-between shrink-0"
              style={{
                backgroundColor: selectedIsGkSlot ? "#b45309" : teamColor,
              }}
            >
              <div>
                <div className="text-xs font-bold uppercase opacity-85">
                  {selectedSlot.label} ·{" "}
                  {secondsToMinutes(
                    (selectedPlayerStat.fieldSeconds || 0) +
                      (selectedPlayerStat.gkSeconds || 0),
                    selectedPlayerStat.played,
                  )}{" "}
                  min played
                </div>
                <h3 className="text-lg font-extrabold">
                  #{selectedPlayer.jerseyNumber} {selectedPlayer.firstName}{" "}
                  {selectedPlayer.lastName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFieldSlotId("")}
                className="text-white/80 hover:text-white text-2xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {!clockRunning && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
                  🔒 Clock is not running — Start or resume the clock to record
                  stats.
                </div>
              )}

              <div className="grid grid-cols-5 gap-1.5 text-center text-[11px] bg-slate-50 rounded-xl p-2 border border-slate-200">
                <div>
                  <div className="font-bold text-slate-400">G</div>
                  <div className="font-black text-slate-900">
                    {selectedPlayerStat.goals || 0}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-400">A</div>
                  <div className="font-black text-slate-900">
                    {selectedPlayerStat.assists || 0}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-400">SOG/SH</div>
                  <div className="font-black text-slate-900">
                    {selectedPlayerStat.shotsOnGoal || 0}/
                    {selectedPlayerStat.shots || 0}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-400">STL</div>
                  <div className="font-black text-slate-900">
                    {selectedPlayerStat.steals || 0}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-400">SV/GA</div>
                  <div className="font-black text-slate-900">
                    {selectedPlayerStat.saves || 0}/
                    {selectedPlayerStat.goalsAllowed || 0}
                  </div>
                </div>
              </div>

              {selectedIsGkSlot && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                    Goalkeeper Stats
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!clockRunning}
                      onClick={() =>
                        recordPlayerStat(selectedPlayer.id, "save", 1)
                      }
                      className="rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold py-3.5 text-sm shadow-xs active:scale-[0.98]"
                    >
                      🧤 +1 Save (SV)
                    </button>
                    <button
                      type="button"
                      disabled={!clockRunning}
                      onClick={() =>
                        recordPlayerStat(selectedPlayer.id, "ga", 1)
                      }
                      className="rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold py-3.5 text-sm shadow-xs active:scale-[0.98]"
                    >
                      🥅 +1 Goal Allowed
                    </button>
                  </div>

                  <div className="pt-5 pb-1">
                    <div className="border-t-2 border-slate-200 relative">
                      <span className="bg-white pr-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 absolute -top-2.5 left-0">
                        Field Player Stats
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() => recordPlayerStat(selectedPlayer.id, "goal", 1)}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold py-3 text-sm shadow-xs active:scale-[0.98]"
                >
                  ⚽ Goal (+G, SOG, SH)
                </button>
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() =>
                    recordPlayerStat(selectedPlayer.id, "assist", 1)
                  }
                  className="rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold py-3 text-sm shadow-xs active:scale-[0.98]"
                >
                  🅰️ Assist (+A)
                </button>
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() => recordPlayerStat(selectedPlayer.id, "sog", 1)}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3 text-sm shadow-xs active:scale-[0.98]"
                >
                  🎯 Shot on Goal (+SOG)
                </button>
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() => recordPlayerStat(selectedPlayer.id, "shot", 1)}
                  className="rounded-xl bg-slate-700 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-3 text-sm shadow-xs active:scale-[0.98]"
                >
                  👟 Shot Off/Blk (+SH)
                </button>
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() =>
                    recordPlayerStat(selectedPlayer.id, "steal", 1)
                  }
                  className="rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-2.5 text-sm shadow-xs active:scale-[0.98] col-span-2"
                >
                  🛡️ Steal / Tackle (+STL)
                </button>
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() => recordPlayerStat(selectedPlayer.id, "yc", 1)}
                  className="rounded-xl bg-yellow-400 hover:bg-yellow-500 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold py-2.5 text-xs shadow-xs"
                >
                  🟨 Yellow Card ({selectedPlayerStat.yellowCards || 0})
                </button>
                <button
                  type="button"
                  disabled={!clockRunning}
                  onClick={() => recordPlayerStat(selectedPlayer.id, "rc", 1)}
                  className="rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold py-2.5 text-xs shadow-xs"
                >
                  🟥 Red Card ({selectedPlayerStat.redCards || 0})
                </button>
              </div>

              {/* Swap / Change Position or Move to Bench */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const sId = selectedSlot.id;
                    setSelectedFieldSlotId("");
                    setAssignModeSlotId(sId);
                  }}
                  className="rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 font-bold text-slate-700"
                >
                  🔄 Change / Move Player
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pushUndoSnapshot();
                    const next = { ...lineup };
                    delete next[selectedSlot.id];
                    setLineup(next);
                    setSelectedFieldSlotId("");
                    flashToast(
                      `Moved #${selectedPlayer.jerseyNumber} to bench.`,
                    );
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-bold text-red-700 hover:bg-red-100"
                >
                  Move to Bench
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OPTIONAL 1-TAP ASSIST PROMPT RIGHT AFTER A GOAL */}
      {assistPrompt && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="bg-emerald-700 px-5 py-4 text-white">
              <p className="text-xs font-bold uppercase text-emerald-200">
                Goal Recorded ({assistPrompt.minute}&apos;)
              </p>
              <h3 className="text-base font-extrabold">
                ⚽ {assistPrompt.scorerName} — Who had the Assist?
              </h3>
            </div>
            <div className="p-4 space-y-2 max-h-80 overflow-y-auto">
              <button
                type="button"
                onClick={() => handleCreditAssistFromGoalPrompt(null)}
                className="w-full rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 py-2.5 text-sm font-extrabold text-slate-700"
              >
                Unassisted / Skip
              </button>
              {Object.values(lineup)
                .filter(
                  (pid) =>
                    pid && pid !== assistPrompt.scorerId && !absentSet.has(pid),
                )
                .map((pid) => rosterById[pid])
                .filter(Boolean)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleCreditAssistFromGoalPrompt(p.id)}
                    className="w-full text-left rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50 px-3.5 py-2.5 text-sm font-bold flex items-center justify-between"
                  >
                    <span>
                      #{p.jerseyNumber} {p.firstName} {p.lastName}
                    </span>
                    <span className="text-xs font-bold text-sky-700">
                      +1 Assist
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
