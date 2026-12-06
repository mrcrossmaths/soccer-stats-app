import { useMemo, useState } from "react";
import { formatDivisionLabel } from "../lib/constants";
import { computeFinalFromHalves, computeLeagueStandings } from "../lib/statsUtils";

export default function PublicStandingsPage({
  league,
  schools = [],
  matches = [],
  division = "boys",
  onChangeDivision,
  onSelectTeam,
  onOpenBoxScore,
}) {
  const seasons = useMemo(() => {
    const set = new Set(league?.availableSeasons || []);
    if (league?.currentSeason) set.add(league.currentSeason);
    matches.forEach((m) => {
      if (m.season) set.add(String(m.season));
    });
    return Array.from(set).sort().reverse();
  }, [league, matches]);

  const [selectedSeason, setSelectedSeason] = useState(
    () => league?.currentSeason || seasons[0] || ""
  );

  const standings = useMemo(
    () =>
      computeLeagueStandings({
        schools,
        matches,
        division,
        season: selectedSeason,
        pointsForWin: league?.pointsForWin ?? 3,
        pointsForTie: league?.pointsForTie ?? 1,
        pointsForLoss: league?.pointsForLoss ?? 0,
      }),
    [schools, matches, division, selectedSeason, league]
  );

  const divisionMatches = useMemo(() => {
    return matches
      .filter((m) => m.division === division)
      .filter((m) => !selectedSeason || !m.season || String(m.season) === String(selectedSeason))
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [matches, division, selectedSeason]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Hero Banner & Division / Season Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            {league?.districtName || "District Athletics"}
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            🏆 {league?.leagueName || "District Soccer League"} Standings
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any school below to explore their full team stats, season leaders, and game logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            {["boys", "girls"].map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => onChangeDivision?.(div)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                  division === div
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {formatDivisionLabel(div)}
              </button>
            ))}
          </div>

          {seasons.length > 0 && (
            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800"
            >
              {seasons.map((s) => (
                <option key={s} value={s}>
                  Season {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Standings Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            {formatDivisionLabel(division)} League Standings ({selectedSeason})
          </h3>
          <span className="text-[11px] font-semibold text-slate-500">
            Points: Win = {league?.pointsForWin ?? 3} · Tie = {league?.pointsForTie ?? 1} · Loss ={" "}
            {league?.pointsForLoss ?? 0}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500 bg-slate-50/50">
                <th className="px-4 py-3 text-left w-12">Rk</th>
                <th className="px-4 py-3 text-left">School (Click for Team Stats)</th>
                <th className="px-3 py-3 text-center">GP</th>
                <th className="px-3 py-3 text-center">W</th>
                <th className="px-3 py-3 text-center">L</th>
                <th className="px-3 py-3 text-center">T</th>
                <th className="px-3 py-3 text-center">PTS</th>
                <th className="px-3 py-3 text-center">GF</th>
                <th className="px-3 py-3 text-center">GA</th>
                <th className="px-3 py-3 text-center">GD</th>
                <th className="px-3 py-3 text-center">Overall</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {standings.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                    No schools configured in this league yet.
                  </td>
                </tr>
              )}
              {standings.map((row, idx) => (
                <tr key={row.schoolId} className="hover:bg-emerald-50/40 transition">
                  <td className="px-4 py-3 font-black text-slate-400">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectTeam?.(row.schoolId, division)}
                      className="group flex items-center gap-3 text-left"
                    >
                      {row.logoUrl ? (
                        <img
                          src={row.logoUrl}
                          alt={row.schoolName}
                          className="h-9 w-9 rounded-lg object-contain border border-slate-200 bg-white p-0.5"
                        />
                      ) : (
                        <div
                          className="h-9 w-9 rounded-lg text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs"
                          style={{ backgroundColor: row.primaryColor }}
                        >
                          {row.initials || row.schoolName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="font-extrabold text-slate-900 group-hover:text-emerald-700 group-hover:underline">
                          {row.schoolName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.mascot ? `${row.mascot} · ` : ""}View Team Stats →
                        </div>
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-3 text-center font-mono text-slate-600">{row.leagueGp}</td>
                  <td className="px-3 py-3 text-center font-mono font-bold text-emerald-700">{row.leagueW}</td>
                  <td className="px-3 py-3 text-center font-mono text-rose-700">{row.leagueL}</td>
                  <td className="px-3 py-3 text-center font-mono text-slate-600">{row.leagueT}</td>
                  <td className="px-3 py-3 text-center font-mono text-base font-black text-slate-900">
                    {row.leaguePts}
                  </td>
                  <td className="px-3 py-3 text-center font-mono text-slate-700">{row.leagueGf}</td>
                  <td className="px-3 py-3 text-center font-mono text-slate-700">{row.leagueGa}</td>
                  <td
                    className={`px-3 py-3 text-center font-mono font-bold ${
                      row.leagueGd > 0
                        ? "text-emerald-700"
                        : row.leagueGd < 0
                        ? "text-rose-600"
                        : "text-slate-500"
                    }`}
                  >
                    {row.leagueGd > 0 ? `+${row.leagueGd}` : row.leagueGd}
                  </td>
                  <td className="px-3 py-3 text-center font-mono text-xs text-slate-600">
                    {row.overallW}-{row.overallL}-{row.overallT}
                    {row.pkWins > 0 && (
                      <span className="block text-[10px] text-amber-700 font-bold">
                        ({row.pkWins} PK adv)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Scores & Upcoming Schedule */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-extrabold text-slate-900">
            📅 {formatDivisionLabel(division)} Scores &amp; Schedule
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {divisionMatches.length === 0 && (
            <p className="px-5 py-8 text-center text-sm text-slate-400">
              No {formatDivisionLabel(division)} matches posted for {selectedSeason} yet.
            </p>
          )}
          {divisionMatches.map((m) => {
            const hFinal = m.scores?.home?.final ?? computeFinalFromHalves(m.scores?.home);
            const aFinal = m.scores?.away?.final ?? computeFinalFromHalves(m.scores?.away);
            return (
              <div
                key={m.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-slate-700">{m.date}</span>
                    {m.time && <span>{m.time}</span>}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        m.status === "final"
                          ? "bg-slate-900 text-white"
                          : m.status === "live"
                          ? "bg-red-600 text-white"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {m.status}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {m.isPostSeason ? "Post-Season" : m.isLeagueGame ? "League" : "Non-League"}
                    </span>
                    {m.fieldLocation && <span>📍 {m.fieldLocation}</span>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-sm sm:text-base font-extrabold text-slate-900">
                    <button
                      type="button"
                      disabled={!m.homeSchoolId}
                      onClick={() => m.homeSchoolId && onSelectTeam?.(m.homeSchoolId, division)}
                      className="hover:text-emerald-700 hover:underline disabled:no-underline"
                    >
                      {m.homeTeamName}
                    </button>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-mono text-sm font-black">
                      {m.status === "scheduled" ? "vs" : `${hFinal} — ${aFinal}`}
                    </span>
                    <button
                      type="button"
                      disabled={!m.awaySchoolId}
                      onClick={() => m.awaySchoolId && onSelectTeam?.(m.awaySchoolId, division)}
                      className="hover:text-emerald-700 hover:underline disabled:no-underline"
                    >
                      {m.awayTeamName}
                    </button>
                  </div>
                  {m.wentToPenalties && (
                    <p className="text-[11px] font-semibold text-amber-800">
                      Post-OT Shootout: {m.penaltyShootout?.home}-{m.penaltyShootout?.away} (
                      {m.penaltyShootout?.winner === "home" ? m.homeTeamName : m.awayTeamName} advances · CIF Official Tie)
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenBoxScore?.(m)}
                  className="self-start sm:self-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 shrink-0"
                >
                  📊 Box Score
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
