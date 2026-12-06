import { useMemo, useState } from "react";
import {
  GRADES,
  formatDivisionLabel,
  formatGradeLabel,
  getReadableAccentText,
} from "../lib/constants";
import { computeRecords } from "../lib/statsUtils";

export default function RecordsPage({
  schools = [],
  players = [],
  matches = [],
  league,
  division = "boys",
  onChangeDivision,
  publicOnly = true,
  defaultSchoolId = "ALL",
  onSelectTeam,
}) {
  const [scopeTab, setScopeTab] = useState("season"); // "season" | "singleGame"
  const [selectedSchoolId, setSelectedSchoolId] = useState(defaultSchoolId);
  const [selectedSeason, setSelectedSeason] = useState("ALL");
  const [selectedGrade, setSelectedGrade] = useState("ALL");

  const regMin = (Number(league?.defaultHalfLengthMin) || 30) * 2;

  const seasons = useMemo(() => {
    const set = new Set(league?.availableSeasons || []);
    if (league?.currentSeason) set.add(league.currentSeason);
    matches.forEach((m) => {
      if (m.season) set.add(String(m.season));
    });
    return Array.from(set).sort().reverse();
  }, [league, matches]);

  const records = useMemo(
    () =>
      computeRecords({
        schools,
        players,
        matches,
        division,
        season: selectedSeason === "ALL" ? "" : selectedSeason,
        schoolId: selectedSchoolId,
        gradeFilter: publicOnly ? "ALL" : selectedGrade,
        publicOnly,
        regulationMinutes: regMin,
      }),
    [schools, players, matches, division, selectedSeason, selectedSchoolId, selectedGrade, publicOnly, regMin]
  );

  const cards =
    scopeTab === "season"
      ? [
          { title: "⚽ Most Goals", subtitle: "Season Leaders", rows: records.season.goals, formatVal: (r) => r.goals },
          { title: "🅰️ Most Assists", subtitle: "Season Leaders", rows: records.season.assists, formatVal: (r) => r.assists },
          { title: "🔥 Total Points (2G + A)", subtitle: "Season Leaders", rows: records.season.points, formatVal: (r) => r.points },
          { title: "🎯 Shots on Goal (SOG)", subtitle: "Season Leaders", rows: records.season.shotsOnGoal, formatVal: (r) => r.shotsOnGoal },
          { title: "🛡️ Steals / Tackles", subtitle: "Season Leaders", rows: records.season.steals, formatVal: (r) => r.steals },
          { title: "🧤 Goalkeeper Saves", subtitle: "Season Leaders", rows: records.season.saves, formatVal: (r) => r.saves },
          { title: "🧱 Shutouts (SHO)", subtitle: "Solo + 0.5 Shared", rows: records.season.shutouts, formatVal: (r) => r.totalShutouts },
          { title: "⭐ Best Goals Against Avg", subtitle: publicOnly ? "Qualified Keepers" : "Min 30 GK min", rows: records.season.bestGaa, formatVal: (r) => r.gaaFormatted },
        ]
      : [
          { title: "⚽ Single-Game Goals", subtitle: "Best Individual Match", rows: records.singleGame.goals, formatVal: (r) => r.goals, isGame: true },
          { title: "🅰️ Single-Game Assists", subtitle: "Best Individual Match", rows: records.singleGame.assists, formatVal: (r) => r.assists, isGame: true },
          { title: "🎯 Single-Game Shots on Goal", subtitle: "Best Individual Match", rows: records.singleGame.shotsOnGoal, formatVal: (r) => r.shotsOnGoal, isGame: true },
          { title: "🛡️ Single-Game Steals / Tackles", subtitle: "Best Individual Match", rows: records.singleGame.steals, formatVal: (r) => r.steals, isGame: true },
          { title: "🧤 Single-Game GK Saves", subtitle: "Best Individual Match", rows: records.singleGame.saves, formatVal: (r) => r.saves, isGame: true },
        ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Header & Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              {league?.leagueName || "District Soccer League"}
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              ⚡ {formatDivisionLabel(division)} Soccer Records &amp; Stat Leaders
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {publicOnly
                ? "Public leaderboard displays First Name and Last Initial only."
                : "Coach view displays full player names across all league and team records."}
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 self-start">
            {["boys", "girls"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDivision?.(d)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition ${
                  division === d
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {formatDivisionLabel(d)}
              </button>
            ))}
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setScopeTab("season")}
              className={`px-3.5 py-1.5 rounded-lg ${
                scopeTab === "season" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Season Records
            </button>
            <button
              type="button"
              onClick={() => setScopeTab("singleGame")}
              className={`px-3.5 py-1.5 rounded-lg ${
                scopeTab === "singleGame" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              Single-Game Records
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={selectedSchoolId}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700"
            >
              <option value="ALL">All Schools (League)</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700"
            >
              <option value="ALL">All Seasons</option>
              {seasons.map((s) => (
                <option key={s} value={s}>
                  Season {s}
                </option>
              ))}
            </select>

            {!publicOnly && (
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700"
              >
                <option value="ALL">All Grades</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {formatGradeLabel(g)} Grade
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Record Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {cards.map((card) => (
          <div
            key={card.title}
            className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden"
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">{card.title}</h3>
              <span className="text-[11px] font-semibold text-slate-500">{card.subtitle}</span>
            </div>

            <div className="divide-y divide-slate-100">
              {card.rows.length === 0 && (
                <p className="px-4 py-8 text-xs text-center text-slate-400">
                  No qualifying stats recorded yet for these filters.
                </p>
              )}
              {card.rows.slice(0, 8).map((row, idx) => {
                const accent = getReadableAccentText(row.schoolColor);
                return (
                  <div
                    key={`${row.playerId}_${row.matchId || row.season}_${idx}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-6 text-center font-black text-sm shrink-0"
                        style={{ color: idx === 0 ? accent : "#94a3b8" }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {row.displayName}
                          {!publicOnly && (
                            <span className="text-xs font-semibold text-slate-500">
                              {" "}· {formatGradeLabel(row.grade) || "—"}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: row.schoolColor }}
                          />
                          <button
                            type="button"
                            onClick={() => onSelectTeam?.(row.schoolId, division)}
                            className="hover:underline hover:text-emerald-700 font-semibold truncate"
                          >
                            {row.schoolName}
                          </button>
                          {card.isGame && (
                            <span className="text-slate-400">
                              · vs {row.opponent} ({row.matchDate})
                            </span>
                          )}
                          {!card.isGame && row.season && (
                            <span className="text-slate-400">· {row.season}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="font-mono font-black text-lg shrink-0"
                      style={{ color: accent }}
                    >
                      {card.formatVal(row)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
