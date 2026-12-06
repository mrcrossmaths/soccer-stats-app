import { useEffect, useMemo, useState } from "react";
import { submitFeedback } from "../lib/dataStore";

const FEEDBACK_CATEGORIES = [
  { value: "feature", label: "💡 Feature Recommendation" },
  { value: "bug", label: "🐞 Bug / Issue Report" },
  { value: "question", label: "❓ Question" },
  { value: "help", label: "🆘 Need Help" },
  { value: "suggestion", label: "💬 Comment / Suggestion" },
];

const FEEDBACK_TAB_ID = "__feedback__";

const GUIDE_SECTIONS = [
  {
    id: "getting-started",
    label: "Quick Start",
    icon: "🚀",
    intro:
      "How coaches, sideline managers, and families use District Soccer Stats across desktop browsers, iPads, and phones.",
    cards: [
      {
        title: "1. Public Live Site vs. Coach / Manager Login",
        steps: [
          "Anyone can visit soccer.crosstechnow.com without signing in to check Boys & Girls League Standings, Scores & Schedule, Team Stats, Match Box Scores, and League Records.",
          "Coaches sign in via Coach / Manager Login using their invited school Google Account (open your invite link directly in Safari or Chrome—or tap 'Use full-page Google Sign-In' if opening from Gmail/Mail or a school district SSO).",
          "Student or assistant sideline managers can sign in with a coach-generated Sideline Manager Access Code (no Google account or student email required).",
        ],
        screenshot: {
          src: "/guide/02-coach-login.png",
          filename: "02-coach-login.png",
          caption:
            "Coach / Manager Login with Google Sign-In, Sideline Manager Access Code, and Invite Code redemption",
          captureTip:
            "Open Coach / Manager Login showing Google Sign-In, Sideline Manager Access Code tab, and the Student Privacy Policy link.",
        },
      },
      {
        title: "2. Five-Minute Pre-Season Setup Checklist",
        steps: [
          "Open Team, Roster & Managers to verify your school colors, initials, mascot, and optional school logo.",
          "Switch between Boys and Girls (if you coach both) and add your roster manually or paste directly from Google Sheets / Excel / CSV (any Student ID column is automatically stripped).",
          "Generate a Sideline Manager Access Code (or invite a co-coach/manager by email) so your sideline stat keeper is ready for kickoff.",
          "Open Schedule & Live Pitch, add your season matches, and tap ⚽ Open Live Pitch before kickoff!",
        ],
      },
    ],
  },
  {
    id: "roster",
    label: "Team & Roster",
    icon: "🏫",
    intro:
      "Manage your school branding, Boys & Girls rosters, bulk CSV paste imports, co-coach invites, and instant-revoke Sideline Manager Access Codes.",
    cards: [
      {
        title: "1. School Branding & Boys/Girls Rosters",
        steps: [
          "Click Edit School Profile & Colors to customize your school header color, mascot, initials, or upload a school logo.",
          "Add individual players with Jersey #, First Name, Last Name, and Grade—no fixed positions are required so players can seamlessly play both field and goalkeeper slots.",
          "Click 📋 Paste / CSV Bulk Import to paste rows directly from Excel or Google Sheets. Any Student ID, DOB, email, or phone columns are discarded locally in your browser before saving.",
          "The Public Display column previews exactly how each player appears on the public site (First Name + Last Initial only—never full last name or grade).",
        ],
        screenshot: {
          src: "/guide/04-team-roster.png",
          filename: "04-team-roster.png",
          caption:
            "Team, Roster & Managers view showing school branding, Boys/Girls roster table, and privacy-safe Public Display column",
          captureTip:
            "Open Team, Roster & Managers showing the school header card, Add Player form, and roster rows.",
        },
      },
      {
        title: "2. Sideline Manager Access Codes & Google Account Invites",
        steps: [
          "Under Sideline Manager Access Codes, enter a label (e.g., 'Boys Sideline iPad'), pick Boys and/or Girls access, and click Generate Code. Managers enter this 6-character code on the Login screen—no Google account needed.",
          "Click Pause or Delete on any Manager Access Code at any time to immediately revoke that device's write access.",
          "Under Invite Managers or Co-Coaches (Google Account), enter an adult email address to send a one-time invite link via Resend, view live Resend delivery status badges, click 🔄 Check Status, or open a 1-click Gmail draft.",
        ],
        screenshot: {
          src: "/guide/05-managers-and-invites.png",
          filename: "05-managers-and-invites.png",
          caption:
            "Sideline Manager Access Codes and Google Invite cards with Resend delivery status badges",
          captureTip:
            "Scroll to the Sideline Manager Access Codes and Invite Managers sections in Team, Roster & Managers.",
        },
      },
    ],
  },
  {
    id: "schedule",
    label: "Schedule & Scores",
    icon: "📅",
    intro:
      "Build your season schedule, configure half and overtime lengths, launch the Live Pitch Tracker, or quickly report final scores.",
    cards: [
      {
        title: "1. Adding Matches & Configuring Match Rules",
        steps: [
          "Open Schedule & Live Pitch and click + Add Match to schedule a League, Non-League, or Post-Season game.",
          "Select Home and Away schools (or type an out-of-district opponent), enter Date, Time, and Field Location, and set Half Length (e.g., 30 or 40 min), OT Length, and On-Field Player Count (11v11, 9v9, 7v7, or custom 5–11).",
          "Post-Season matches support Overtime and Post-OT Penalty Shootouts—per CIF rules, the official match result stays a Tie while the shootout score and advancing winner are recorded separately.",
        ],
        screenshot: {
          src: "/guide/03-schedule-and-quick-score.png",
          filename: "03-schedule-and-quick-score.png",
          caption:
            "Schedule & Live Pitch hub with Boys/Girls switcher, scheduled/final matches, Live Pitch launcher, and Quick Score Reporting",
          captureTip:
            "Open Schedule & Live Pitch showing the match cards with Open Live Pitch, Report Score, and Box Score buttons.",
        },
      },
      {
        title: "2. Quick Score Reporting (Minimum Coach Workflow)",
        steps: [
          "Don't have a sideline manager tracking full pitch stats? Click ✏️ Report Score on any match card to enter 1st Half, 2nd Half, Overtime, Final score, and optional Penalty Shootout results in seconds.",
          "Saving a Final score immediately updates the public League Standings and Team Record.",
        ],
      },
    ],
  },
  {
    id: "live-pitch",
    label: "Live Pitch Tracker",
    icon: "⚽",
    intro:
      "Sideline iPad-ready half-field interface for starting lineups, formations, 2-tap substitutions, instant stat recording, and automatic playing-time tracking.",
    cards: [
      {
        title: "1. Pre-Game Lineup Setup, Formations & Absent Players",
        steps: [
          "New matches open with highlighted OPEN spots on the half-field pitch. Tap any spot to assign a player from your roster, or tap 📋 Load Previous Lineup to copy your formation and starters from any prior match.",
          "Tap 📐 Formation to switch between 11v11, 9v9, 7v7, or custom player counts—or choose Custom Formation to drag players anywhere on the pitch, rename position labels, and save reusable school formations.",
          "Mark missing players Absent from the Available Bench or slot picker so they are excluded from lineup, substitution, and assist lists.",
        ],
        screenshot: {
          src: "/guide/06-live-pitch-pregame.png",
          filename: "06-live-pitch-pregame.png",
          caption:
            "Half-field Live Pitch pre-game setup with Formation modal button, Load Previous Lineup, and Available Bench",
          captureTip:
            "Open a scheduled match in Live Pitch Tracker before kickoff showing OPEN or assigned slots, toolbar, and bench.",
        },
      },
      {
        title: "2. Running the Match Clock, Halftime & Set Pieces",
        steps: [
          "Tap ▶ Kickoff (1st Half) to start the match clock and snapshot your 1st-half starting lineup. All stat buttons stay safely locked whenever the clock is paused so accidental sideline taps can't happen.",
          "Field players accumulate field minutes and whoever occupies the GK slot automatically accumulates Goalkeeper minutes for GAA & Shutouts.",
          "Tap 🚩 Fouls & Set Pieces pinned in the top-right corner of the pitch to log Corner Kicks, Fouls, Offsides, and Penalty Kicks (Made / Attempted) for both teams.",
          "At Halftime, tap 🔁 Use 1st Half Starting Lineup to restore your opening lineup in one click, then tap ▶ Start 2nd Half. Trying to leave an unfinished live game shows a safety warning and pauses the clock.",
        ],
        screenshot: {
          src: "/guide/07-live-pitch-active.png",
          filename: "07-live-pitch-active.png",
          caption:
            "Active half-field pitch with running clock, top-right Fouls & Set Pieces button, Available Bench, and editable Last 5 Entries",
          captureTip:
            "Capture Live Pitch Tracker with the clock running showing the scoreboard pill, compact half-field, bench, and Last 5 Entries.",
        },
      },
      {
        title: "3. Logging Player Stats, Substitutions & Editing Entries",
        steps: [
          "Tap any player on the field to log Goals (automatically increments SOG & SH and prompts for an Assist!), Shots on Goal, Shots Off/Blocked, Assists, Steals/Tackles, Yellow/Red Cards, or Goalkeeper Saves & Goals Allowed.",
          "To substitute: tap any player on the Available Bench, then tap the player on the field they are replacing—minutes switch automatically and the sub is logged.",
          "Need to fix a mistake? Use Undo Last Action or scroll to Last 5 Entries (or Show All) to Edit the minute, player, or stat type—or Remove an entry—with stats and scoreboard recalculated automatically.",
        ],
        screenshot: {
          src: "/guide/08-live-pitch-stat-modal.png",
          filename: "08-live-pitch-stat-modal.png",
          caption:
            "Tap-a-player quick stat sheet for Goals, SOG, Shots, Assists, Steals, Cards, and GK stats",
          captureTip:
            "Click an active player token on the pitch during a running match so the stat popup modal is open.",
        },
      },
    ],
  },
  {
    id: "box-scores",
    label: "Box Scores & Stats",
    icon: "📊",
    intro:
      "Review full 4-section CIF match box scores, edit stats after the game, export CSVs, print sheets, and track season team leaders.",
    cards: [
      {
        title: "1. 4-Section CIF Match Box Score & Home/Away Toggle",
        steps: [
          "Open any match's 📊 Box Score to view all 4 CIF sections: Game Header & Period Scores, Field Player Stats, Goalkeeper Table (SV, GA, SV%, GAA, Solo/Shared Shutout), and Team Totals & Set Pieces + Match Events.",
          "Use the permanent Home Team / Away Team toggle bar to switch between both teams' sheets. Coaches see full names, grades, minutes, and an ✏️ Edit Stats button for their own team, while opposing sheets stay read-only and privacy-masked.",
          "Click ⬇️ Export CSV or 🖨️ Print Sheet anytime to archive or share official match summaries.",
        ],
        screenshot: {
          src: "/guide/09-match-box-score.png",
          filename: "09-match-box-score.png",
          caption:
            "4-Section CIF Match Box Score with Home/Away Team toggle, Field Player & GK tables, and Set Pieces",
          captureTip:
            "Open a completed match Box Score showing the period score header, Home/Away toggle, and Field Player table.",
        },
      },
      {
        title: "2. Coach Team Season Stats & Team Records",
        steps: [
          "Open My Team Stats & Records to inspect season totals for every field player and goalkeeper—including full names, grade levels, and total playing minutes.",
          "Switch to the ⚡ Team Records sub-tab to view all-time school leaders across Goals, Assists, Points, Steals, Saves, and Single-Game performances.",
        ],
        screenshot: {
          src: "/guide/10-team-stats-and-records.png",
          filename: "10-team-stats-and-records.png",
          caption:
            "Coach Team Stats & Records showing KPI strip, Field Player Season Leaders, and Goalkeeper Season Stats",
          captureTip:
            "Open My Team Stats & Records while signed in as a Coach showing full player names, Grade, and Min columns.",
        },
      },
    ],
  },
  {
    id: "public-privacy",
    label: "Public Site & Privacy",
    icon: "🔒",
    intro:
      "How families view live standings and records safely—and how District Soccer Stats protects student privacy under FERPA, COPPA, SOPIPA, AB 1584, and CIPA.",
    cards: [
      {
        title: "1. Public League Standings & Scores",
        steps: [
          "Share https://soccer.crosstechnow.com with families and students. Public visitors can switch between Boys & Girls divisions, inspect league standings (W-L-T, Points, GF, GA, GD, Overall), click any school for Team Stats, and open Match Box Scores.",
        ],
        screenshot: {
          src: "/guide/01-public-standings.png",
          filename: "01-public-standings.png",
          caption:
            "Public League Standings & Scores page with Boys/Girls switcher and clickable school links",
          captureTip:
            "Capture the logged-out public Standings & Scores landing page.",
        },
      },
      {
        title: "2. Strict K–12 Student Privacy Protections",
        steps: [
          "Public Standings, Team Stats, Box Scores, League Records, and public CSV exports display ONLY First Name and Last Initial—with zero full last names, zero student grade levels, zero minutes played, and zero Student IDs.",
          "Public match database documents are automatically sanitized on save so full last names and grades are stored exclusively in the private, school-isolated players roster collection.",
          "Open /privacy (or click Student Data & Privacy Policy in the footer) anytime for the full printable K–12 compliance notice for district IT review.",
        ],
        screenshot: {
          src: "/guide/11-public-records-privacy.png",
          filename: "11-public-records-privacy.png",
          caption:
            "Public League Records leaderboard showing First Name + Last Initial only (no grade levels or minutes played)",
          captureTip:
            "Capture the logged-out public League Records page showing First Name + Last Initial leaderboards with no grade filter or grade labels.",
        },
      },
    ],
  },
  {
    id: "offline-ipad",
    label: "Offline & iPad Tips",
    icon: "📶",
    intro:
      "Best practices for tracking games on outdoor fields with weak Wi-Fi and keeping shared school iPads clean.",
    cards: [
      {
        title: "1. Offline Sideline Tracking & Automatic Sync",
        steps: [
          "Open your match while you still have signal (or pre-load the app on Wi-Fi before leaving campus). Every stat tap, substitution, and clock update saves immediately to your device's local draft cache and Firestore offline cache.",
          "Keep tapping even in Airplane Mode or poor field reception—the top badge switches to Offline Mode and syncs automatically to the cloud as soon as connection returns.",
        ],
      },
      {
        title: "2. Add to Home Screen & Shared Device Sign-Out Wipe",
        steps: [
          "On an iPad or iPhone in Safari, tap Share → Add to Home Screen to install District Soccer Stats as a full-screen sideline app.",
          "When finished using a shared school iPad or Chromebook, always tap Sign Out. District Soccer Stats automatically wipes the local offline Firestore IndexedDB cache and local match drafts so student rosters never remain on shared devices.",
        ],
      },
    ],
  },
  {
    id: "admin",
    label: "League Admin",
    icon: "⚙️",
    adminOnly: true,
    intro:
      "Single Super Admin controls for league configuration, schools, coach/manager invites, Resend email tracking, public privacy scrubbing, and the Feedback Inbox.",
    cards: [
      {
        title: "1. Single Super Admin Console & Privacy Tools",
        steps: [
          "Manage League Name, District Name, Active Season, and default half/OT lengths and player counts under League & Season Settings.",
          "Add or remove district schools and choose unique school colors under District Schools.",
          "Create Coach or Manager invite links (single Super Admin mode prevents creating extra admin accounts), track Resend email delivery status, click 🔄 Check Status, or resend emails.",
          "Click 🧹 Scrub Public Match PII in the top Admin bar anytime to verify and scrub any legacy full last names or grades from existing match documents in one click.",
          "Review incoming coach and manager submissions in the Feedback Inbox (filter by Open / Resolved / All, mark resolved, or delete).",
        ],
        screenshot: {
          src: "/guide/12-league-admin-console.png",
          filename: "12-league-admin-console.png",
          caption:
            "Single Super Admin Console with Scrub Public Match PII, Schools, Coach/Manager Invites, and Feedback Inbox",
          captureTip:
            "Sign in as League Admin and capture the League Admin Console showing the header bar, Scrub Public Match PII button, and admin sections.",
        },
      },
    ],
  },
];

function GuideScreenshot({ screenshot }) {
  const [missing, setMissing] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  if (missing) {
    return (
      <div className="mt-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600 space-y-1">
        <div className="font-bold text-slate-800">
          🖼️ Screenshot Placeholder — {screenshot.filename}
        </div>
        <p>{screenshot.caption}</p>
        {screenshot.captureTip && (
          <p className="text-[11px] text-slate-500 italic">
            Capture tip: {screenshot.captureTip}
          </p>
        )}
      </div>
    );
  }

  return (
    <figure className="mt-3 space-y-1.5">
      <button
        type="button"
        onClick={() => setZoomed(true)}
        className="group block w-full text-left rounded-xl border border-slate-200 overflow-hidden bg-slate-50 hover:border-emerald-500 transition shadow-2xs"
        title="Click to enlarge screenshot"
      >
        <img
          src={screenshot.src}
          alt={screenshot.caption}
          loading="lazy"
          onError={() => setMissing(true)}
          className="w-full h-auto max-h-80 object-cover object-top group-hover:opacity-95 transition"
        />
      </button>
      <figcaption className="text-[11px] text-slate-500 flex items-center justify-between gap-2 px-0.5">
        <span>{screenshot.caption}</span>
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="text-emerald-800 font-bold hover:underline shrink-0"
        >
          Zoom ↗
        </button>
      </figcaption>

      {zoomed && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/85 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setZoomed(false);
          }}
        >
          <div
            className="max-w-5xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs font-bold truncate">
                {screenshot.caption}
              </span>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                className="rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="max-h-[80vh] overflow-auto bg-slate-100 p-3">
              <img
                src={screenshot.src}
                alt={screenshot.caption}
                className="w-full h-auto rounded-lg border border-slate-200 shadow-xs"
              />
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}

function resolveDefaultSection(currentTab, isAdmin) {
  if (currentTab === "roster") return "roster";
  if (currentTab === "schedule") return "schedule";
  if (currentTab === "livePitch") return "live-pitch";
  if (currentTab === "boxScore" || currentTab === "teamStats") return "box-scores";
  if (currentTab === "standings" || currentTab === "records") return "public-privacy";
  if (currentTab === "admin" && isAdmin) return "admin";
  return "getting-started";
}

export default function HelpFeedbackModal({
  userProfile,
  schoolName = "",
  currentTab = "",
  isAdmin = false,
  onOpenPrivacy,
  onClose,
}) {
  const defaultSectionId = resolveDefaultSection(currentTab, isAdmin);
  const [activeSectionId, setActiveSectionId] = useState(defaultSectionId);
  const [searchQuery, setSearchQuery] = useState("");
  const [viewAll, setViewAll] = useState(false);

  // Feedback Form State
  const [fbCategory, setFbCategory] = useState("feature");
  const [fbSubject, setFbSubject] = useState("");
  const [fbMessage, setFbMessage] = useState("");
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbSubmitted, setFbSubmitted] = useState(false);
  const [fbError, setFbError] = useState("");

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const visibleSections = useMemo(
    () => GUIDE_SECTIONS.filter((sec) => !sec.adminOnly || isAdmin),
    [isAdmin]
  );

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleSections;
    return visibleSections
      .map((sec) => {
        const secMatch =
          sec.label.toLowerCase().includes(q) ||
          sec.intro.toLowerCase().includes(q);
        const matchingCards = sec.cards.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.steps.some((st) => st.toLowerCase().includes(q)) ||
            (c.screenshot?.caption || "").toLowerCase().includes(q)
        );
        if (secMatch) return sec;
        if (matchingCards.length > 0) return { ...sec, cards: matchingCards };
        return null;
      })
      .filter(Boolean);
  }, [visibleSections, searchQuery]);

  const isFeedbackView = activeSectionId === FEEDBACK_TAB_ID;

  const displayedSections = useMemo(() => {
    if (isFeedbackView) return [];
    if (viewAll || searchQuery.trim()) return filteredSections;
    const match = filteredSections.find((s) => s.id === activeSectionId);
    return match ? [match] : filteredSections.slice(0, 1);
  }, [isFeedbackView, viewAll, searchQuery, filteredSections, activeSectionId]);

  function openFeedbackTab(presetCategory = "") {
    if (presetCategory) setFbCategory(presetCategory);
    setFbSubmitted(false);
    setFbError("");
    setViewAll(false);
    setSearchQuery("");
    setActiveSectionId(FEEDBACK_TAB_ID);
  }

  async function handleSubmitFeedback(e) {
    e.preventDefault();
    if (!fbMessage.trim()) return;
    setFbSubmitting(true);
    setFbError("");
    try {
      await submitFeedback({
        category: fbCategory,
        subject: fbSubject.trim(),
        message: fbMessage.trim(),
        userId: userProfile?.id || null,
        userName: userProfile?.name || "Coach/Manager",
        userRole: userProfile?.role || "coach",
        schoolId: userProfile?.schoolId || "",
        schoolName: schoolName || userProfile?.schoolName || "",
        currentTab: currentTab || "",
      });
      setFbSubmitted(true);
      setFbSubject("");
      setFbMessage("");
    } catch (err) {
      setFbError(
        err?.message ||
          "Could not save your feedback right now. You can email it directly below."
      );
    } finally {
      setFbSubmitting(false);
    }
  }

  const mailtoHref = `mailto:ddprophoto@gmail.com?subject=${encodeURIComponent(
    `[District Soccer Stats] ${fbCategory.toUpperCase()}: ${fbSubject || "Feedback"}`
  )}&body=${encodeURIComponent(
    `${fbMessage}\n\n---\nUser: ${userProfile?.name || "Staff"} (${userProfile?.role || "coach"})\nSchool: ${schoolName || userProfile?.schoolName || "N/A"}\nScreen: ${currentTab || "N/A"}`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="bg-[#14532d] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
              ❓ Help &amp; Features Guide
            </h2>
            <p className="text-xs text-emerald-100">
              Visual walkthrough, sideline tips, privacy overview &amp; feedback form
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-1.5 text-xs font-bold text-white transition"
              >
                🔒 Privacy Policy
              </button>
            )}
            {!isFeedbackView && (
              <button
                type="button"
                onClick={() => {
                  setViewAll(true);
                  setTimeout(() => window.print(), 150);
                }}
                className="rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-1.5 text-xs font-bold text-white transition"
              >
                🖨️ Print / PDF
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close help modal"
              className="rounded-xl bg-white/15 hover:bg-white/25 px-2.5 py-1 text-lg font-bold text-white leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {/* Search & Section Pills Bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-5 py-3 space-y-2.5 shrink-0 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (isFeedbackView) setActiveSectionId(defaultSectionId);
              }}
              placeholder="Search help topics (e.g. lineup, substitution, halftime, CSV, privacy, Resend)..."
              className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            {!isFeedbackView && (
              <button
                type="button"
                onClick={() => setViewAll((v) => !v)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  viewAll
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {viewAll ? "Showing Full Guide" : "View Full Guide"}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleSections.map((sec) => {
              const isSelected =
                !isFeedbackView &&
                !viewAll &&
                !searchQuery.trim() &&
                displayedSections[0]?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setViewAll(false);
                    setSearchQuery("");
                    setActiveSectionId(sec.id);
                  }}
                  className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition flex items-center gap-1 ${
                    isSelected
                      ? "bg-[#14532d] border-[#14532d] text-white shadow-xs"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span aria-hidden="true">{sec.icon}</span>
                  <span>{sec.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => openFeedbackTab()}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition flex items-center gap-1 ${
                isFeedbackView
                  ? "bg-[#14532d] border-[#14532d] text-white shadow-xs"
                  : "bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100"
              }`}
            >
              <span aria-hidden="true">💡</span>
              <span>Feature / Bug Report</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body: Guide Content OR Feedback Submission Form */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-6 flex-1">
          {isFeedbackView ? (
            <div className="max-w-xl mx-auto space-y-4">
              <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">
                  💬 Recommend a Feature, Report a Bug, or Ask for Help
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Share an idea or report an issue for District Soccer Stats. Your
                  submission goes straight to the League Admin Feedback Inbox.
                </p>
              </div>

              {fbSubmitted ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-3">
                  <div className="text-base font-extrabold text-emerald-900">
                    ✓ Message Received!
                  </div>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    Thank you! Your note has been saved to the League Admin
                    Feedback Inbox for review.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setFbSubmitted(false)}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50"
                    >
                      Send Another
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSectionId(defaultSectionId)}
                      className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-emerald-900 text-white text-xs font-bold shadow-xs"
                    >
                      Back to Help Guide
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitFeedback}
                  className="border border-slate-200 rounded-2xl p-4 sm:p-5 bg-white space-y-3.5 shadow-2xs"
                >
                  {fbError && (
                    <div className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 space-y-1.5">
                      <div>{fbError}</div>
                      <a
                        href={mailtoHref}
                        className="inline-block underline font-bold text-red-800"
                      >
                        Send via Email Instead →
                      </a>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label
                      htmlFor="soccer-fb-category"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Type of Note
                    </label>
                    <select
                      id="soccer-fb-category"
                      value={fbCategory}
                      onChange={(e) => setFbCategory(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    >
                      {FEEDBACK_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="soccer-fb-subject"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Topic / Summary (Optional)
                    </label>
                    <input
                      id="soccer-fb-subject"
                      type="text"
                      value={fbSubject}
                      onChange={(e) => setFbSubject(e.target.value)}
                      placeholder={
                        fbCategory === "bug"
                          ? "e.g., Substitution tap issue on iPad Safari"
                          : "e.g., Add tournament bracket view or new stat shortcut"
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="soccer-fb-details"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Details *
                    </label>
                    <textarea
                      id="soccer-fb-details"
                      rows={5}
                      required
                      value={fbMessage}
                      onChange={(e) => setFbMessage(e.target.value)}
                      placeholder={
                        fbCategory === "bug"
                          ? "Describe what happened, what you expected, and which device/browser you were using..."
                          : "Share your feature recommendation, workflow idea, or what you need help with..."
                      }
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white resize-y focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>

                  <div className="text-[11px] text-slate-400">
                    Context attached:{" "}
                    <span className="font-mono">
                      {schoolName || userProfile?.schoolName
                        ? `${schoolName || userProfile?.schoolName} • `
                        : ""}
                      {userProfile?.role || "coach"}
                      {currentTab ? ` • ${currentTab}` : ""}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveSectionId(defaultSectionId)}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                    >
                      Back to Guide
                    </button>
                    <button
                      type="submit"
                      disabled={fbSubmitting}
                      className="px-4 py-2 rounded-xl bg-[#14532d] hover:bg-emerald-900 text-white text-xs font-bold shadow-xs disabled:opacity-50"
                    >
                      {fbSubmitting ? "Sending..." : "Submit Feedback"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : displayedSections.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <p className="text-sm font-semibold text-slate-600">
                No guide topics matched &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs font-bold text-emerald-800 hover:underline"
              >
                Clear search and show all topics
              </button>
            </div>
          ) : (
            displayedSections.map((section) => (
              <section key={section.id} className="space-y-3.5">
                <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 space-y-0.5">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <span aria-hidden="true">{section.icon}</span>
                    <span>{section.label}</span>
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {section.intro}
                  </p>
                </div>

                <div className="space-y-3.5">
                  {section.cards.map((card, idx) => (
                    <div
                      key={idx}
                      className="border border-slate-200 rounded-xl p-4 bg-white space-y-2 shadow-2xs"
                    >
                      <h4 className="text-sm font-bold text-slate-900">
                        {card.title}
                      </h4>
                      <ol className="list-decimal list-outside pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                        {card.steps.map((step, stepIdx) => (
                          <li key={stepIdx}>{step}</li>
                        ))}
                      </ol>
                      {card.screenshot && (
                        <GuideScreenshot screenshot={card.screenshot} />
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 shrink-0 no-print">
          <div className="flex flex-wrap items-center gap-3">
            <span>Tip: Press Esc anytime to close.</span>
            {!isFeedbackView && (
              <>
                <button
                  type="button"
                  onClick={() => openFeedbackTab("feature")}
                  className="font-bold text-emerald-800 hover:underline"
                >
                  💡 Recommend a Feature
                </button>
                <button
                  type="button"
                  onClick={() => openFeedbackTab("bug")}
                  className="font-bold text-rose-700 hover:underline"
                >
                  🐞 Report a Bug
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-bold text-slate-800 hover:underline"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
