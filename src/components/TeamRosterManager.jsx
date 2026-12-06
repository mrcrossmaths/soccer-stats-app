import { useEffect, useMemo, useState } from "react";
import {
  GRADES,
  TEAM_COLOR_PALETTE,
  formatDivisionLabel,
  resizeLogoFile,
} from "../lib/constants";
import { parseRosterText } from "../lib/csvParser";
import {
  addPlayer,
  bulkAddPlayers,
  createInvite,
  createManagerCode,
  deleteInvite,
  deleteManagerCode,
  deletePlayer,
  recordInviteEmailLog,
  saveSchool,
  subscribeInvites,
  subscribeManagerCodes,
  toggleManagerCode,
  updatePlayer,
} from "../lib/dataStore";
import {
  buildGmailInviteDraftUrl,
  checkResendEmailStatus,
  formatEmailLogTimestamp,
  getEmailStatusBadgeMeta,
  sendInviteEmail,
} from "../lib/inviteEmail";

export default function TeamRosterManager({
  userProfile,
  schools = [],
  players = [],
  league,
  activeSchoolId,
  onSelectSchoolId,
  activeDivision,
  onSelectDivision,
  allowedDivisions = ["boys"],
  isAdmin = false,
}) {
  const activeSchool = useMemo(
    () => schools.find((s) => s.id === activeSchoolId) || null,
    [schools, activeSchoolId]
  );

  // School Profile Form
  const [schoolName, setSchoolName] = useState("");
  const [initials, setInitials] = useState("");
  const [mascot, setMascot] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#1D4ED8");
  const [logoUrl, setLogoUrl] = useState("");
  const [showProfileEditor, setShowProfileEditor] = useState(false);

  // Add Player Form
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [grade, setGrade] = useState("8");

  // Inline Edit Player
  const [editingPlayerId, setEditingPlayerId] = useState("");
  const [editDraft, setEditDraft] = useState({});

  // Bulk Paste / CSV Modal
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkPreview, setBulkPreview] = useState([]);

  // Team Managers & Invites
  const [invites, setInvites] = useState([]);
  const [managerCodes, setManagerCodes] = useState([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("manager");
  const [inviteDivisions, setInviteDivisions] = useState([activeDivision]);
  const [codeLabel, setCodeLabel] = useState("Sideline iPad Manager");
  const [codeDivisions, setCodeDivisions] = useState([activeDivision]);

  const [statusMsg, setStatusMsg] = useState("");
  const [gmailDraftUrl, setGmailDraftUrl] = useState("");
  const [checkingCode, setCheckingCode] = useState("");
  const [sendingCode, setSendingCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const currentSeason = league?.currentSeason || "2026-27";

  useEffect(() => {
    if (activeSchool) {
      setSchoolName(activeSchool.name || "");
      setInitials(activeSchool.initials || "");
      setMascot(activeSchool.mascot || "");
      setPrimaryColor(activeSchool.primaryColor || "#1D4ED8");
      setLogoUrl(activeSchool.logoUrl || "");
    }
  }, [activeSchool]);

  useEffect(() => {
    setInviteDivisions([activeDivision]);
    setCodeDivisions([activeDivision]);
  }, [activeDivision]);

  useEffect(() => {
    if (!activeSchoolId) return;
    const unsubInv = subscribeInvites(activeSchoolId, setInvites);
    const unsubCodes = subscribeManagerCodes(activeSchoolId, setManagerCodes);
    return () => {
      unsubInv?.();
      unsubCodes?.();
    };
  }, [activeSchoolId]);

  const takenColors = useMemo(() => {
    const map = {};
    schools.forEach((s) => {
      if (s.id !== activeSchoolId && s.primaryColor) {
        map[s.primaryColor.toUpperCase()] = s.name;
      }
    });
    return map;
  }, [schools, activeSchoolId]);

  const divisionPlayers = useMemo(() => {
    return players
      .filter((p) => p.schoolId === activeSchoolId && p.division === activeDivision)
      .sort((a, b) => Number(a.jerseyNumber || 999) - Number(b.jerseyNumber || 999));
  }, [players, activeSchoolId, activeDivision]);

  function flashStatus(msg) {
    setErrorMsg("");
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(""), 4000);
  }

  async function handleSaveSchoolProfile(e) {
    e.preventDefault();
    if (!schoolName.trim() || !activeSchoolId) return;
    if (takenColors[primaryColor.toUpperCase()]) {
      setErrorMsg(`That color is already claimed by ${takenColors[primaryColor.toUpperCase()]}.`);
      return;
    }
    await saveSchool(activeSchoolId, {
      name: schoolName.trim(),
      initials: initials.trim().toUpperCase(),
      mascot: mascot.trim(),
      primaryColor: primaryColor.toUpperCase(),
      logoUrl,
      currentSeason,
    });
    setShowProfileEditor(false);
    flashStatus("School profile & colors saved!");
  }

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeLogoFile(file, 200);
      setLogoUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleAddPlayer(e) {
    e.preventDefault();
    if (!activeSchoolId || !firstName.trim()) return;
    await addPlayer({
      schoolId: activeSchoolId,
      division: activeDivision,
      season: currentSeason,
      jerseyNumber: jerseyNumber.trim() || String(divisionPlayers.length + 1),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      grade,
      primaryPosition: "",
    });
    setJerseyNumber("");
    setFirstName("");
    setLastName("");
    flashStatus(`Added ${firstName.trim()} ${lastName.trim()} to ${formatDivisionLabel(activeDivision)} roster.`);
  }

  async function handleSaveEditPlayer(playerId) {
    await updatePlayer(playerId, {
      jerseyNumber: String(editDraft.jerseyNumber || "").trim(),
      firstName: String(editDraft.firstName || "").trim(),
      lastName: String(editDraft.lastName || "").trim(),
      grade: String(editDraft.grade || "").trim(),
    });
    setEditingPlayerId("");
    flashStatus("Player updated.");
  }

  async function handleBulkImportConfirm() {
    if (!bulkPreview.length || !activeSchoolId) return;
    const count = await bulkAddPlayers(activeSchoolId, activeDivision, currentSeason, bulkPreview);
    setBulkText("");
    setBulkPreview([]);
    setShowBulkImport(false);
    flashStatus(`Imported ${count} players into ${formatDivisionLabel(activeDivision)} roster!`);
  }

  function toggleDivCheckbox(current, setter, divId) {
    if (current.includes(divId)) {
      if (current.length === 1) return; // keep at least one
      setter(current.filter((d) => d !== divId));
    } else {
      setter([...current, divId]);
    }
  }

  async function handleCreateTeamInvite(e) {
    e.preventDefault();
    if (!activeSchoolId || !activeSchool) return;
    const inv = await createInvite({
      email: inviteEmail,
      role: inviteRole,
      schoolId: activeSchoolId,
      schoolName: activeSchool.name,
      divisions: inviteDivisions,
      createdBy: userProfile?.id || "",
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
          schoolName: activeSchool.name,
          leagueName: league?.leagueName || "District Soccer League",
          divisions: inviteDivisions,
          inviteUrl: link,
        });
        if (mailRes.emailLog) {
          await recordInviteEmailLog(inv.code, mailRes.emailLog);
        }
        if (mailRes.ok) {
          flashStatus(
            `Invite ${inv.code} emailed via Resend (${mailRes.emailLog?.status || "sent"}) to ${inviteEmail.trim()} & link copied!`
          );
        } else {
          setGmailDraftUrl(mailRes.gmailComposeUrl || "");
          flashStatus(
            `Invite ${inv.code} created & link copied — Resend: ${mailRes.error || "Not configured yet."}`
          );
        }
      } finally {
        setSendingCode("");
      }
    } else {
      flashStatus(`Invite code ${inv.code} created & link copied to clipboard!`);
    }
    setInviteEmail("");
  }

  async function handleResendTeamInviteEmail(inv) {
    if (!inv.email) return;
    setSendingCode(inv.code);
    setGmailDraftUrl("");
    try {
      const link = `${window.location.origin}/?invite=${inv.code}`;
      const mailRes = await sendInviteEmail({
        to: inv.email,
        code: inv.code,
        role: inv.role,
        schoolName: inv.schoolName || activeSchool?.name || "",
        leagueName: league?.leagueName || "District Soccer League",
        divisions: inv.divisions || [],
        inviteUrl: link,
      });
      if (mailRes.emailLog) {
        await recordInviteEmailLog(inv.code, mailRes.emailLog);
      }
      if (mailRes.ok) {
        flashStatus(`Resend accepted invite ${inv.code} to ${inv.email} (${mailRes.emailLog?.status || "sent"}).`);
      } else {
        setGmailDraftUrl(mailRes.gmailComposeUrl || "");
        flashStatus(`Resend error for ${inv.email}: ${mailRes.error}`);
      }
    } finally {
      setSendingCode("");
    }
  }

  async function handleCheckTeamInviteStatus(inv) {
    const emailId = inv.emailLog?.emailId;
    if (!emailId) return;
    setCheckingCode(inv.code);
    try {
      const res = await checkResendEmailStatus(emailId, inv.emailLog || {});
      if (res.emailLog) {
        await recordInviteEmailLog(inv.code, res.emailLog);
      }
      if (res.ok) {
        flashStatus(`Resend live status for ${inv.email}: ${(res.emailLog?.status || "sent").toUpperCase()}`);
      } else {
        flashStatus(`Resend status note for ${inv.email}: ${res.error}`);
      }
    } finally {
      setCheckingCode("");
    }
  }

  async function handleCreateManagerCode(e) {
    e.preventDefault();
    if (!activeSchoolId || !activeSchool) return;
    const mc = await createManagerCode({
      schoolId: activeSchoolId,
      schoolName: activeSchool.name,
      divisions: codeDivisions,
      label: codeLabel,
      createdBy: userProfile?.id || "",
    });
    navigator.clipboard?.writeText(mc.code).catch(() => {});
    flashStatus(`Sideline Manager Access Code ${mc.code} created & copied!`);
  }

  const canManageBothDivisions = isAdmin || allowedDivisions.length > 1;

  if (!activeSchool) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
          No school assigned yet. Ask the League Admin to link your account to a school.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      {/* Top School + Division Context Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          {activeSchool.logoUrl ? (
            <img
              src={activeSchool.logoUrl}
              alt={activeSchool.name}
              className="h-14 w-14 rounded-xl object-contain border border-slate-200 bg-white p-1"
            />
          ) : (
            <div
              className="h-14 w-14 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-xs"
              style={{ backgroundColor: activeSchool.primaryColor || "#14532d" }}
            >
              {activeSchool.initials || activeSchool.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-slate-900">{activeSchool.name}</h2>
              {activeSchool.mascot && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {activeSchool.mascot}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Season {currentSeason} · Full player names are private to coaches &amp; managers (public site shows First Name + Last Initial + Grade)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <select
              value={activeSchoolId}
              onChange={(e) => onSelectSchoolId?.(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          {/* Boys / Girls Team Switcher (for dual-team coaches & admins) */}
          {canManageBothDivisions ? (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              {["boys", "girls"].map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => onSelectDivision?.(div)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm font-bold transition ${
                    activeDivision === div
                      ? "bg-emerald-700 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {div === "boys" ? "Boys Team" : "Girls Team"}
                </button>
              ))}
            </div>
          ) : (
            <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-sm font-bold text-emerald-800">
              {formatDivisionLabel(activeDivision)} Soccer Coach
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowProfileEditor((v) => !v)}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
          >
            {showProfileEditor ? "Close Branding" : "🎨 School Branding"}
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
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Collapsible School Branding & Unique Color Picker */}
      {showProfileEditor && (
        <form
          onSubmit={handleSaveSchoolProfile}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <h3 className="text-base font-bold text-slate-900">School Profile, Logo &amp; Unique Team Color</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">School Name</label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Initials (2–4 letters)</label>
              <input
                type="text"
                maxLength={6}
                value={initials}
                onChange={(e) => setInitials(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Mascot</label>
              <input
                type="text"
                value={mascot}
                onChange={(e) => setMascot(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-2">
              School Color (Unique per League School)
            </label>
            <div className="flex flex-wrap gap-2">
              {TEAM_COLOR_PALETTE.map((c) => {
                const takenBy = takenColors[c.hex.toUpperCase()];
                const selected = primaryColor.toUpperCase() === c.hex.toUpperCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    disabled={Boolean(takenBy)}
                    onClick={() => setPrimaryColor(c.hex)}
                    title={takenBy ? `${c.name} — taken by ${takenBy}` : c.name}
                    className={`h-8 w-8 rounded-lg border-2 transition relative ${
                      selected
                        ? "border-slate-950 scale-110 ring-2 ring-emerald-500"
                        : takenBy
                        ? "border-slate-200 opacity-25 cursor-not-allowed"
                        : "border-white shadow-xs hover:scale-105"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <label className="cursor-pointer rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700">
                Upload School Logo
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Remove Logo
                </button>
              )}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-sm font-bold"
            >
              Save Branding
            </button>
          </div>
        </form>
      )}

      {/* ROSTER SECTION */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {formatDivisionLabel(activeDivision)} Roster ({divisionPlayers.length} Players)
            </h3>
            <p className="text-xs text-slate-500">
              Jersey numbers, full names, and grades for live pitch lineups (players can play any field or GK spot during matches).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBulkImport((v) => !v)}
            className="rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 text-xs font-bold text-emerald-900"
          >
            {showBulkImport ? "Close Bulk Import" : "📋 Paste / CSV Bulk Import"}
          </button>
        </div>

        {/* Bulk Import Panel */}
        {showBulkImport && (
          <div className="p-5 bg-emerald-50/50 border-b border-emerald-200 space-y-3">
            <p className="text-xs text-slate-700">
              Paste rows from Google Sheets, Excel, or CSV. Example:{" "}
              <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200">
                #, First Name, Last Name, Grade
              </code>{" "}
              <span className="text-emerald-800 font-semibold">
                (Any Student ID / email / DOB column is automatically discarded for student privacy.)
              </span>
            </p>
            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => {
                setBulkText(e.target.value);
                setBulkPreview(parseRosterText(e.target.value));
              }}
              placeholder={"10, Alex, Martinez, 8\n1, Sam, Rivera, 8\n9, Jordan, Lee, 7"}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs font-mono"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-emerald-900">
                {bulkPreview.length} player{bulkPreview.length === 1 ? "" : "s"} detected
              </span>
              <button
                type="button"
                disabled={!bulkPreview.length}
                onClick={handleBulkImportConfirm}
                className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold disabled:opacity-40"
              >
                Import {bulkPreview.length} Players
              </button>
            </div>
          </div>
        )}

        {/* Quick Add Single Player Form */}
        <form
          onSubmit={handleAddPlayer}
          className="p-4 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end bg-white"
        >
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Jersey #</label>
            <input
              type="text"
              value={jerseyNumber}
              onChange={(e) => setJerseyNumber(e.target.value)}
              placeholder="#"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">First Name</label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Last Name</label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Grade</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2 px-4 text-sm transition"
          >
            + Add Player
          </button>
        </form>

        {/* Roster Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
                <th className="px-4 py-3 w-16">#</th>
                <th className="px-4 py-3">Full Name (Coach View)</th>
                <th className="px-4 py-3">Public Display</th>
                <th className="px-4 py-3 w-24">Grade</th>
                <th className="px-4 py-3 text-right w-36">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {divisionPlayers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No players on the {formatDivisionLabel(activeDivision)} roster yet. Add players above or paste a spreadsheet roster.
                  </td>
                </tr>
              )}
              {divisionPlayers.map((p) => {
                const isEditing = editingPlayerId === p.id;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-extrabold text-slate-900">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDraft.jerseyNumber}
                          onChange={(e) => setEditDraft({ ...editDraft, jerseyNumber: e.target.value })}
                          className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-sm font-bold"
                        />
                      ) : (
                        `#${p.jerseyNumber}`
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {isEditing ? (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editDraft.firstName}
                            onChange={(e) => setEditDraft({ ...editDraft, firstName: e.target.value })}
                            className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                          />
                          <input
                            type="text"
                            value={editDraft.lastName}
                            onChange={(e) => setEditDraft({ ...editDraft, lastName: e.target.value })}
                            className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm"
                          />
                        </div>
                      ) : (
                        `${p.firstName} ${p.lastName}`
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {p.firstName} {p.lastName ? `${p.lastName.charAt(0).toUpperCase()}.` : ""}
                    </td>
                    <td className="px-4 py-2.5">
                      {isEditing ? (
                        <select
                          value={editDraft.grade}
                          onChange={(e) => setEditDraft({ ...editDraft, grade: e.target.value })}
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white"
                        >
                          {GRADES.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-700 font-medium">{p.grade || "—"}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right space-x-2">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveEditPlayer(p.id)}
                            className="text-xs font-bold text-emerald-700 hover:underline"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPlayerId("")}
                            className="text-xs font-semibold text-slate-500 hover:underline"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlayerId(p.id);
                              setEditDraft({
                                jerseyNumber: p.jerseyNumber,
                                firstName: p.firstName,
                                lastName: p.lastName,
                                grade: p.grade,
                              });
                            }}
                            className="text-xs font-semibold text-sky-700 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Remove ${p.firstName} ${p.lastName} from roster?`)) {
                                deletePlayer(p.id);
                              }
                            }}
                            className="text-xs font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* TEAM MANAGERS & CO-COACH ACCESS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card A: Sideline Manager Access Codes */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              📱 Sideline Manager Access Codes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Let student managers sign in on a sideline phone or iPad to track live stats (online or offline) without needing a Google account.
            </p>
          </div>

          <form onSubmit={handleCreateManagerCode} className="space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Device / Manager Label</label>
              <input
                type="text"
                value={codeLabel}
                onChange={(e) => setCodeLabel(e.target.value)}
                placeholder="e.g. Sideline iPad #1"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            {canManageBothDivisions && (
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                <span>Teams allowed:</span>
                {["boys", "girls"].map((d) => (
                  <label key={d} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={codeDivisions.includes(d)}
                      onChange={() => toggleDivCheckbox(codeDivisions, setCodeDivisions, d)}
                    />
                    {formatDivisionLabel(d)}
                  </label>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-2 text-xs font-bold"
            >
              Generate New Sideline Access Code
            </button>
          </form>

          <div className="space-y-2">
            {managerCodes.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-3">No manager access codes created yet.</p>
            )}
            {managerCodes.map((mc) => (
              <div
                key={mc.code}
                className="rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-base tracking-wider text-emerald-900">
                      {mc.code}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        mc.active !== false
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {mc.active !== false ? "Active" : "Paused"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {mc.label} · {(mc.divisions || []).map(formatDivisionLabel).join(" & ")}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(mc.code).catch(() => {});
                      flashStatus(`Copied manager code ${mc.code}`);
                    }}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleManagerCode(mc.code, mc.active === false)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {mc.active !== false ? "Pause" : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteManagerCode(mc.code)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card B: Invite Managers or Co-Coaches via Google Sign-In */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              ✉️ Invite Managers or Co-Coaches (Google Account)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Send a one-time invite link so an assistant coach or manager can sign in with their Google account.
            </p>
          </div>

          <form onSubmit={handleCreateTeamInvite} className="space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Email (optional)"
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
              >
                <option value="manager">Manager</option>
                <option value="coach">Co-Coach</option>
              </select>
            </div>

            {canManageBothDivisions && (
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                <span>Teams allowed:</span>
                {["boys", "girls"].map((d) => (
                  <label key={d} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inviteDivisions.includes(d)}
                      onChange={() => toggleDivCheckbox(inviteDivisions, setInviteDivisions, d)}
                    />
                    {formatDivisionLabel(d)}
                  </label>
                ))}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2 text-xs font-bold"
            >
              Create Invite Link
            </button>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {invites.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-3">No active team invites yet.</p>
            )}
            {invites.map((inv) => {
              const badge = getEmailStatusBadgeMeta(inv.emailLog);
              const sentLabel = formatEmailLogTimestamp(inv.emailLog?.sentAt);
              return (
                <div
                  key={inv.code}
                  className="rounded-xl border border-slate-200 p-3 space-y-2 text-xs bg-slate-50/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900">{inv.code}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 uppercase font-bold text-[10px] text-slate-700">
                          {inv.role}
                        </span>
                        {inv.used && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-[10px] text-emerald-800">
                            Used
                          </span>
                        )}
                        {badge && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 mt-0.5 truncate">
                        {inv.email || "Any email"} · {(inv.divisions || []).map(formatDivisionLabel).join(" & ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteInvite(inv.code)}
                      className="text-red-600 font-semibold hover:underline shrink-0"
                    >
                      Delete
                    </button>
                  </div>

                  {inv.emailLog && (
                    <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 space-y-0.5 text-[11px] text-slate-600">
                      {sentLabel && (
                        <div>
                          <strong>Sent:</strong> {sentLabel}
                        </div>
                      )}
                      {inv.emailLog.emailId && (
                        <div className="font-mono text-[10px] text-slate-400 truncate">
                          Resend ID: {inv.emailLog.emailId}
                        </div>
                      )}
                      {inv.emailLog.error && (
                        <div className="text-red-700 font-semibold">Error: {inv.emailLog.error}</div>
                      )}
                      {inv.emailLog.note && (
                        <div className="text-amber-800 font-medium">Note: {inv.emailLog.note}</div>
                      )}
                    </div>
                  )}

                  {!inv.used && (
                    <div className="flex flex-wrap items-center gap-2">
                      {inv.emailLog?.emailId && (
                        <button
                          type="button"
                          disabled={checkingCode === inv.code}
                          onClick={() => handleCheckTeamInviteStatus(inv)}
                          className="rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 px-2 py-1 font-bold text-sky-900 disabled:opacity-50"
                        >
                          {checkingCode === inv.code ? "Checking..." : "🔄 Check Status"}
                        </button>
                      )}
                      {inv.email && (
                        <button
                          type="button"
                          disabled={sendingCode === inv.code}
                          onClick={() => handleResendTeamInviteEmail(inv)}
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
                          schoolName: inv.schoolName || activeSchool.name,
                          divisions: inv.divisions || [],
                          inviteUrl: `${window.location.origin}/?invite=${inv.code}`,
                        })}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        Gmail
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/?invite=${inv.code}`;
                          navigator.clipboard?.writeText(url).catch(() => {});
                          flashStatus(`Copied invite link for ${inv.code}`);
                        }}
                        className="rounded-lg border border-slate-300 px-2 py-1 font-bold text-slate-700 hover:bg-slate-50"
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
      </div>
    </div>
  );
}
