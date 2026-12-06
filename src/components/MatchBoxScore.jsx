import { useMemo, useState } from "react";
import {
  formatDivisionLabel,
  formatGradeLabel,
  formatPlayerName,
} from "../lib/constants";
import { saveMatchTeamSheet } from "../lib/dataStore";
import {
  computeFinalFromHalves,
  computeMatchShutouts,
  createEmptyTeamSetPieces,
  exportBoxScoreCsv,
  formatGaa,
  formatSavePct,
  getSchoolSideInMatch,
  secondsToMinutes,
} from "../lib/statsUtils";

export default function MatchBoxScore({
  match,
  schools = [],
  players = [],
  defaultSchoolId = "",
  publicOnly = true,
  isAdmin = false,
  canEdit = false,
  onBack,
  onLaunchLivePitch,
}) {
  const schoolsMap = useMemo(() => {
    const m = {};
    schools.forEach((s) => {
      m[s.id] = s;
    });
    return m;
  }, [schools]);

  const playersById = useMemo(() => {
    const m = {};
    players.forEach((p) => {
      if (p?.id) m[p.id] = p;
    });
    return m;
  }, [players]);

  // Always offer both Home & Away team tabs so viewers can toggle between both teams!
  const teamTabs = useMemo(() => {
    const homeId = match.homeSchoolId || "";
    const awayId = match.awaySchoolId || "";
    return [
      {
        side: "home",
        schoolId: homeId,
        name: match.homeTeamName || schoolsMap[homeId]?.name || "Home Team",
        color: schoolsMap[homeId]?.primaryColor || "#14532d",
        hasSheet: Boolean(homeId && match.teamSheets?.[homeId]),
      },
      {
        side: "away",
        schoolId: awayId,
        name: match.awayTeamName || schoolsMap[awayId]?.name || "Away Team",
        color: schoolsMap[awayId]?.primaryColor || "#334155",
        hasSheet: Boolean(awayId && match.teamSheets?.[awayId]),
      },
    ];
  }, [match, schoolsMap]);

  const [selectedSide, setSelectedSide] = useState(() => {
    if (defaultSchoolId && defaultSchoolId === match.awaySchoolId) return "away";
    if (defaultSchoolId && defaultSchoolId === match.homeSchoolId) return "home";
    if (!match.teamSheets?.[match.homeSchoolId] && match.teamSheets?.[match.awaySchoolId]) {
      return "away";
    }
    return "home";
  });
  const [editMode, setEditMode] = useState(false);

  const selectedTab = teamTabs.find((t) => t.side === selectedSide) || teamTabs[0];
  const otherTab = teamTabs.find((t) => t.side !== selectedSide) || teamTabs[1];
  const selectedSchoolId = selectedTab?.schoolId || "";

  const sheet = selectedSchoolId ? match.teamSheets?.[selectedSchoolId] || null : null;
  const schoolObj = schoolsMap[selectedSchoolId] || null;
  const side = selectedTab?.side || getSchoolSideInMatch(match, selectedSchoolId) || "home";
  const oppSide = side === "home" ? "away" : "home";

  // Coaches/managers can edit & see full names for their own team; opposing team stays read-only + First L. (Admins see & edit both)
  const isOwnSelectedSchool = Boolean(defaultSchoolId && selectedSchoolId === defaultSchoolId);
  const effectivePublicOnly = publicOnly || (!isAdmin && !isOwnSelectedSchool);
  const canEditSelectedTeam = Boolean(
    canEdit && sheet && (isAdmin || isOwnSelectedSchool)
  );

  const homeScore = match.scores?.home || { h1: 0, h2: 0, ot: 0, final: 0 };
  const awayScore = match.scores?.away || { h1: 0, h2: 0, ot: 0, final: 0 };
  const homeFinal = homeScore.final ?? computeFinalFromHalves(homeScore);
  const awayFinal = awayScore.final ?? computeFinalFromHalves(awayScore);
  const oppFinal = oppSide === "home" ? homeFinal : awayFinal;
  const regMinutes = (Number(match.halfLengthMin) || 40) * 2;

  const shutoutsMap = useMemo(
    () => computeMatchShutouts(sheet, oppFinal, match.status),
    [sheet, oppFinal, match.status]
  );

  const playerRows = useMemo(() => {
    if (!sheet?.playerStats) return [];
    return Object.values(sheet.playerStats)
      .map((ps) => {
        const rosterPlayer = !effectivePublicOnly ? playersById[ps.playerId] : null;
        if (!rosterPlayer) return ps;
        return {
          ...ps,
          firstName: rosterPlayer.firstName || ps.firstName,
          lastName: rosterPlayer.lastName || ps.lastName,
          grade: String(rosterPlayer.grade || ps.grade || ""),
        };
      })
      .sort((a, b) => Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999));
  }, [sheet, effectivePublicOnly, playersById]);

  const gkRows = useMemo(() => {
    return playerRows.filter(
      (p) =>
        (Number(p.gkSeconds) || 0) > 0 ||
        (Number(p.saves) || 0) > 0 ||
        (Number(p.goalsAllowed) || 0) > 0
    );
  }, [playerRows]);

  const setPieces = sheet?.setPieces || createEmptyTeamSetPieces();

  async function handleQuickEditStat(playerId, field, rawVal) {
    if (!sheet || !selectedSchoolId) return;
    const val = field === "played" ? Boolean(rawVal) : Math.max(0, Number(rawVal) || 0);
    const updatedStats = {
      ...sheet.playerStats,
      [playerId]: {
        ...sheet.playerStats[playerId],
        [field]: field === "fieldMinutes" ? undefined : val,
        ...(field === "fieldMinutes" ? { fieldSeconds: val * 60 } : {}),
        ...(field === "gkMinutes" ? { gkSeconds: val * 60 } : {}),
      },
    };
    await saveMatchTeamSheet(match.id, selectedSchoolId, {
      ...sheet,
      playerStats: updatedStats,
    });
  }

  async function handleToggleShutoutOverride(playerId, currentVal) {
    if (!sheet || !selectedSchoolId) return;
    const nextVal = currentVal ? false : true;
    const updatedStats = {
      ...sheet.playerStats,
      [playerId]: {
        ...sheet.playerStats[playerId],
        shutoutOverride: nextVal,
      },
    };
    await saveMatchTeamSheet(match.id, selectedSchoolId, {
      ...sheet,
      playerStats: updatedStats,
    });
  }

  function handleDownloadCsv() {
    const csv = exportBoxScoreCsv(
      match,
      selectedSchoolId,
      schoolObj?.name || selectedTab?.name || "Team",
      effectivePublicOnly,
      effectivePublicOnly ? {} : playersById
    );
    if (!csv) return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `soccer-box-score-${match.date || "match"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700"
        >
          ← Back
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && onLaunchLivePitch && (
            <button
              type="button"
              onClick={() => onLaunchLivePitch(match)}
              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-bold"
            >
              ⚽ Open Live Pitch
            </button>
          )}
          {canEditSelectedTeam && (
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                editMode
                  ? "bg-amber-500 border-amber-600 text-slate-950"
                  : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {editMode ? "✓ Done Editing" : "✏️ Edit Stats"}
            </button>
          )}
          {sheet && (
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700"
            >
              ⬇️ Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700"
          >
            🖨️ Print Sheet
          </button>
        </div>
      </div>

      {/* SECTION 1: GAME HEADER & SCOREBOARD */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="bg-slate-900 px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="text-emerald-300 uppercase">
                {formatDivisionLabel(match.division)} Soccer
              </span>
              <span>·</span>
              <span>
                {match.isPostSeason
                  ? "🏆 Post-Season"
                  : match.isLeagueGame
                  ? "League Match"
                  : "Non-League Match"}
              </span>
              <span>·</span>
              <span className="text-slate-300">{match.date}</span>
              {match.fieldLocation && (
                <>
                  <span>·</span>
                  <span className="text-slate-300">📍 {match.fieldLocation}</span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-lg sm:text-2xl font-extrabold">
              {match.homeTeamName} vs. {match.awayTeamName}
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
              match.status === "final"
                ? "bg-emerald-500 text-slate-950"
                : match.status === "live"
                ? "bg-red-500 text-white"
                : "bg-slate-700 text-slate-200"
            }`}
          >
            {match.status}
          </span>
        </div>

        {/* Period-by-Period Score Table */}
        <div className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <th className="py-2 text-left">Team</th>
                  <th className="py-2 text-center w-20">1st Half</th>
                  <th className="py-2 text-center w-20">2nd Half</th>
                  {match.wentToOvertime && <th className="py-2 text-center w-20">OT</th>}
                  <th className="py-2 text-center w-20">Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 font-extrabold text-slate-900">
                    {match.homeTeamName}{" "}
                    <span className="text-xs font-semibold text-slate-400">(Home)</span>
                  </td>
                  <td className="py-2.5 text-center font-mono font-bold">{homeScore.h1 ?? 0}</td>
                  <td className="py-2.5 text-center font-mono font-bold">{homeScore.h2 ?? 0}</td>
                  {match.wentToOvertime && (
                    <td className="py-2.5 text-center font-mono font-bold">{homeScore.ot ?? 0}</td>
                  )}
                  <td className="py-2.5 text-center font-mono text-lg font-black text-emerald-800">
                    {homeFinal}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-extrabold text-slate-900">
                    {match.awayTeamName}{" "}
                    <span className="text-xs font-semibold text-slate-400">(Away)</span>
                  </td>
                  <td className="py-2.5 text-center font-mono font-bold">{awayScore.h1 ?? 0}</td>
                  <td className="py-2.5 text-center font-mono font-bold">{awayScore.h2 ?? 0}</td>
                  {match.wentToOvertime && (
                    <td className="py-2.5 text-center font-mono font-bold">{awayScore.ot ?? 0}</td>
                  )}
                  <td className="py-2.5 text-center font-mono text-lg font-black text-emerald-800">
                    {awayFinal}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {match.wentToPenalties && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
              🏆 <strong>Post-OT Penalty Shootout:</strong>{" "}
              {match.homeTeamName} {match.penaltyShootout?.home ?? 0} —{" "}
              {match.penaltyShootout?.away ?? 0} {match.awayTeamName}
              {match.penaltyShootout?.winner && (
                <span>
                  {" "}
                  (<strong>
                    {match.penaltyShootout.winner === "home"
                      ? match.homeTeamName
                      : match.awayTeamName}
                  </strong>{" "}
                  wins shootout)
                </span>
              )}
              . <span className="text-amber-800">Per CIF rules, official match result remains a Tie.</span>
            </div>
          )}
        </div>
      </div>

      {/* ALWAYS-AVAILABLE HOME / AWAY TEAM TOGGLE */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-2 shadow-xs grid grid-cols-2 gap-2">
        {teamTabs.map((tab) => {
          const isActive = tab.side === selectedSide;
          return (
            <button
              key={tab.side}
              type="button"
              onClick={() => {
                setSelectedSide(tab.side);
                setEditMode(false);
              }}
              className={`rounded-xl px-4 py-2.5 text-left transition flex items-center justify-between gap-2 border ${
                isActive
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-3 w-3 rounded-full shrink-0 border border-white/40"
                  style={{ backgroundColor: tab.color }}
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    {tab.side === "home" ? "Home Team" : "Away Team"}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold truncate">{tab.name}</div>
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                  tab.hasSheet
                    ? isActive
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-emerald-100 text-emerald-800"
                    : isActive
                    ? "bg-white/15 text-slate-200"
                    : "bg-slate-200 text-slate-500"
                }`}
              >
                {tab.hasSheet ? "Stats" : "Score Only"}
              </span>
            </button>
          );
        })}
      </div>

      {!sheet ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-slate-600 text-sm font-semibold">
            No individual player pitch stats were recorded for{" "}
            <strong className="text-slate-900">{selectedTab?.name}</strong> in this match.
          </p>
          {otherTab?.hasSheet && (
            <button
              type="button"
              onClick={() => {
                setSelectedSide(otherTab.side);
                setEditMode(false);
              }}
              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold"
            >
              View {otherTab.name} Stats →
            </button>
          )}
        </div>
      ) : (
        <>
          {/* SECTION 2: FIELD PLAYER ROSTER TABLE */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                2. Field Player Stats — {selectedTab?.name || schoolObj?.name || "Team"}
              </h3>
              <span className="text-xs text-slate-500">
                {effectivePublicOnly
                  ? "Public View (First Name + Last Initial)"
                  : "Coach Full-Name View"}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-3 py-2.5 text-left">#</th>
                    <th className="px-3 py-2.5 text-left">Player</th>
                    {!effectivePublicOnly && <th className="px-2 py-2.5 text-center">Gr</th>}
                    <th className="px-2 py-2.5 text-center">GP</th>
                    {!effectivePublicOnly && <th className="px-2 py-2.5 text-center">Min</th>}
                    <th className="px-2 py-2.5 text-center">SH</th>
                    <th className="px-2 py-2.5 text-center">SOG</th>
                    <th className="px-2 py-2.5 text-center">G</th>
                    <th className="px-2 py-2.5 text-center">A</th>
                    <th className="px-2 py-2.5 text-center">STL</th>
                    <th className="px-2 py-2.5 text-center">YC</th>
                    <th className="px-2 py-2.5 text-center">RC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {playerRows.map((p) => {
                    const totalMins = secondsToMinutes(
                      (p.fieldSeconds || 0) + (p.gkSeconds || 0),
                      p.played
                    );
                    const hasStats =
                      p.played ||
                      totalMins > 0 ||
                      (p.shots || 0) > 0 ||
                      (p.goals || 0) > 0 ||
                      (p.assists || 0) > 0 ||
                      (p.steals || 0) > 0;
                    if (effectivePublicOnly && !hasStats) return null;

                    return (
                      <tr key={p.playerId} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-mono font-extrabold text-slate-700">
                          {p.jerseyNumber}
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">
                          {formatPlayerName(p.firstName, p.lastName, effectivePublicOnly)}
                        </td>
                        {!effectivePublicOnly && (
                          <td className="px-2 py-2 text-center text-slate-500">
                            {formatGradeLabel(p.grade) || "—"}
                          </td>
                        )}
                        <td className="px-2 py-2 text-center">
                          {editMode ? (
                            <input
                              type="checkbox"
                              checked={Boolean(p.played)}
                              onChange={(e) =>
                                handleQuickEditStat(p.playerId, "played", e.target.checked)
                              }
                            />
                          ) : p.played ? (
                            <span className="text-emerald-700 font-bold">✓</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        {!effectivePublicOnly && (
                          <td className="px-2 py-2 text-center font-mono">
                            {editMode ? (
                              <input
                                type="number"
                                min={0}
                                defaultValue={secondsToMinutes(p.fieldSeconds, p.played)}
                                onBlur={(e) =>
                                  handleQuickEditStat(p.playerId, "fieldMinutes", e.target.value)
                                }
                                className="w-12 text-center rounded border border-slate-300 py-0.5"
                              />
                            ) : (
                              totalMins
                            )}
                          </td>
                        )}
                        {["shots", "shotsOnGoal", "goals", "assists", "steals", "yellowCards", "redCards"].map(
                          (field) => (
                            <td
                              key={field}
                              className={`px-2 py-2 text-center font-mono ${
                                field === "goals" && (p[field] || 0) > 0
                                  ? "font-black text-emerald-700"
                                  : field === "yellowCards" && (p[field] || 0) > 0
                                  ? "font-black text-amber-600"
                                  : field === "redCards" && (p[field] || 0) > 0
                                  ? "font-black text-red-600"
                                  : "text-slate-700"
                              }`}
                            >
                              {editMode ? (
                                <input
                                  type="number"
                                  min={0}
                                  defaultValue={p[field] || 0}
                                  onBlur={(e) =>
                                    handleQuickEditStat(p.playerId, field, e.target.value)
                                  }
                                  className="w-11 text-center rounded border border-slate-300 py-0.5"
                                />
                              ) : (
                                p[field] || 0
                              )}
                            </td>
                          )
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 3: GOALKEEPER TABLE */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-amber-50/70 border-b border-amber-200">
              <h3 className="text-sm font-extrabold text-amber-950">
                3. Goalkeeper Table (GAA normalized to {regMinutes} min match)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-3 py-2.5 text-left">#</th>
                    <th className="px-3 py-2.5 text-left">Keeper</th>
                    {!effectivePublicOnly && <th className="px-2 py-2.5 text-center">Gr</th>}
                    {!effectivePublicOnly && <th className="px-2 py-2.5 text-center">Min in Net</th>}
                    <th className="px-2 py-2.5 text-center">Saves (SV)</th>
                    <th className="px-2 py-2.5 text-center">GA</th>
                    <th className="px-2 py-2.5 text-center">SV%</th>
                    <th className="px-2 py-2.5 text-center">GAA</th>
                    <th className="px-2 py-2.5 text-center">Shutout (SHO)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gkRows.length === 0 && (
                    <tr>
                      <td colSpan={effectivePublicOnly ? 7 : 9} className="px-4 py-6 text-center text-slate-400">
                        No goalkeeper stats recorded for this match.
                      </td>
                    </tr>
                  )}
                  {gkRows.map((k) => {
                    const gkMin = secondsToMinutes(k.gkSeconds, true);
                    const sho = shutoutsMap[k.playerId] || "";
                    return (
                      <tr key={k.playerId}>
                        <td className="px-3 py-2.5 font-mono font-extrabold text-amber-800">
                          {k.jerseyNumber}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          {formatPlayerName(k.firstName, k.lastName, effectivePublicOnly)}
                        </td>
                        {!effectivePublicOnly && (
                          <td className="px-2 py-2.5 text-center text-slate-500">
                            {formatGradeLabel(k.grade) || "—"}
                          </td>
                        )}
                        {!effectivePublicOnly && (
                          <td className="px-2 py-2.5 text-center font-mono">
                            {editMode ? (
                              <input
                                type="number"
                                min={0}
                                defaultValue={gkMin}
                                onBlur={(e) =>
                                  handleQuickEditStat(k.playerId, "gkMinutes", e.target.value)
                                }
                                className="w-12 text-center rounded border border-slate-300 py-0.5"
                              />
                            ) : (
                              gkMin
                            )}
                          </td>
                        )}
                        <td className="px-2 py-2.5 text-center font-mono font-extrabold text-emerald-700">
                          {editMode ? (
                            <input
                              type="number"
                              min={0}
                              defaultValue={k.saves || 0}
                              onBlur={(e) => handleQuickEditStat(k.playerId, "saves", e.target.value)}
                              className="w-12 text-center rounded border border-slate-300 py-0.5"
                            />
                          ) : (
                            k.saves || 0
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono font-bold text-rose-700">
                          {editMode ? (
                            <input
                              type="number"
                              min={0}
                              defaultValue={k.goalsAllowed || 0}
                              onBlur={(e) =>
                                handleQuickEditStat(k.playerId, "goalsAllowed", e.target.value)
                              }
                              className="w-12 text-center rounded border border-slate-300 py-0.5"
                            />
                          ) : (
                            k.goalsAllowed || 0
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono">
                          {formatSavePct(k.saves, k.goalsAllowed)}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono">
                          {formatGaa(k.goalsAllowed, gkMin, regMinutes)}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          {editMode ? (
                            <button
                              type="button"
                              onClick={() => handleToggleShutoutOverride(k.playerId, Boolean(sho))}
                              className="rounded-lg border border-slate-300 px-2 py-0.5 text-xs font-bold"
                            >
                              {sho ? `✓ ${sho}` : "Off"}
                            </button>
                          ) : sho ? (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-extrabold uppercase">
                              ✓ {sho === "shared" ? "Shared" : "Solo"}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 4: TEAM TOTALS & SET PIECES + MATCH EVENTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-sm font-extrabold text-slate-900">
                  4. Team Totals &amp; Set Pieces
                </h3>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                    <th className="px-4 py-2.5 text-left">Category</th>
                    <th className="px-4 py-2.5 text-center">
                      {selectedTab?.name?.split(" ")[0] || "Team"}
                    </th>
                    <th className="px-4 py-2.5 text-center">
                      {otherTab?.name?.split(" ")[0] || "Opponent"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-slate-700">Corner Kicks (CK)</td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">{setPieces.our?.corners || 0}</td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">{setPieces.opp?.corners || 0}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-slate-700">Fouls Committed (FLS)</td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">{setPieces.our?.fouls || 0}</td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">{setPieces.opp?.fouls || 0}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-slate-700">Offsides (OFF)</td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">{setPieces.our?.offsides || 0}</td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">{setPieces.opp?.offsides || 0}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-semibold text-slate-700">
                      Penalty Kicks — Made / Att (Reg &amp; OT)
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">
                      {setPieces.our?.pkMade || 0} / {setPieces.our?.pkAttempts || 0}
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono font-bold">
                      {setPieces.opp?.pkMade || 0} / {setPieces.opp?.pkAttempts || 0}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Match Timeline (only show full labels for coach/manager; hide full last names in public mode) */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Match Highlights &amp; Events
                </h3>
              </div>
              <div className="p-4 space-y-2 max-h-64 overflow-y-auto text-xs">
                {!sheet.events?.length && (
                  <p className="text-slate-400 text-center py-6">No timestamped events logged.</p>
                )}
                {(sheet.events || []).map((ev) => {
                  const ps = ev.playerId ? sheet.playerStats?.[ev.playerId] : null;
                  const rosterPlayer = !effectivePublicOnly && ev.playerId ? playersById[ev.playerId] : null;
                  const safeLabel =
                    effectivePublicOnly && ps
                      ? `#${ps.jerseyNumber} ${formatPlayerName(ps.firstName, ps.lastName, true)}`
                      : effectivePublicOnly && ev.type === "sub"
                      ? "Team Substitution"
                      : !effectivePublicOnly && rosterPlayer
                      ? `#${rosterPlayer.jerseyNumber || ps?.jerseyNumber || ""} ${formatPlayerName(
                          rosterPlayer.firstName,
                          rosterPlayer.lastName,
                          false
                        )}`
                      : ev.playerLabel;
                  return (
                    <div
                      key={ev.id}
                      className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-mono font-extrabold text-emerald-800 mr-2">
                          {ev.minute}&apos;
                        </span>
                        <span className="font-bold text-slate-900">{safeLabel}</span>
                        {!effectivePublicOnly && ev.detail && (
                          <span className="text-slate-500 ml-1.5">· {ev.detail}</span>
                        )}
                      </div>
                      <span className="uppercase text-[10px] font-bold text-slate-400">
                        {ev.type}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
