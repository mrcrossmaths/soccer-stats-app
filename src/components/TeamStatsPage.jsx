import { useMemo, useState } from "react";
import {
  formatDivisionLabel,
  formatGradeLabel,
  formatPlayerName,
} from "../lib/constants";
import {
  computeFinalFromHalves,
  computeRecords,
  computeTeamSeasonStats,
} from "../lib/statsUtils";

export default function TeamStatsPage({
  schoolId,
  division = "boys",
  schools = [],
  players = [],
  matches = [],
  league,
  publicOnly = true,
  canSwitchDivision = true,
  onChangeSchool,
  onChangeDivision,
  onBackToStandings,
  onOpenBoxScore,
}) {
  const school = schools.find((s) => s.id === schoolId) || schools[0] || null;
  const effectiveSchoolId = school?.id || "";
  const [selectedSeason, setSelectedSeason] = useState(league?.currentSeason || "");
  const [subTab, setSubTab] = useState("stats"); // "stats" | "records" | "games"

  const regMin = (Number(league?.defaultHalfLengthMin) || 30) * 2;

  const stats = useMemo(() => {
    if (!effectiveSchoolId) return null;
    return computeTeamSeasonStats({
      schoolId: effectiveSchoolId,
      division,
      season: selectedSeason,
      players,
      matches,
      regulationMinutes: regMin,
    });
  }, [effectiveSchoolId, division, selectedSeason, players, matches, regMin]);

  const teamRecords = useMemo(() => {
    if (!effectiveSchoolId) return null;
    return computeRecords({
      schools,
      players,
      matches,
      division,
      season: "", // All-time team records across seasons!
      schoolId: effectiveSchoolId,
      publicOnly,
      regulationMinutes: regMin,
    });
  }, [schools, players, matches, division, effectiveSchoolId, publicOnly, regMin]);

  if (!school || !stats) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 text-center text-slate-500">
        Select a school to view team stats.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Branded Team Header */}
      <div
        className="rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        style={{ backgroundColor: school.primaryColor || "#14532d" }}
      >
        <div className="flex items-center gap-4">
          {school.logoUrl ? (
            <img
              src={school.logoUrl}
              alt={school.name}
              className="h-14 w-14 rounded-xl bg-white p-1 object-contain"
            />
          ) : (
            <div className="h-14 w-14 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center font-black text-xl">
              {school.initials || school.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            {onBackToStandings && (
              <button
                type="button"
                onClick={onBackToStandings}
                className="text-xs font-bold text-white/80 hover:text-white underline mb-1 block"
              >
                ← Back to League Standings
              </button>
            )}
            <h2 className="text-xl sm:text-2xl font-extrabold">
              {school.name} — {formatDivisionLabel(division)} Soccer
            </h2>
            <p className="text-xs text-white/80 mt-0.5">
              {school.mascot ? `${school.mascot} · ` : ""}
              Record: {stats.teamTotals.w}-{stats.teamTotals.l}-{stats.teamTotals.t}
              {stats.teamTotals.pkWins > 0 ? ` (${stats.teamTotals.pkWins} PK adv)` : ""} ·{" "}
              {publicOnly ? "Public View (First Name + Last Initial)" : "Coach View (Full Player Names)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onChangeSchool && schools.length > 1 && (
            <select
              value={effectiveSchoolId}
              onChange={(e) => onChangeSchool(e.target.value)}
              className="rounded-xl bg-white/15 border border-white/30 px-3 py-1.5 text-xs font-bold text-white"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id} className="text-slate-900">
                  {s.name}
                </option>
              ))}
            </select>
          )}
          {canSwitchDivision && onChangeDivision && (
            <div className="inline-flex rounded-xl bg-black/20 p-1">
              {["boys", "girls"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeDivision(d)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    division === d ? "bg-white text-slate-900" : "text-white/85 hover:text-white"
                  }`}
                >
                  {formatDivisionLabel(d)}
                </button>
              ))}
            </div>
          )}
          {league?.availableSeasons?.length > 1 && (
            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="rounded-xl bg-white/15 border border-white/30 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              <option value="" className="text-slate-900">All Seasons</option>
              {league.availableSeasons.map((s) => (
                <option key={s} value={s} className="text-slate-900">
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Team KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Record (W-L-T)", val: `${stats.teamTotals.w}-${stats.teamTotals.l}-${stats.teamTotals.t}` },
          { label: "Goals For", val: stats.teamTotals.gf },
          { label: "Goals Against", val: stats.teamTotals.ga },
          { label: "Shots / SOG", val: `${stats.teamTotals.shots} / ${stats.teamTotals.shotsOnGoal}` },
          { label: "GK Saves", val: stats.teamTotals.saves },
          { label: "Corners / Fouls", val: `${stats.teamTotals.corners} / ${stats.teamTotals.fouls}` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="text-[11px] font-bold uppercase text-slate-400">{kpi.label}</div>
            <div className="mt-1 text-xl font-black text-slate-900 font-mono">{kpi.val}</div>
          </div>
        ))}
      </div>

      {/* Sub-Tabs: Season Stats | Team Records | Match Log */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-bold">
        {[
          { id: "stats", label: "📊 Player & GK Stats" },
          { id: "records", label: "⚡ Team Records" },
          { id: "games", label: `📅 Matches (${stats.matches.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-lg transition ${
              subTab === t.id ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: FIELD PLAYERS & GOALKEEPERS */}
      {subTab === "stats" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-extrabold text-slate-900">
                Field Player Season Leaders
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 bg-slate-50/50">
                    <th className="px-3 py-2.5 text-left">#</th>
                    <th className="px-3 py-2.5 text-left">Player</th>
                    {!publicOnly && <th className="px-2 py-2.5 text-center">Grade</th>}
                    <th className="px-2 py-2.5 text-center">GP</th>
                    {!publicOnly && <th className="px-2 py-2.5 text-center">Min</th>}
                    <th className="px-2 py-2.5 text-center">G</th>
                    <th className="px-2 py-2.5 text-center">A</th>
                    <th className="px-2 py-2.5 text-center">PTS</th>
                    <th className="px-2 py-2.5 text-center">SH</th>
                    <th className="px-2 py-2.5 text-center">SOG</th>
                    <th className="px-2 py-2.5 text-center">STL</th>
                    <th className="px-2 py-2.5 text-center">YC</th>
                    <th className="px-2 py-2.5 text-center">RC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.fieldPlayers.map((p) => (
                    <tr key={p.playerId} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono font-bold text-slate-600">{p.jerseyNumber}</td>
                      <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">
                        {formatPlayerName(p.firstName, p.lastName, publicOnly)}
                      </td>
                      {!publicOnly && (
                        <td className="px-2 py-2 text-center text-slate-500">
                          {formatGradeLabel(p.grade) || "—"}
                        </td>
                      )}
                      <td className="px-2 py-2 text-center font-mono">{p.gp}</td>
                      {!publicOnly && (
                        <td className="px-2 py-2 text-center font-mono">{p.fieldMinutes + p.gkMinutes}</td>
                      )}
                      <td className="px-2 py-2 text-center font-mono font-black text-emerald-700">{p.goals}</td>
                      <td className="px-2 py-2 text-center font-mono font-bold text-sky-700">{p.assists}</td>
                      <td className="px-2 py-2 text-center font-mono font-extrabold text-slate-900">{p.points}</td>
                      <td className="px-2 py-2 text-center font-mono">{p.shots}</td>
                      <td className="px-2 py-2 text-center font-mono">{p.shotsOnGoal}</td>
                      <td className="px-2 py-2 text-center font-mono">{p.steals}</td>
                      <td className="px-2 py-2 text-center font-mono">{p.yellowCards}</td>
                      <td className="px-2 py-2 text-center font-mono">{p.redCards}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-amber-50/70 border-b border-amber-200">
              <h3 className="text-sm font-extrabold text-amber-950">Goalkeeper Season Stats</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="px-3 py-2.5 text-left">#</th>
                    <th className="px-3 py-2.5 text-left">Keeper</th>
                    {!publicOnly && <th className="px-2 py-2.5 text-center">Grade</th>}
                    {!publicOnly && <th className="px-2 py-2.5 text-center">GK Min</th>}
                    <th className="px-2 py-2.5 text-center">Saves</th>
                    <th className="px-2 py-2.5 text-center">GA</th>
                    <th className="px-2 py-2.5 text-center">SV%</th>
                    <th className="px-2 py-2.5 text-center">GAA</th>
                    <th className="px-2 py-2.5 text-center">Shutouts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.goalkeepers.length === 0 && (
                    <tr>
                      <td colSpan={publicOnly ? 7 : 9} className="px-4 py-6 text-center text-slate-400">
                        No goalkeeper stats logged yet.
                      </td>
                    </tr>
                  )}
                  {stats.goalkeepers.map((k) => (
                    <tr key={k.playerId}>
                      <td className="px-3 py-2.5 font-mono font-bold text-amber-800">{k.jerseyNumber}</td>
                      <td className="px-3 py-2.5 font-bold text-slate-900">
                        {formatPlayerName(k.firstName, k.lastName, publicOnly)}
                      </td>
                      {!publicOnly && (
                        <td className="px-2 py-2.5 text-center text-slate-500">
                          {formatGradeLabel(k.grade) || "—"}
                        </td>
                      )}
                      {!publicOnly && (
                        <td className="px-2 py-2.5 text-center font-mono">{k.gkMinutes}</td>
                      )}
                      <td className="px-2 py-2.5 text-center font-mono font-black text-emerald-700">{k.saves}</td>
                      <td className="px-2 py-2.5 text-center font-mono text-rose-700">{k.goalsAllowed}</td>
                      <td className="px-2 py-2.5 text-center font-mono">{k.savePct}</td>
                      <td className="px-2 py-2.5 text-center font-mono font-bold">{k.gaa}</td>
                      <td className="px-2 py-2.5 text-center font-mono font-bold text-emerald-800">
                        {k.shutouts}
                        {k.sharedShutouts > 0 ? ` (+${k.sharedShutouts} sh)` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: TEAM RECORDS (Full names + grade for coaches, First L. only for public) */}
      {subTab === "records" && teamRecords && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { title: "⚽ Season Goals Record", rows: teamRecords.season.goals, val: (r) => r.goals },
            { title: "🅰️ Season Assists Record", rows: teamRecords.season.assists, val: (r) => r.assists },
            { title: "🔥 Season Points (2G+A)", rows: teamRecords.season.points, val: (r) => r.points },
            { title: "🛡️ Season Steals / Tackles", rows: teamRecords.season.steals, val: (r) => r.steals },
            { title: "🧤 Season Goalkeeper Saves", rows: teamRecords.season.saves, val: (r) => r.saves },
            { title: "🎯 Single-Game Goals Record", rows: teamRecords.singleGame.goals, val: (r) => r.goals, isGame: true },
          ].map((card) => (
            <div key={card.title} className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-extrabold text-xs uppercase text-slate-700">
                {card.title}
              </div>
              <div className="divide-y divide-slate-100">
                {card.rows.length === 0 && (
                  <p className="px-4 py-6 text-xs text-center text-slate-400">No records recorded yet.</p>
                )}
                {card.rows.slice(0, 5).map((r, i) => (
                  <div key={`${r.playerId}_${i}`} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-black text-slate-400 mr-2">#{i + 1}</span>
                      <span className="font-bold text-slate-900">{r.displayName}</span>
                      {!publicOnly && r.grade && (
                        <span className="text-slate-500 ml-1.5">({formatGradeLabel(r.grade)})</span>
                      )}
                      {card.isGame && (
                        <div className="text-[11px] text-slate-400 pl-6">
                          vs {r.opponent} · {r.matchDate}
                        </div>
                      )}
                    </div>
                    <span className="font-mono font-black text-base text-emerald-700">
                      {card.val(r)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SUB-TAB 3: MATCH LOG */}
      {subTab === "games" && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs divide-y divide-slate-100">
          {stats.matches.map((m) => {
            const hFinal = m.scores?.home?.final ?? computeFinalFromHalves(m.scores?.home);
            const aFinal = m.scores?.away?.final ?? computeFinalFromHalves(m.scores?.away);
            return (
              <div key={m.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    {m.date} · {m.isPostSeason ? "Post-Season" : m.isLeagueGame ? "League" : "Non-League"} · {m.status.toUpperCase()}
                  </div>
                  <div className="font-extrabold text-sm text-slate-900 mt-0.5">
                    {m.homeTeamName} {m.status === "scheduled" ? "vs" : `${hFinal} - ${aFinal}`}{" "}
                    {m.awayTeamName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenBoxScore?.(m)}
                  className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  📊 Box Score
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
