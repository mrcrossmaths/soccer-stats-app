import { formatPlayerName } from "./constants";

export function createEmptyPlayerMatchStat(player = {}) {
  return {
    playerId: player.id || "",
    jerseyNumber: String(player.jerseyNumber ?? ""),
    firstName: player.firstName || "",
    lastName: player.lastName || "",
    grade: String(player.grade || ""),
    primaryPosition: player.primaryPosition || "MID",
    played: false,
    fieldSeconds: 0,
    gkSeconds: 0,
    shots: 0,
    shotsOnGoal: 0,
    goals: 0,
    goalsByPeriod: { h1: 0, h2: 0, ot: 0 },
    assists: 0,
    steals: 0,
    yellowCards: 0,
    redCards: 0,
    saves: 0,
    goalsAllowed: 0,
    shutoutOverride: null, // null = auto-calculated, true/false = coach override
  };
}

export function createEmptyTeamSetPieces() {
  return {
    our: { corners: 0, fouls: 0, offsides: 0, pkAttempts: 0, pkMade: 0 },
    opp: { corners: 0, fouls: 0, offsides: 0, pkAttempts: 0, pkMade: 0 },
  };
}

export function createEmptyScoreBreakdown() {
  return {
    home: { h1: 0, h2: 0, ot: 0, final: 0 },
    away: { h1: 0, h2: 0, ot: 0, final: 0 },
  };
}

export function computeFinalFromHalves(side = {}) {
  return (Number(side.h1) || 0) + (Number(side.h2) || 0) + (Number(side.ot) || 0);
}

export function secondsToMinutes(seconds, played = false) {
  const s = Math.max(0, Number(seconds) || 0);
  if (s === 0) return played ? 1 : 0;
  return Math.max(1, Math.round(s / 60));
}

export function formatClockMMSS(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Determine which score side ("home" | "away") belongs to a given schoolId in a match.
 */
export function getSchoolSideInMatch(match, schoolId) {
  if (!match || !schoolId) return null;
  if (match.homeSchoolId === schoolId) return "home";
  if (match.awaySchoolId === schoolId) return "away";
  return null;
}

/**
 * Resolve the official CIF match result from a school's perspective.
 * IMPORTANT: In CIF soccer, if regulation + OT ends tied, the official result is a TIE ("T")
 * even if a postseason penalty shootout determines advancement. Shootout winner is returned separately.
 */
export function getMatchResultForSide(match, side) {
  if (!match || match.status !== "final" || !side) {
    return { result: null, gf: 0, ga: 0, pkWinner: false, pkLoser: false };
  }
  const oppSide = side === "home" ? "away" : "home";
  const myScore = match.scores?.[side] || {};
  const oppScore = match.scores?.[oppSide] || {};
  const gf = myScore.final ?? computeFinalFromHalves(myScore);
  const ga = oppScore.final ?? computeFinalFromHalves(oppScore);

  let result = "T";
  if (gf > ga) result = "W";
  else if (gf < ga) result = "L";

  const pkWinner =
    Boolean(match.wentToPenalties) && match.penaltyShootout?.winner === side;
  const pkLoser =
    Boolean(match.wentToPenalties) &&
    match.penaltyShootout?.winner &&
    match.penaltyShootout.winner !== side;

  return { result, gf, ga, pkWinner, pkLoser };
}

/**
 * Compute goalkeeper shutout status for a team's stat sheet in a match.
 * Returns { [playerId]: "solo" | "shared" | "" }
 */
export function computeMatchShutouts(teamSheet, oppGoalsFinal, matchStatus) {
  const map = {};
  if (!teamSheet?.playerStats) return map;

  const keepers = Object.values(teamSheet.playerStats).filter(
    (p) => (Number(p.gkSeconds) || 0) > 0 || (Number(p.saves) || 0) > 0 || (Number(p.goalsAllowed) || 0) > 0
  );

  const cleanSheetTeam = matchStatus === "final" && Number(oppGoalsFinal) === 0;

  keepers.forEach((k) => {
    if (k.shutoutOverride === true) {
      map[k.playerId] = keepers.length > 1 ? "shared" : "solo";
      return;
    }
    if (k.shutoutOverride === false) {
      map[k.playerId] = "";
      return;
    }
    if (cleanSheetTeam && Number(k.goalsAllowed || 0) === 0) {
      map[k.playerId] = keepers.length === 1 ? "solo" : "shared";
    } else {
      map[k.playerId] = "";
    }
  });

  return map;
}

export function formatSavePct(saves, goalsAllowed) {
  const sv = Number(saves) || 0;
  const ga = Number(goalsAllowed) || 0;
  if (sv + ga === 0) return "—";
  return `${Math.round((sv / (sv + ga)) * 100)}%`;
}

export function formatGaa(goalsAllowed, gkMinutes, regulationMinutes = 80) {
  const mins = Number(gkMinutes) || 0;
  if (mins <= 0) return "—";
  const gaa = ((Number(goalsAllowed) || 0) * regulationMinutes) / mins;
  return gaa.toFixed(2);
}

/**
 * Compute League Standings for a division and season across all schools.
 * League games drive official league W-L-T and Points; Overall W-L-T includes non-league too.
 */
export function computeLeagueStandings({
  schools = [],
  matches = [],
  division = "boys",
  season = "",
  pointsForWin = 3,
  pointsForTie = 1,
  pointsForLoss = 0,
}) {
  const rows = {};

  schools.forEach((s) => {
    if (s.active === false) return;
    rows[s.id] = {
      schoolId: s.id,
      schoolName: s.name || "School",
      initials: s.initials || "",
      mascot: s.mascot || "",
      primaryColor: s.primaryColor || "#14532d",
      logoUrl: s.logoUrl || "",
      leagueGp: 0,
      leagueW: 0,
      leagueL: 0,
      leagueT: 0,
      leaguePts: 0,
      leagueGf: 0,
      leagueGa: 0,
      overallGp: 0,
      overallW: 0,
      overallL: 0,
      overallT: 0,
      overallPts: 0,
      overallGf: 0,
      overallGa: 0,
      pkWins: 0,
    };
  });

  matches.forEach((m) => {
    if (m.status !== "final") return;
    if (m.division !== division) return;
    if (season && m.season && String(m.season) !== String(season)) return;

    const applySide = (schoolId, side) => {
      if (!schoolId || !rows[schoolId]) return;
      const r = rows[schoolId];
      const { result, gf, ga, pkWinner } = getMatchResultForSide(m, side);
      if (!result) return;

      r.overallGp += 1;
      r.overallGf += gf;
      r.overallGa += ga;
      if (result === "W") {
        r.overallW += 1;
        r.overallPts += pointsForWin;
      } else if (result === "T") {
        r.overallT += 1;
        r.overallPts += pointsForTie;
      } else {
        r.overallL += 1;
        r.overallPts += pointsForLoss;
      }
      if (pkWinner) r.pkWins += 1;

      if (m.isLeagueGame !== false && !m.isPostSeason) {
        r.leagueGp += 1;
        r.leagueGf += gf;
        r.leagueGa += ga;
        if (result === "W") {
          r.leagueW += 1;
          r.leaguePts += pointsForWin;
        } else if (result === "T") {
          r.leagueT += 1;
          r.leaguePts += pointsForTie;
        } else {
          r.leagueL += 1;
          r.leaguePts += pointsForLoss;
        }
      }
    };

    applySide(m.homeSchoolId, "home");
    applySide(m.awaySchoolId, "away");
  });

  return Object.values(rows)
    .map((r) => ({
      ...r,
      leagueGd: r.leagueGf - r.leagueGa,
      overallGd: r.overallGf - r.overallGa,
    }))
    .sort((a, b) => {
      if (b.leaguePts !== a.leaguePts) return b.leaguePts - a.leaguePts;
      if (b.leagueGd !== a.leagueGd) return b.leagueGd - a.leagueGd;
      if (b.leagueGf !== a.leagueGf) return b.leagueGf - a.leagueGf;
      if (b.overallPts !== a.overallPts) return b.overallPts - a.overallPts;
      return a.schoolName.localeCompare(b.schoolName);
    });
}

/**
 * Aggregate season player & goalkeeper stats for a school + division (+ optional season).
 */
export function computeTeamSeasonStats({
  schoolId,
  division,
  season = "",
  players = [],
  matches = [],
  regulationMinutes = 80,
}) {
  const playerMap = {};

  players
    .filter(
      (p) =>
        p.schoolId === schoolId &&
        p.division === division &&
        (!season || !p.season || String(p.season) === String(season))
    )
    .forEach((p) => {
      playerMap[p.id] = {
        playerId: p.id,
        schoolId: p.schoolId,
        jerseyNumber: String(p.jerseyNumber ?? ""),
        firstName: p.firstName || "",
        lastName: p.lastName || "",
        grade: String(p.grade || ""),
        primaryPosition: p.primaryPosition || "MID",
        gp: 0,
        fieldMinutes: 0,
        gkMinutes: 0,
        shots: 0,
        shotsOnGoal: 0,
        goals: 0,
        assists: 0,
        points: 0,
        steals: 0,
        yellowCards: 0,
        redCards: 0,
        saves: 0,
        goalsAllowed: 0,
        shutouts: 0,
        sharedShutouts: 0,
      };
    });

  const teamTotals = {
    gp: 0,
    w: 0,
    l: 0,
    t: 0,
    pkWins: 0,
    gf: 0,
    ga: 0,
    shots: 0,
    shotsOnGoal: 0,
    assists: 0,
    steals: 0,
    saves: 0,
    yellowCards: 0,
    redCards: 0,
    corners: 0,
    fouls: 0,
    offsides: 0,
    pkAttempts: 0,
    pkMade: 0,
    oppCorners: 0,
    oppFouls: 0,
    oppOffsides: 0,
    oppPkAttempts: 0,
    oppPkMade: 0,
  };

  const teamMatches = matches.filter((m) => {
    if (m.division !== division) return false;
    if (season && m.season && String(m.season) !== String(season)) return false;
    return m.homeSchoolId === schoolId || m.awaySchoolId === schoolId;
  });

  teamMatches.forEach((m) => {
    const side = getSchoolSideInMatch(m, schoolId);
    if (!side) return;
    const oppSide = side === "home" ? "away" : "home";

    if (m.status === "final") {
      const { result, gf, ga, pkWinner } = getMatchResultForSide(m, side);
      teamTotals.gp += 1;
      teamTotals.gf += gf;
      teamTotals.ga += ga;
      if (result === "W") teamTotals.w += 1;
      else if (result === "L") teamTotals.l += 1;
      else if (result === "T") teamTotals.t += 1;
      if (pkWinner) teamTotals.pkWins += 1;
    }

    const sheet = m.teamSheets?.[schoolId];
    if (!sheet) return;

    const sp = sheet.setPieces || createEmptyTeamSetPieces();
    teamTotals.corners += Number(sp.our?.corners) || 0;
    teamTotals.fouls += Number(sp.our?.fouls) || 0;
    teamTotals.offsides += Number(sp.our?.offsides) || 0;
    teamTotals.pkAttempts += Number(sp.our?.pkAttempts) || 0;
    teamTotals.pkMade += Number(sp.our?.pkMade) || 0;
    teamTotals.oppCorners += Number(sp.opp?.corners) || 0;
    teamTotals.oppFouls += Number(sp.opp?.fouls) || 0;
    teamTotals.oppOffsides += Number(sp.opp?.offsides) || 0;
    teamTotals.oppPkAttempts += Number(sp.opp?.pkAttempts) || 0;
    teamTotals.oppPkMade += Number(sp.opp?.pkMade) || 0;

    const oppGoalsFinal =
      m.scores?.[oppSide]?.final ?? computeFinalFromHalves(m.scores?.[oppSide]);
    const shutoutsMap = computeMatchShutouts(sheet, oppGoalsFinal, m.status);

    Object.values(sheet.playerStats || {}).forEach((ps) => {
      if (!ps?.playerId) return;
      if (!playerMap[ps.playerId]) {
        playerMap[ps.playerId] = {
          playerId: ps.playerId,
          schoolId,
          jerseyNumber: String(ps.jerseyNumber ?? ""),
          firstName: ps.firstName || "",
          lastName: ps.lastName || "",
          grade: String(ps.grade || ""),
          primaryPosition: ps.primaryPosition || "MID",
          gp: 0,
          fieldMinutes: 0,
          gkMinutes: 0,
          shots: 0,
          shotsOnGoal: 0,
          goals: 0,
          assists: 0,
          points: 0,
          steals: 0,
          yellowCards: 0,
          redCards: 0,
          saves: 0,
          goalsAllowed: 0,
          shutouts: 0,
          sharedShutouts: 0,
        };
      }

      const agg = playerMap[ps.playerId];
      const playedMatch =
        Boolean(ps.played) ||
        (Number(ps.fieldSeconds) || 0) > 0 ||
        (Number(ps.gkSeconds) || 0) > 0 ||
        (Number(ps.goals) || 0) > 0 ||
        (Number(ps.assists) || 0) > 0 ||
        (Number(ps.shots) || 0) > 0 ||
        (Number(ps.saves) || 0) > 0;

      if (playedMatch) agg.gp += 1;

      const fMin = secondsToMinutes(ps.fieldSeconds, playedMatch && !(Number(ps.gkSeconds) > 0));
      const gMin = (Number(ps.gkSeconds) || 0) > 0 ? secondsToMinutes(ps.gkSeconds, true) : 0;

      agg.fieldMinutes += fMin;
      agg.gkMinutes += gMin;
      agg.shots += Number(ps.shots) || 0;
      agg.shotsOnGoal += Number(ps.shotsOnGoal) || 0;
      agg.goals += Number(ps.goals) || 0;
      agg.assists += Number(ps.assists) || 0;
      agg.points = agg.goals * 2 + agg.assists;
      agg.steals += Number(ps.steals) || 0;
      agg.yellowCards += Number(ps.yellowCards) || 0;
      agg.redCards += Number(ps.redCards) || 0;
      agg.saves += Number(ps.saves) || 0;
      agg.goalsAllowed += Number(ps.goalsAllowed) || 0;

      if (shutoutsMap[ps.playerId] === "solo") agg.shutouts += 1;
      else if (shutoutsMap[ps.playerId] === "shared") agg.sharedShutouts += 1;

      teamTotals.shots += Number(ps.shots) || 0;
      teamTotals.shotsOnGoal += Number(ps.shotsOnGoal) || 0;
      teamTotals.assists += Number(ps.assists) || 0;
      teamTotals.steals += Number(ps.steals) || 0;
      teamTotals.saves += Number(ps.saves) || 0;
      teamTotals.yellowCards += Number(ps.yellowCards) || 0;
      teamTotals.redCards += Number(ps.redCards) || 0;
    });
  });

  const fieldPlayers = Object.values(playerMap).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goals !== a.goals) return b.goals - a.goals;
    if (b.assists !== a.assists) return b.assists - a.assists;
    return Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999);
  });

  const goalkeepers = Object.values(playerMap)
    .filter(
      (p) =>
        p.gkMinutes > 0 ||
        p.saves > 0 ||
        p.goalsAllowed > 0
    )
    .map((k) => ({
      ...k,
      savePct: formatSavePct(k.saves, k.goalsAllowed),
      gaa: formatGaa(k.goalsAllowed, k.gkMinutes, regulationMinutes),
      gaaNum:
        k.gkMinutes > 0
          ? (k.goalsAllowed * regulationMinutes) / k.gkMinutes
          : Infinity,
      totalShutouts: k.shutouts + k.sharedShutouts * 0.5,
    }))
    .sort((a, b) => b.saves - a.saves || a.gaaNum - b.gaaNum);

  return {
    teamTotals,
    fieldPlayers,
    goalkeepers,
    matches: teamMatches.sort((a, b) => (b.date || "").localeCompare(a.date || "")),
  };
}

/**
 * Compute League-wide OR School-specific Records (Single-Game & Season) for the main tracked stats.
 */
export function computeRecords({
  schools = [],
  players = [],
  matches = [],
  division = "boys",
  season = "",
  schoolId = "ALL",
  gradeFilter = "ALL",
  publicOnly = false,
  regulationMinutes = 80,
}) {
  const schoolsById = {};
  schools.forEach((s) => {
    schoolsById[s.id] = s;
  });

  const playersById = {};
  if (!publicOnly) {
    players.forEach((p) => {
      if (p?.id) playersById[p.id] = p;
    });
  }

  const filteredMatches = matches.filter((m) => {
    if (m.division !== division) return false;
    if (season && m.season && String(m.season) !== String(season)) return false;
    return true;
  });

  // Single-game performances
  const singleGameEntries = [];
  // Season aggregates keyed by schoolId::playerId::season
  const seasonAgg = {};

  filteredMatches.forEach((m) => {
    const sheets = m.teamSheets || {};
    Object.entries(sheets).forEach(([sheetSchoolId, sheet]) => {
      if (schoolId !== "ALL" && sheetSchoolId !== schoolId) return;
      const school = schoolsById[sheetSchoolId];
      const side = getSchoolSideInMatch(m, sheetSchoolId);
      const oppSide = side === "home" ? "away" : "home";
      const oppName =
        side === "home"
          ? m.awayTeamName || "Opponent"
          : m.homeTeamName || "Opponent";
      const oppGoalsFinal =
        m.scores?.[oppSide]?.final ?? computeFinalFromHalves(m.scores?.[oppSide]);
      const shutoutsMap = computeMatchShutouts(sheet, oppGoalsFinal, m.status);

      Object.values(sheet.playerStats || {}).forEach((ps) => {
        if (!ps?.playerId) return;
        const rosterPlayer = !publicOnly ? playersById[ps.playerId] : null;
        const firstName = rosterPlayer?.firstName || ps.firstName || "";
        const lastName = rosterPlayer?.lastName || ps.lastName || "";
        const playerGrade = publicOnly
          ? ""
          : String(rosterPlayer?.grade || ps.grade || "");
        if (!publicOnly && gradeFilter !== "ALL" && playerGrade !== String(gradeFilter)) return;

        const displayName = formatPlayerName(firstName, lastName, publicOnly);
        const gkMin =
          (Number(ps.gkSeconds) || 0) > 0 ? secondsToMinutes(ps.gkSeconds, true) : 0;

        singleGameEntries.push({
          matchId: m.id,
          matchDate: m.date || "",
          opponent: oppName,
          season: m.season || "",
          schoolId: sheetSchoolId,
          schoolName: school?.name || "School",
          schoolColor: school?.primaryColor || "#14532d",
          playerId: ps.playerId,
          jerseyNumber: ps.jerseyNumber || "",
          displayName,
          grade: playerGrade,
          goals: Number(ps.goals) || 0,
          assists: Number(ps.assists) || 0,
          points: (Number(ps.goals) || 0) * 2 + (Number(ps.assists) || 0),
          shots: Number(ps.shots) || 0,
          shotsOnGoal: Number(ps.shotsOnGoal) || 0,
          steals: Number(ps.steals) || 0,
          saves: Number(ps.saves) || 0,
          gkMinutes: gkMin,
        });

        const key = `${sheetSchoolId}::${ps.playerId}::${m.season || "current"}`;
        if (!seasonAgg[key]) {
          seasonAgg[key] = {
            playerId: ps.playerId,
            schoolId: sheetSchoolId,
            schoolName: school?.name || "School",
            schoolColor: school?.primaryColor || "#14532d",
            season: m.season || "",
            jerseyNumber: ps.jerseyNumber || "",
            displayName,
            grade: playerGrade,
            gp: 0,
            goals: 0,
            assists: 0,
            points: 0,
            shots: 0,
            shotsOnGoal: 0,
            steals: 0,
            saves: 0,
            goalsAllowed: 0,
            gkMinutes: 0,
            shutouts: 0,
            sharedShutouts: 0,
          };
        }
        const a = seasonAgg[key];
        const played =
          Boolean(ps.played) ||
          (Number(ps.fieldSeconds) || 0) > 0 ||
          gkMin > 0 ||
          (Number(ps.goals) || 0) > 0 ||
          (Number(ps.saves) || 0) > 0;
        if (played) a.gp += 1;
        a.goals += Number(ps.goals) || 0;
        a.assists += Number(ps.assists) || 0;
        a.points = a.goals * 2 + a.assists;
        a.shots += Number(ps.shots) || 0;
        a.shotsOnGoal += Number(ps.shotsOnGoal) || 0;
        a.steals += Number(ps.steals) || 0;
        a.saves += Number(ps.saves) || 0;
        a.goalsAllowed += Number(ps.goalsAllowed) || 0;
        a.gkMinutes += gkMin;
        if (shutoutsMap[ps.playerId] === "solo") a.shutouts += 1;
        else if (shutoutsMap[ps.playerId] === "shared") a.sharedShutouts += 1;
      });
    });
  });

  const seasonList = Object.values(seasonAgg).map((a) => ({
    ...a,
    totalShutouts: a.shutouts + a.sharedShutouts * 0.5,
    gaaNum:
      a.gkMinutes > 0
        ? (a.goalsAllowed * regulationMinutes) / a.gkMinutes
        : Infinity,
    gaaFormatted: formatGaa(a.goalsAllowed, a.gkMinutes, regulationMinutes),
    savePct: formatSavePct(a.saves, a.goalsAllowed),
  }));

  const topSeason = (field, limit = 10) =>
    seasonList
      .filter((x) => Number(x[field]) > 0)
      .sort((a, b) => b[field] - a[field] || b.gp - a.gp)
      .slice(0, limit);

  const topGame = (field, limit = 10) =>
    singleGameEntries
      .filter((x) => Number(x[field]) > 0)
      .sort((a, b) => b[field] - a[field] || (b.matchDate || "").localeCompare(a.matchDate || ""))
      .slice(0, limit);

  const bestGaa = seasonList
    .filter((x) => x.gkMinutes >= 30)
    .sort((a, b) => a.gaaNum - b.gaaNum || b.saves - a.saves)
    .slice(0, 10);

  return {
    season: {
      goals: topSeason("goals"),
      assists: topSeason("assists"),
      points: topSeason("points"),
      shotsOnGoal: topSeason("shotsOnGoal"),
      steals: topSeason("steals"),
      saves: topSeason("saves"),
      shutouts: topSeason("totalShutouts"),
      bestGaa,
    },
    singleGame: {
      goals: topGame("goals"),
      assists: topGame("assists"),
      shotsOnGoal: topGame("shotsOnGoal"),
      steals: topGame("steals"),
      saves: topGame("saves"),
    },
  };
}

export function exportBoxScoreCsv(
  match,
  schoolId,
  schoolName,
  publicOnly = false,
  playersById = {}
) {
  const sheet = match?.teamSheets?.[schoolId];
  if (!sheet) return "";
  const side = getSchoolSideInMatch(match, schoolId);
  const oppSide = side === "home" ? "away" : "home";
  const oppGoals =
    match.scores?.[oppSide]?.final ?? computeFinalFromHalves(match.scores?.[oppSide]);
  const shutouts = computeMatchShutouts(sheet, oppGoals, match.status);
  const regMin = (Number(match.halfLengthMin) || 40) * 2;

  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [];
  lines.push(
    [
      "Match",
      `${match.homeTeamName} vs ${match.awayTeamName}`,
      "Date",
      match.date,
      "Division",
      match.division,
      "School",
      schoolName,
    ]
      .map(esc)
      .join(",")
  );
  lines.push("");
  lines.push(
    (publicOnly
      ? ["#", "Player", "GP", "SH", "SOG", "G", "A", "STL", "YC", "RC"]
      : ["#", "Player", "Grade", "GP", "Min", "SH", "SOG", "G", "A", "STL", "YC", "RC"]
    ).join(",")
  );

  const rows = Object.values(sheet.playerStats || {}).sort(
    (a, b) => Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999)
  );
  rows.forEach((rawP) => {
    const rosterPlayer = !publicOnly ? playersById[rawP.playerId] : null;
    const p = rosterPlayer
      ? {
          ...rawP,
          firstName: rosterPlayer.firstName || rawP.firstName,
          lastName: rosterPlayer.lastName || rawP.lastName,
          grade: String(rosterPlayer.grade || rawP.grade || ""),
        }
      : rawP;
    const mins = secondsToMinutes((p.fieldSeconds || 0) + (p.gkSeconds || 0), p.played);
    const fieldRow = publicOnly
      ? [
          p.jerseyNumber,
          formatPlayerName(p.firstName, p.lastName, publicOnly),
          p.played ? "Yes" : "",
          p.shots || 0,
          p.shotsOnGoal || 0,
          p.goals || 0,
          p.assists || 0,
          p.steals || 0,
          p.yellowCards || 0,
          p.redCards || 0,
        ]
      : [
          p.jerseyNumber,
          formatPlayerName(p.firstName, p.lastName, publicOnly),
          p.grade,
          p.played ? "Yes" : "",
          mins,
          p.shots || 0,
          p.shotsOnGoal || 0,
          p.goals || 0,
          p.assists || 0,
          p.steals || 0,
          p.yellowCards || 0,
          p.redCards || 0,
        ];
    lines.push(fieldRow.map(esc).join(","));
  });

  lines.push("");
  lines.push(
    (publicOnly
      ? ["#", "Goalkeeper", "SV", "GA", "SV%", "GAA", "SHO"]
      : ["#", "Goalkeeper", "Grade", "GK Min", "SV", "GA", "SV%", "GAA", "SHO"]
    ).join(",")
  );
  rows
    .filter((p) => (p.gkSeconds || 0) > 0 || (p.saves || 0) > 0 || (p.goalsAllowed || 0) > 0)
    .forEach((rawK) => {
      const rosterPlayer = !publicOnly ? playersById[rawK.playerId] : null;
      const k = rosterPlayer
        ? {
            ...rawK,
            firstName: rosterPlayer.firstName || rawK.firstName,
            lastName: rosterPlayer.lastName || rawK.lastName,
            grade: String(rosterPlayer.grade || rawK.grade || ""),
          }
        : rawK;
      const gkMin = secondsToMinutes(k.gkSeconds, true);
      const gkRow = publicOnly
        ? [
            k.jerseyNumber,
            formatPlayerName(k.firstName, k.lastName, publicOnly),
            k.saves || 0,
            k.goalsAllowed || 0,
            formatSavePct(k.saves, k.goalsAllowed),
            formatGaa(k.goalsAllowed, gkMin, regMin),
            shutouts[k.playerId] || "",
          ]
        : [
            k.jerseyNumber,
            formatPlayerName(k.firstName, k.lastName, publicOnly),
            k.grade,
            gkMin,
            k.saves || 0,
            k.goalsAllowed || 0,
            formatSavePct(k.saves, k.goalsAllowed),
            formatGaa(k.goalsAllowed, gkMin, regMin),
            shutouts[k.playerId] || "",
          ];
      lines.push(gkRow.map(esc).join(","));
    });

  return lines.join("\n");
}
