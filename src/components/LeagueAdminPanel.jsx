import { useEffect, useState } from "react";
import { TEAM_COLOR_PALETTE, formatDivisionLabel } from "../lib/constants";
import {
  adminScrubPublicMatchPii,
  createInvite,
  deleteFeedbackItem,
  deleteInvite,
  deleteSchool,
  recordInviteEmailLog,
  saveLeagueConfig,
  saveSchool,
  subscribeFeedback,
  subscribeInvites,
  subscribeUsers,
  updateFeedbackStatus,
  updateUserProfile,
} from "../lib/dataStore";
import {
  buildGmailInviteDraftUrl,
  checkResendEmailStatus,
  formatEmailLogTimestamp,
  getEmailStatusBadgeMeta,
  sendInviteEmail,
} from "../lib/inviteEmail";

export default function LeagueAdminPanel({
  currentUser,
  league,
  schools = [],
}) {
  const [users, setUsers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [feedback, setFeedback] = useState([]);

  // League settings draft
  const [leagueName, setLeagueName] = useState(league?.leagueName || "Menifee District Soccer League");
  const [districtName, setDistrictName] = useState(league?.districtName || "Menifee Union School District");
  const [currentSeason, setCurrentSeason] = useState(league?.currentSeason || "2026-27");
  const [defaultHalfLengthMin, setDefaultHalfLengthMin] = useState(league?.defaultHalfLengthMin || 30);
  const [defaultOtLengthMin, setDefaultOtLengthMin] = useState(league?.defaultOtLengthMin || 10);
  const [defaultPlayersOnField, setDefaultPlayersOnField] = useState(league?.defaultPlayersOnField || 11);

  // Add School form
  const [newSchoolName, setNewSchoolName] = useState("");
  const [newSchoolInitials, setNewSchoolInitials] = useState("");
  const [newSchoolMascot, setNewSchoolMascot] = useState("");
  const [newSchoolColor, setNewSchoolColor] = useState("#0D9488");

  // Invite form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("coach");
  const [inviteSchoolId, setInviteSchoolId] = useState("");
  const [inviteDivisions, setInviteDivisions] = useState(["boys"]);

  const [statusMsg, setStatusMsg] = useState("");
  const [gmailDraftUrl, setGmailDraftUrl] = useState("");
  const [checkingCode, setCheckingCode] = useState("");
  const [sendingCode, setSendingCode] = useState("");
  const [scrubbingPii, setScrubbingPii] = useState(false);
  const [feedbackFilter, setFeedbackFilter] = useState("open"); // "open" | "all" | "resolved"

  useEffect(() => {
    if (league) {
      setLeagueName(league.leagueName || "");
      setDistrictName(league.districtName || "");
      setCurrentSeason(league.currentSeason || "2026-27");
      setDefaultHalfLengthMin(league.defaultHalfLengthMin || 30);
      setDefaultOtLengthMin(league.defaultOtLengthMin || 10);
      setDefaultPlayersOnField(league.defaultPlayersOnField || 11);
    }
  }, [league]);

  useEffect(() => {
    const u1 = subscribeUsers(setUsers);
    const u2 = subscribeInvites("", setInvites);
    const u3 = subscribeFeedback(setFeedback);
    return () => {
      u1?.();
      u2?.();
      u3?.();
    };
  }, []);

  function flash(msg) {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(""), 4000);
  }

  async function handleSaveLeague(e) {
    e.preventDefault();
    const seasons = Array.from(
      new Set([...(league?.availableSeasons || []), currentSeason.trim()].filter(Boolean))
    );
    await saveLeagueConfig({
      leagueName: leagueName.trim(),
      districtName: districtName.trim(),
      currentSeason: currentSeason.trim(),
      availableSeasons: seasons,
      defaultHalfLengthMin: Number(defaultHalfLengthMin) || 30,
      defaultOtLengthMin: Number(defaultOtLengthMin) || 10,
      defaultPlayersOnField: Number(defaultPlayersOnField) || 11,
    });
    flash("League settings updated!");
  }

  async function handleAddSchool(e) {
    e.preventDefault();
    if (!newSchoolName.trim()) return;
    await saveSchool(null, {
      name: newSchoolName.trim(),
      initials: newSchoolInitials.trim().toUpperCase() || newSchoolName.trim().slice(0, 2).toUpperCase(),
      mascot: newSchoolMascot.trim(),
      primaryColor: newSchoolColor,
      logoUrl: "",
      currentSeason,
    });
    setNewSchoolName("");
    setNewSchoolInitials("");
    setNewSchoolMascot("");
    flash(`Added school ${newSchoolName.trim()} to the league!`);
  }

  function toggleInviteDivision(div) {
    setInviteDivisions((prev) =>
      prev.includes(div) ? (prev.length === 1 ? prev : prev.filter((d) => d !== div)) : [...prev, div]
    );
  }

  async function handleCreateAdminInvite(e) {
    e.preventDefault();
    const school = schools.find((s) => s.id === inviteSchoolId);
    const inv = await createInvite({
      email: inviteEmail,
      role: inviteRole,
      schoolId: inviteRole === "admin" ? "" : inviteSchoolId,
      schoolName: inviteRole === "admin" ? "" : school?.name || "",
      divisions: inviteRole === "admin" ? ["boys", "girls"] : inviteDivisions,
      createdBy: currentUser?.id || "",
    });
    const link = `${window.location.origin}/?invite=${inv.code}`;
    navigator.clipboard?.writeText(link).catch(() => {});

    setGmailDraftUrl("");
    if (inviteEmail.trim()) {
      setSendingCode(inv.code);
      try {
        const mailRes = await sendInviteEmail({
          to: inviteEmail.trim(),
          code: inv.code,
          role: inviteRole,
          schoolName: school?.name || "",
          leagueName: league?.leagueName || "District Soccer League",
          divisions: inviteDivisions,
          inviteUrl: link,
        });
        if (mailRes.emailLog) {
          await recordInviteEmailLog(inv.code, mailRes.emailLog);
        }
        if (mailRes.ok) {
          flash(
            `Invite ${inv.code} emailed via Resend (${mailRes.emailLog?.status || "sent"}) to ${inviteEmail.trim()} & link copied!`
          );
        } else {
          setGmailDraftUrl(mailRes.gmailComposeUrl || "");
          flash(
            `Invite ${inv.code} created & link copied — Resend: ${mailRes.error || "Not configured yet."}`
          );
        }
      } finally {
        setSendingCode("");
      }
    } else {
      flash(`Invite ${inv.code} created & link copied to clipboard!`);
    }
    setInviteEmail("");
  }

  async function handleResendInviteEmail(inv) {
    if (!inv.email) return;
    setSendingCode(inv.code);
    setGmailDraftUrl("");
    try {
      const link = `${window.location.origin}/?invite=${inv.code}`;
      const mailRes = await sendInviteEmail({
        to: inv.email,
        code: inv.code,
        role: inv.role,
        schoolName: inv.schoolName || "",
        leagueName: league?.leagueName || "District Soccer League",
        divisions: inv.divisions || [],
        inviteUrl: link,
      });
      if (mailRes.emailLog) {
        await recordInviteEmailLog(inv.code, mailRes.emailLog);
      }
      if (mailRes.ok) {
        flash(`Resend accepted invite ${inv.code} to ${inv.email} (${mailRes.emailLog?.status || "sent"}).`);
      } else {
        setGmailDraftUrl(mailRes.gmailComposeUrl || "");
        flash(`Resend error for ${inv.email}: ${mailRes.error}`);
      }
    } finally {
      setSendingCode("");
    }
  }

  async function handleCheckResendStatus(inv) {
    const emailId = inv.emailLog?.emailId;
    if (!emailId) return;
    setCheckingCode(inv.code);
    try {
      const res = await checkResendEmailStatus(emailId, inv.emailLog || {});
      if (res.emailLog) {
        await recordInviteEmailLog(inv.code, res.emailLog);
      }
      if (res.ok) {
        flash(`Resend live status for ${inv.email}: ${(res.emailLog?.status || "sent").toUpperCase()}`);
      } else {
        flash(`Resend status note for ${inv.email}: ${res.error}`);
      }
    } finally {
      setCheckingCode("");
    }
  }

  async function handleScrubPublicMatchPii() {
    setScrubbingPii(true);
    try {
      const { matchesUpdated, playersScrubbed } = await adminScrubPublicMatchPii();
      if (matchesUpdated === 0) {
        flash("Privacy check complete — all public match documents are already clean (First Name + Last Initial only, zero grade levels).");
      } else {
        flash(
          `Scrubbed ${playersScrubbed} player stat entries across ${matchesUpdated} match${matchesUpdated === 1 ? "" : "es"} — full last names and grades removed from public matches.`
        );
      }
    } catch (err) {
      flash(`Could not scrub public match PII: ${err?.message || "Unknown error"}`);
    } finally {
      setScrubbingPii(false);
    }
  }

  async function handleToggleUserDivision(userObj, div) {
    const current = Array.isArray(userObj.divisions) && userObj.divisions.length ? userObj.divisions : ["boys"];
    const next = current.includes(div)
      ? current.length === 1
        ? current
        : current.filter((d) => d !== div)
      : [...current, div];
    await updateUserProfile(userObj.id, { divisions: next });
    flash(`Updated divisions for ${userObj.name}.`);
  }

  const takenColors = new Set(schools.map((s) => (s.primaryColor || "").toUpperCase()));
  const openFeedbackCount = feedback.filter((f) => f.status !== "resolved").length;
  const filteredFeedback = feedback.filter((item) => {
    if (feedbackFilter === "open") return item.status !== "resolved";
    if (feedbackFilter === "resolved") return item.status === "resolved";
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <div className="rounded-2xl bg-slate-900 text-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Single Super Admin Console
          </p>
          <h2 className="text-xl font-extrabold">{league?.leagueName || "District Soccer League"}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
          <span className="rounded-xl bg-white/10 px-3 py-1.5">{schools.length} Schools</span>
          <span className="rounded-xl bg-white/10 px-3 py-1.5">{users.length} Staff Accounts</span>
          <span
            className={`rounded-xl px-3 py-1.5 ${
              openFeedbackCount > 0
                ? "bg-amber-400 text-slate-950 ring-2 ring-amber-300/60"
                : "bg-white/10 text-slate-200"
            }`}
          >
            {openFeedbackCount} Open Feedback
          </span>
          <button
            type="button"
            disabled={scrubbingPii}
            onClick={handleScrubPublicMatchPii}
            className="rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 transition disabled:opacity-50"
            title="Strip any legacy full last names or grade levels from publicly readable matches"
          >
            {scrubbingPii ? "Scrubbing..." : "🧹 Scrub Public Match PII"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <span>✓ {statusMsg}</span>
          {gmailDraftUrl && (
            <a
              href={gmailDraftUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 text-xs font-bold"
            >
              📧 Open Gmail Draft →
            </a>
          )}
        </div>
      )}

      {/* 1. League Settings */}
      <form
        onSubmit={handleSaveLeague}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <h3 className="text-base font-extrabold text-slate-900">⚙️ League &amp; Season Settings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">League Name</label>
            <input
              type="text"
              required
              value={leagueName}
              onChange={(e) => setLeagueName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">District Name</label>
            <input
              type="text"
              value={districtName}
              onChange={(e) => setDistrictName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Active Season</label>
            <input
              type="text"
              required
              value={currentSeason}
              onChange={(e) => setCurrentSeason(e.target.value)}
              placeholder="e.g. 2026-27"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Default Half (min)</label>
            <input
              type="number"
              min={5}
              max={60}
              value={defaultHalfLengthMin}
              onChange={(e) => setDefaultHalfLengthMin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Default OT Period (min)</label>
            <input
              type="number"
              min={5}
              max={30}
              value={defaultOtLengthMin}
              onChange={(e) => setDefaultOtLengthMin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Default Field Size</label>
            <select
              value={defaultPlayersOnField}
              onChange={(e) => setDefaultPlayersOnField(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
            >
              <option value={11}>11v11</option>
              <option value={9}>9v9</option>
              <option value={7}>7v7</option>
            </select>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 px-4 text-sm"
          >
            Save League Config
          </button>
        </div>
      </form>

      {/* 2. Schools Directory */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <h3 className="text-base font-extrabold text-slate-900">🏫 District Schools ({schools.length})</h3>
        <form
          onSubmit={handleAddSchool}
          className="grid grid-cols-1 sm:grid-cols-5 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">School Name</label>
            <input
              type="text"
              required
              value={newSchoolName}
              onChange={(e) => setNewSchoolName(e.target.value)}
              placeholder="e.g. Kathryn Newport Middle School"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Initials</label>
            <input
              type="text"
              maxLength={5}
              value={newSchoolInitials}
              onChange={(e) => setNewSchoolInitials(e.target.value.toUpperCase())}
              placeholder="KN"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm uppercase"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Mascot</label>
            <input
              type="text"
              value={newSchoolMascot}
              onChange={(e) => setNewSchoolMascot(e.target.value)}
              placeholder="Knights"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-4 text-sm"
          >
            + Add School
          </button>

          <div className="sm:col-span-5 flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Color:</span>
            {TEAM_COLOR_PALETTE.map((c) => {
              const taken = takenColors.has(c.hex.toUpperCase());
              return (
                <button
                  key={c.hex}
                  type="button"
                  disabled={taken}
                  onClick={() => setNewSchoolColor(c.hex)}
                  title={taken ? `${c.name} (in use)` : c.name}
                  className={`h-6 w-6 rounded-md border ${
                    newSchoolColor.toUpperCase() === c.hex.toUpperCase()
                      ? "border-slate-950 ring-2 ring-emerald-500 scale-110"
                      : taken
                      ? "opacity-20 cursor-not-allowed"
                      : "border-white"
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {schools.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="h-9 w-9 shrink-0 rounded-lg text-white font-black text-xs flex items-center justify-center"
                  style={{ backgroundColor: s.primaryColor || "#14532d" }}
                >
                  {s.initials || s.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 truncate">{s.name}</div>
                  <div className="text-xs text-slate-500 truncate">{s.mascot || "Boys & Girls"}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Remove ${s.name}?`)) deleteSchool(s.id);
                }}
                className="text-xs font-semibold text-red-600 hover:underline shrink-0"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Coaches, Managers & Invites */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-slate-900">👥 Coaches, Managers &amp; Invites</h3>
          <span className="text-[11px] font-semibold text-slate-500">
            Single Super Admin mode: Coach &amp; Manager invites only
          </span>
        </div>

        <form
          onSubmit={handleCreateAdminInvite}
          className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Email (optional)</label>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="coach@district.edu"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
            >
              <option value="coach">Coach</option>
              <option value="manager">Manager</option>
            </select>
          </div>
          {inviteRole !== "admin" && (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">School</label>
                <select
                  required
                  value={inviteSchoolId}
                  onChange={(e) => setInviteSchoolId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select school...</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Team(s)</label>
                <div className="flex items-center gap-3 py-2 text-xs font-bold text-slate-700">
                  {["boys", "girls"].map((d) => (
                    <label key={d} className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inviteDivisions.includes(d)}
                        onChange={() => toggleInviteDivision(d)}
                      />
                      {formatDivisionLabel(d)}
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
          <button
            type="submit"
            className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 px-4 text-sm"
          >
            Create Invite
          </button>
        </form>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-bold uppercase text-slate-500">
                <th className="py-2.5 pr-3">Name &amp; Email</th>
                <th className="py-2.5 pr-3">Role</th>
                <th className="py-2.5 pr-3">School</th>
                <th className="py-2.5 pr-3">Boys / Girls Access</th>
                <th className="py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-slate-900">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.email || "Sideline Access Code"}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    {u.role === "admin" ? (
                      <span className="text-xs text-slate-500">All District Schools</span>
                    ) : (
                      <select
                        value={u.schoolId || ""}
                        onChange={(e) => {
                          const s = schools.find((x) => x.id === e.target.value);
                          updateUserProfile(u.id, {
                            schoolId: e.target.value,
                            schoolName: s?.name || "",
                          });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                      >
                        <option value="">Unassigned</option>
                        {schools.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    {u.role === "admin" ? (
                      <span className="text-xs font-semibold text-emerald-700">Both Divisions</span>
                    ) : (
                      <div className="flex items-center gap-3 text-xs font-bold">
                        {["boys", "girls"].map((div) => (
                          <label key={div} className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={(u.divisions || []).includes(div)}
                              onChange={() => handleToggleUserDivision(u, div)}
                            />
                            {formatDivisionLabel(div)}
                          </label>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    {u.id !== currentUser?.id ? (
                      <button
                        type="button"
                        onClick={() => updateUserProfile(u.id, { active: u.active === false })}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          u.active !== false
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                        }`}
                      >
                        {u.active !== false ? "Active" : "Inactive"}
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-slate-400">You</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Active Invites with Persistent Resend Delivery Status */}
        {invites.length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <h4 className="text-xs font-bold uppercase text-slate-500">
              Recent Invites &amp; Resend Email Status
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {invites.map((inv) => {
                const badge = getEmailStatusBadgeMeta(inv.emailLog);
                const sentLabel = formatEmailLogTimestamp(inv.emailLog?.sentAt);
                const checkedLabel = formatEmailLogTimestamp(inv.emailLog?.checkedAt);
                return (
                  <div
                    key={inv.code}
                    className="rounded-xl border border-slate-200 p-3 space-y-2 text-xs bg-slate-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900">{inv.code}</span>
                          <span className="uppercase text-slate-500 font-bold">({inv.role})</span>
                          {inv.used && (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                              Redeemed
                            </span>
                          )}
                          {badge && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-600 mt-0.5 truncate">
                          {inv.email || "No email (link only)"} · {inv.schoolName || "District"} ·{" "}
                          {(inv.divisions || []).map(formatDivisionLabel).join(" & ")}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteInvite(inv.code)}
                        className="font-semibold text-red-600 hover:underline shrink-0"
                      >
                        Delete
                      </button>
                    </div>

                    {/* Resend Metadata: Date Sent, Email ID, Error or Note */}
                    {inv.emailLog && (
                      <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 space-y-0.5 text-[11px] text-slate-600">
                        {sentLabel && (
                          <div>
                            <strong>Sent:</strong> {sentLabel}
                            {checkedLabel ? ` · Checked: ${checkedLabel}` : ""}
                          </div>
                        )}
                        {inv.emailLog.emailId && (
                          <div className="font-mono text-[10px] text-slate-400 truncate">
                            Resend ID: {inv.emailLog.emailId}
                          </div>
                        )}
                        {inv.emailLog.error && (
                          <div className="text-red-700 font-semibold">
                            Error: {inv.emailLog.error}
                          </div>
                        )}
                        {inv.emailLog.note && (
                          <div className="text-amber-800 font-medium">
                            Note: {inv.emailLog.note}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Row */}
                    {!inv.used && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {inv.emailLog?.emailId && (
                          <button
                            type="button"
                            disabled={checkingCode === inv.code}
                            onClick={() => handleCheckResendStatus(inv)}
                            className="rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 px-2 py-1 font-bold text-sky-900 disabled:opacity-50"
                          >
                            {checkingCode === inv.code ? "Checking..." : "🔄 Check Status"}
                          </button>
                        )}
                        {inv.email && (
                          <button
                            type="button"
                            disabled={sendingCode === inv.code}
                            onClick={() => handleResendInviteEmail(inv)}
                            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-2 py-1 font-bold text-slate-700 disabled:opacity-50"
                          >
                            {sendingCode === inv.code ? "Sending..." : "📤 Send via Resend"}
                          </button>
                        )}
                        <a
                          href={buildGmailInviteDraftUrl({
                            to: inv.email || "",
                            code: inv.code,
                            role: inv.role,
                            schoolName: inv.schoolName || "",
                            divisions: inv.divisions || [],
                            inviteUrl: `${window.location.origin}/?invite=${inv.code}`,
                          })}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-sky-700 hover:underline"
                        >
                          Gmail
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard
                              ?.writeText(`${window.location.origin}/?invite=${inv.code}`)
                              .catch(() => {});
                            flash(`Copied invite link ${inv.code}`);
                          }}
                          className="font-bold text-emerald-700 hover:underline"
                        >
                          Copy Link
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 4. Feedback Inbox */}
      <div
        className={`rounded-2xl border p-5 shadow-xs space-y-3 ${
          openFeedbackCount > 0
            ? "border-amber-300 bg-amber-50/40"
            : "border-slate-200 bg-white"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-slate-900">
              📥 Coach &amp; Manager Feedback Inbox
            </h3>
            {openFeedbackCount > 0 && (
              <span className="rounded-full bg-amber-400 text-slate-950 px-2.5 py-0.5 text-[11px] font-black">
                {openFeedbackCount} Open
              </span>
            )}
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {[
              { id: "open", label: `Open (${openFeedbackCount})` },
              { id: "resolved", label: `Resolved (${feedback.length - openFeedbackCount})` },
              { id: "all", label: `All (${feedback.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFeedbackFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg transition ${
                  feedbackFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredFeedback.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            {feedback.length === 0
              ? "No feedback or bug reports submitted yet."
              : `No ${feedbackFilter} feedback items.`}
          </p>
        ) : (
          <div className="space-y-2">
            {filteredFeedback.map((item) => {
              const catCls =
                item.category === "bug"
                  ? "bg-rose-100 text-rose-800"
                  : item.category === "feature"
                  ? "bg-emerald-100 text-emerald-800"
                  : item.category === "help"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-sky-100 text-sky-800";
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 font-bold uppercase text-[10px] ${catCls}`}>
                        {item.category}
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {item.subject || "Feedback"}
                      </span>
                      <span className="text-slate-500">
                        by <strong>{item.userName || "User"}</strong>
                        {item.userRole ? ` (${item.userRole})` : ""}
                        {item.schoolName ? ` · ${item.schoolName}` : ""}
                        {item.currentTab ? ` · Screen: ${item.currentTab}` : ""}
                      </span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {item.message}
                    </p>
                    {item.createdAt && (
                      <div className="text-[11px] text-slate-400">
                        Submitted {formatEmailLogTimestamp(item.createdAt)}
                        {item.status === "resolved" && item.resolvedAt
                          ? ` · Resolved ${formatEmailLogTimestamp(item.resolvedAt)}`
                          : ""}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateFeedbackStatus(item.id, item.status === "resolved" ? "open" : "resolved")
                      }
                      className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {item.status === "resolved" ? "Reopen" : "✓ Mark Resolved"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteFeedbackItem(item.id)}
                      className="text-red-600 font-semibold hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
