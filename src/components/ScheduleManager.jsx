import { useMemo, useState } from "react";
import { formatDivisionLabel } from "../lib/constants";
import { createMatch, deleteMatch, updateMatch } from "../lib/dataStore";
import { computeFinalFromHalves } from "../lib/statsUtils";

export default function ScheduleManager({
  userProfile,
  league,
  schools = [],
  matches = [],
  activeSchoolId,
  activeDivision,
  onSelectDivision,
  allowedDivisions = ["boys"],
  isAdmin = false,
  isManager = false,
  onLaunchLivePitch,
  onOpenBoxScore,
}) {
  const canSwitchDivisions = isAdmin || allowedDivisions.length > 1;
  const currentSeason = league?.currentSeason || "2026-27";

  const [showAddForm, setShowAddForm] = useState(false);
  const [filterScope, setFilterScope] = useState(isAdmin ? "all" : "team");

  // New Match Form
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("15:30");
  const [fieldLocation, setFieldLocation] = useState("");
  const [isHome, setIsHome] = useState(true);
  const [opponentType, setOpponentType] = useState("league"); // "league" | "custom"
  const [opponentSchoolId, setOpponentSchoolId] = useState("");
  const [customOpponentName, setCustomOpponentName] = useState("");
  const [homeSchoolOverride, setHomeSchoolOverride] = useState(activeSchoolId || schools[0]?.id || "");
  const [isLeagueGame, setIsLeagueGame] = useState(true);
  const [isPostSeason, setIsPostSeason] = useState(false);
  const [halfLengthMin, setHalfLengthMin] = useState(league?.defaultHalfLengthMin || 30);
  const [otLengthMin, setOtLengthMin] = useState(league?.defaultOtLengthMin || 10);
  const [playersOnField, setPlayersOnField] = useState(league?.defaultPlayersOnField || 11);

  // Quick Score Report Modal
  const [scoreModalMatch, setScoreModalMatch] = useState(null);
  const [scoreDraft, setScoreDraft] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");

  const schoolsMap = useMemo(() => {
    const m = {};
    schools.forEach((s) => {
      m[s.id] = s;
    });
    return m;
  }, [schools]);

  const filteredMatches = useMemo(() => {
    return matches
      .filter((m) => m.division === activeDivision)
      .filter((m) => {
        if (filterScope === "all" || !activeSchoolId) return true;
        return m.homeSchoolId === activeSchoolId || m.awaySchoolId === activeSchoolId;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [matches, activeDivision, filterScope, activeSchoolId]);

  function openScoreModal(match) {
    setScoreModalMatch(match);
    setScoreDraft({
      homeH1: match.scores?.home?.h1 ?? 0,
      homeH2: match.scores?.home?.h2 ?? 0,
      homeOt: match.scores?.home?.ot ?? 0,
      awayH1: match.scores?.away?.h1 ?? 0,
      awayH2: match.scores?.away?.h2 ?? 0,
      awayOt: match.scores?.away?.ot ?? 0,
      wentToOvertime: Boolean(match.wentToOvertime),
      wentToPenalties: Boolean(match.wentToPenalties),
      pkHome: match.penaltyShootout?.home ?? 0,
      pkAway: match.penaltyShootout?.away ?? 0,
      pkWinner: match.penaltyShootout?.winner || "",
      status: match.status || "final",
    });
  }

  async function handleSaveQuickScore(e) {
    e.preventDefault();
    if (!scoreModalMatch || !scoreDraft) return;

    const home = {
      h1: Number(scoreDraft.homeH1) || 0,
      h2: Number(scoreDraft.homeH2) || 0,
      ot: scoreDraft.wentToOvertime ? Number(scoreDraft.homeOt) || 0 : 0,
    };
    home.final = computeFinalFromHalves(home);

    const away = {
      h1: Number(scoreDraft.awayH1) || 0,
      h2: Number(scoreDraft.awayH2) || 0,
      ot: scoreDraft.wentToOvertime ? Number(scoreDraft.awayOt) || 0 : 0,
    };
    away.final = computeFinalFromHalves(away);

    let pkWinner = scoreDraft.pkWinner;
    if (scoreDraft.wentToPenalties && !pkWinner) {
      if (Number(scoreDraft.pkHome) > Number(scoreDraft.pkAway)) pkWinner = "home";
      else if (Number(scoreDraft.pkAway) > Number(scoreDraft.pkHome)) pkWinner = "away";
    }

    await updateMatch(scoreModalMatch.id, {
      scores: { home, away },
      wentToOvertime: Boolean(scoreDraft.wentToOvertime),
      wentToPenalties: Boolean(scoreDraft.wentToPenalties),
      penaltyShootout: scoreDraft.wentToPenalties
        ? {
            home: Number(scoreDraft.pkHome) || 0,
            away: Number(scoreDraft.pkAway) || 0,
            winner: pkWinner || "",
          }
        : { home: 0, away: 0, winner: "" },
      status: scoreDraft.status,
    });

    setScoreModalMatch(null);
    setScoreDraft(null);
    setStatusMsg("Match score reported and standings updated!");
    setTimeout(() => setStatusMsg(""), 3500);
  }

  async function handleCreateMatch(e) {
    e.preventDefault();
    const mySchoolId = isAdmin ? homeSchoolOverride || activeSchoolId : activeSchoolId;
    const mySchool = schoolsMap[mySchoolId];
    if (!mySchool) return;

    let oppId = "";
    let oppName = "";
    if (opponentType === "league") {
      const opp = schoolsMap[opponentSchoolId];
      if (!opp) return;
      oppId = opp.id;
      oppName = opp.name;
    } else {
      oppName = customOpponentName.trim();
      if (!oppName) return;
    }

    const homeSchoolId = isHome ? mySchool.id : oppId;
    const homeTeamName = isHome ? mySchool.name : oppName;
    const awaySchoolId = isHome ? oppId : mySchool.id;
    const awayTeamName = isHome ? oppName : mySchool.name;

    await createMatch({
      season: currentSeason,
      division: activeDivision,
      date,
      time,
      fieldLocation: fieldLocation.trim() || `${homeTeamName} Field`,
      homeSchoolId,
      homeTeamName,
      awaySchoolId,
      awayTeamName,
      isLeagueGame: opponentType === "league" ? isLeagueGame : false,
      isPostSeason,
      halfLengthMin: Number(halfLengthMin) || 30,
      otLengthMin: Number(otLengthMin) || 10,
      playersOnField: Number(playersOnField) || 11,
      status: "scheduled",
      createdBy: userProfile?.id || "",
    });

    setShowAddForm(false);
    setCustomOpponentName("");
    setFieldLocation("");
    setStatusMsg("Game added to schedule!");
    setTimeout(() => setStatusMsg(""), 3500);
  }

  const selectableOpponents = schools.filter(
    (s) => s.id !== (isAdmin ? homeSchoolOverride || activeSchoolId : activeSchoolId)
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
      {/* Header Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            📅 {formatDivisionLabel(activeDivision)} Schedule &amp; Score Reporting
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Set half lengths, post-season OT/PK options, report scores directly, or launch the live soccer field stat tracker.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canSwitchDivisions && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              {["boys", "girls"].map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => onSelectDivision?.(div)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    activeDivision === div
                      ? "bg-emerald-700 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {formatDivisionLabel(div)}
                </button>
              ))}
            </div>
          )}

          {activeSchoolId && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFilterScope("team")}
                className={`px-3 py-1.5 rounded-lg ${
                  filterScope === "team" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                }`}
              >
                My Team
              </button>
              <button
                type="button"
                onClick={() => setFilterScope("all")}
                className={`px-3 py-1.5 rounded-lg ${
                  filterScope === "all" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                }`}
              >
                All League
              </button>
            </div>
          )}

          {!isManager && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold shadow-xs"
            >
              {showAddForm ? "Close Form" : "+ Add Game"}
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          ✓ {statusMsg}
        </div>
      )}

      {/* Add Game Form */}
      {showAddForm && !isManager && (
        <form
          onSubmit={handleCreateMatch}
          className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h3 className="text-base font-extrabold text-slate-900">
            Schedule New {formatDivisionLabel(activeDivision)} Game
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {isAdmin && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Primary School</label>
                <select
                  value={homeSchoolOverride}
                  onChange={(e) => setHomeSchoolOverride(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Game Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Kickoff Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Field Location</label>
              <input
                type="text"
                value={fieldLocation}
                onChange={(e) => setFieldLocation(e.target.value)}
                placeholder="e.g. North Grass Field"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Home or Away</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsHome(true)}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    isHome
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-white text-slate-700 border-slate-300"
                  }`}
                >
                  Home Game
                </button>
                <button
                  type="button"
                  onClick={() => setIsHome(false)}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    !isHome
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-white text-slate-700 border-slate-300"
                  }`}
                >
                  Away Game
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Opponent Type</label>
              <select
                value={opponentType}
                onChange={(e) => {
                  setOpponentType(e.target.value);
                  if (e.target.value === "custom") setIsLeagueGame(false);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="league">District / League School</option>
                <option value="custom">Non-League / Outside Opponent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Opponent</label>
              {opponentType === "league" ? (
                <select
                  required
                  value={opponentSchoolId}
                  onChange={(e) => setOpponentSchoolId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select school...</option>
                  {selectableOpponents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={customOpponentName}
                  onChange={(e) => setCustomOpponentName(e.target.value)}
                  placeholder="Enter opponent school name"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 items-end pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Half Length (min)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={halfLengthMin}
                onChange={(e) => setHalfLengthMin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">OT Period (min)</label>
              <input
                type="number"
                min={5}
                max={30}
                value={otLengthMin}
                onChange={(e) => setOtLengthMin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Players on Field</label>
              <select
                value={playersOnField}
                onChange={(e) => setPlayersOnField(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
              >
                <option value={11}>11v11 (Standard)</option>
                <option value={9}>9v9</option>
                <option value={7}>7v7</option>
                <option value={8}>8v8</option>
                <option value={10}>10v10</option>
                <option value={6}>6v6</option>
              </select>
            </div>
            <div className="space-y-1.5 text-xs font-semibold text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isLeagueGame}
                  disabled={opponentType === "custom"}
                  onChange={(e) => setIsLeagueGame(e.target.checked)}
                />
                League Game
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPostSeason}
                  onChange={(e) => setIsPostSeason(e.target.checked)}
                />
                Post-Season (OT / PKs)
              </label>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 px-4 text-sm"
            >
              Save to Schedule
            </button>
          </div>
        </form>
      )}

      {/* Match List */}
      <div className="space-y-3">
        {filteredMatches.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-400">
            No {formatDivisionLabel(activeDivision)} games scheduled yet.
          </div>
        )}

        {filteredMatches.map((m) => {
          const homeFinal = m.scores?.home?.final ?? computeFinalFromHalves(m.scores?.home);
          const awayFinal = m.scores?.away?.final ?? computeFinalFromHalves(m.scores?.away);
          const involvesMySchool =
            !activeSchoolId ||
            isAdmin ||
            m.homeSchoolId === activeSchoolId ||
            m.awaySchoolId === activeSchoolId;

          const homeColor = schoolsMap[m.homeSchoolId]?.primaryColor || "#334155";
          const awayColor = schoolsMap[m.awaySchoolId]?.primaryColor || "#475569";

          return (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs hover:border-slate-300 transition"
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                {/* Match Metadata & Scoreline */}
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-800">
                      {m.date} {m.time ? `· ${m.time}` : ""}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold uppercase text-[10px] ${
                        m.status === "final"
                          ? "bg-slate-900 text-white"
                          : m.status === "live"
                          ? "bg-red-600 text-white animate-pulse"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {m.status === "final" ? "Final" : m.status === "live" ? "● Live" : "Scheduled"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold text-[11px] ${
                        m.isPostSeason
                          ? "bg-amber-100 text-amber-900"
                          : m.isLeagueGame
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {m.isPostSeason ? "🏆 Post-Season" : m.isLeagueGame ? "League" : "Non-League"}
                    </span>
                    <span className="text-slate-500">
                      {m.halfLengthMin || 30}m halves · {m.playersOnField || 11}v{m.playersOnField || 11}
                    </span>
                    {m.fieldLocation && (
                      <span className="text-slate-500">📍 {m.fieldLocation}</span>
                    )}
                  </div>

                  {/* Teams & Scores */}
                  <div className="flex flex-wrap items-center gap-3 text-base sm:text-lg font-extrabold text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: homeColor }} />
                      {m.homeTeamName}
                      <span className="text-[10px] font-bold uppercase text-slate-400">(H)</span>
                    </span>

                    <span className="rounded-xl bg-slate-100 px-3 py-1 font-mono text-base font-black text-slate-900">
                      {m.status === "scheduled" ? "vs" : `${homeFinal} — ${awayFinal}`}
                    </span>

                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: awayColor }} />
                      {m.awayTeamName}
                      <span className="text-[10px] font-bold uppercase text-slate-400">(A)</span>
                    </span>
                  </div>

                  {/* Period Breakdown + Post-OT Penalty Shootout Note */}
                  {m.status !== "scheduled" && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>
                        1st: <strong>{m.scores?.home?.h1 ?? 0}-{m.scores?.away?.h1 ?? 0}</strong>
                      </span>
                      <span>
                        2nd: <strong>{m.scores?.home?.h2 ?? 0}-{m.scores?.away?.h2 ?? 0}</strong>
                      </span>
                      {m.wentToOvertime && (
                        <span>
                          OT: <strong>{m.scores?.home?.ot ?? 0}-{m.scores?.away?.ot ?? 0}</strong>
                        </span>
                      )}
                      {m.wentToPenalties && (
                        <span className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 font-semibold text-amber-900">
                          PK Shootout: {m.penaltyShootout?.home ?? 0}-{m.penaltyShootout?.away ?? 0} (
                          {m.penaltyShootout?.winner === "home"
                            ? m.homeTeamName
                            : m.penaltyShootout?.winner === "away"
                            ? m.awayTeamName
                            : "Winner TBD"}{" "}
                          advances · Official CIF result: Tie)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {involvesMySchool && (
                    <button
                      type="button"
                      onClick={() => onLaunchLivePitch?.(m)}
                      className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 text-xs font-bold shadow-xs"
                    >
                      ⚽ Live Pitch Tracker
                    </button>
                  )}

                  {involvesMySchool && !isManager && (
                    <button
                      type="button"
                      onClick={() => openScoreModal(m)}
                      className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3.5 py-2 text-xs font-bold"
                    >
                      📝 Report Score
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenBoxScore?.(m)}
                    className="rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 px-3.5 py-2 text-xs font-bold"
                  >
                    📊 Box Score
                  </button>

                  {!isManager && involvesMySchool && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Delete match ${m.homeTeamName} vs ${m.awayTeamName}?`)) {
                          deleteMatch(m.id);
                        }
                      }}
                      className="rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Score Report Modal */}
      {scoreModalMatch && scoreDraft && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveQuickScore}
            className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden"
          >
            <div className="bg-emerald-900 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-200">Quick Score Report</p>
                <h3 className="text-base font-bold">
                  {scoreModalMatch.homeTeamName} vs {scoreModalMatch.awayTeamName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScoreModalMatch(null)}
                className="text-white/80 hover:text-white text-xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs font-bold uppercase text-slate-500 border-b border-slate-200">
                      <th className="py-2 text-left">Team</th>
                      <th className="py-2 text-center w-20">1st Half</th>
                      <th className="py-2 text-center w-20">2nd Half</th>
                      {scoreDraft.wentToOvertime && <th className="py-2 text-center w-20">OT</th>}
                      <th className="py-2 text-center w-16">Final</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 font-bold text-slate-900">
                        {scoreModalMatch.homeTeamName} (H)
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min={0}
                          value={scoreDraft.homeH1}
                          onChange={(e) => setScoreDraft({ ...scoreDraft, homeH1: e.target.value })}
                          className="w-full text-center rounded-lg border border-slate-300 py-1.5 font-bold"
                        />
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min={0}
                          value={scoreDraft.homeH2}
                          onChange={(e) => setScoreDraft({ ...scoreDraft, homeH2: e.target.value })}
                          className="w-full text-center rounded-lg border border-slate-300 py-1.5 font-bold"
                        />
                      </td>
                      {scoreDraft.wentToOvertime && (
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            min={0}
                            value={scoreDraft.homeOt}
                            onChange={(e) => setScoreDraft({ ...scoreDraft, homeOt: e.target.value })}
                            className="w-full text-center rounded-lg border border-slate-300 py-1.5 font-bold"
                          />
                        </td>
                      )}
                      <td className="py-2 text-center font-black text-lg text-emerald-800">
                        {(Number(scoreDraft.homeH1) || 0) +
                          (Number(scoreDraft.homeH2) || 0) +
                          (scoreDraft.wentToOvertime ? Number(scoreDraft.homeOt) || 0 : 0)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-bold text-slate-900">
                        {scoreModalMatch.awayTeamName} (A)
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min={0}
                          value={scoreDraft.awayH1}
                          onChange={(e) => setScoreDraft({ ...scoreDraft, awayH1: e.target.value })}
                          className="w-full text-center rounded-lg border border-slate-300 py-1.5 font-bold"
                        />
                      </td>
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min={0}
                          value={scoreDraft.awayH2}
                          onChange={(e) => setScoreDraft({ ...scoreDraft, awayH2: e.target.value })}
                          className="w-full text-center rounded-lg border border-slate-300 py-1.5 font-bold"
                        />
                      </td>
                      {scoreDraft.wentToOvertime && (
                        <td className="py-2 px-1">
                          <input
                            type="number"
                            min={0}
                            value={scoreDraft.awayOt}
                            onChange={(e) => setScoreDraft({ ...scoreDraft, awayOt: e.target.value })}
                            className="w-full text-center rounded-lg border border-slate-300 py-1.5 font-bold"
                          />
                        </td>
                      )}
                      <td className="py-2 text-center font-black text-lg text-emerald-800">
                        {(Number(scoreDraft.awayH1) || 0) +
                          (Number(scoreDraft.awayH2) || 0) +
                          (scoreDraft.wentToOvertime ? Number(scoreDraft.awayOt) || 0 : 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scoreDraft.wentToOvertime}
                    onChange={(e) =>
                      setScoreDraft({ ...scoreDraft, wentToOvertime: e.target.checked })
                    }
                  />
                  Went to Overtime
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scoreDraft.wentToPenalties}
                    onChange={(e) =>
                      setScoreDraft({ ...scoreDraft, wentToPenalties: e.target.checked })
                    }
                  />
                  Post-OT Penalty Shootout
                </label>
              </div>

              {scoreDraft.wentToPenalties && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-3 text-xs">
                  <p className="font-bold text-amber-950">
                    Post-OT Penalty Shootout (CIF Note: Official match result remains a Tie; shootout winner recorded separately)
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-bold text-amber-900 mb-1">Home PKs</label>
                      <input
                        type="number"
                        min={0}
                        value={scoreDraft.pkHome}
                        onChange={(e) => setScoreDraft({ ...scoreDraft, pkHome: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 font-bold text-center"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-amber-900 mb-1">Away PKs</label>
                      <input
                        type="number"
                        min={0}
                        value={scoreDraft.pkAway}
                        onChange={(e) => setScoreDraft({ ...scoreDraft, pkAway: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 font-bold text-center"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-amber-900 mb-1">Shootout Winner</label>
                      <select
                        value={scoreDraft.pkWinner}
                        onChange={(e) => setScoreDraft({ ...scoreDraft, pkWinner: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 font-bold"
                      >
                        <option value="">Auto</option>
                        <option value="home">Home</option>
                        <option value="away">Away</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <span>Status:</span>
                  <select
                    value={scoreDraft.status}
                    onChange={(e) => setScoreDraft({ ...scoreDraft, status: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="final">Final</option>
                    <option value="live">In Progress (Live)</option>
                    <option value="scheduled">Scheduled</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScoreModalMatch(null)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-xs font-bold"
                  >
                    Save Score
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
