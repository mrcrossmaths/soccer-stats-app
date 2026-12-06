import { useState } from "react";
import { submitFeedback } from "../lib/dataStore";

export default function HelpFeedbackModal({ userProfile, onClose }) {
  const [tab, setTab] = useState("guide");
  const [category, setCategory] = useState("suggestion");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!message.trim()) return;
    await submitFeedback({
      category,
      subject,
      message,
      userId: userProfile?.id || null,
      userName: userProfile?.name || "Coach/Manager",
      userRole: userProfile?.role || "coach",
      schoolId: userProfile?.schoolId || "",
    });
    setSent(true);
    setSubject("");
    setMessage("");
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-emerald-900 px-5 py-4 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold">❓ Help Guide &amp; Feature / Bug Report</h3>
            <p className="text-xs text-emerald-200">Quick sideline reference for coaches and managers</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white text-2xl font-bold px-2"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("guide")}
            className={`py-3 ${
              tab === "guide"
                ? "bg-white text-emerald-800 border-b-2 border-emerald-700"
                : "text-slate-600"
            }`}
          >
            📖 Sideline Quick Guide
          </button>
          <button
            type="button"
            onClick={() => setTab("feedback")}
            className={`py-3 ${
              tab === "feedback"
                ? "bg-white text-emerald-800 border-b-2 border-emerald-700"
                : "text-slate-600"
            }`}
          >
            💡 Recommend Feature / Report Bug
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm text-slate-700">
          {tab === "guide" ? (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                <h4 className="font-extrabold text-emerald-950">⚽ Live Pitch Stat Tracking</h4>
                <ul className="list-disc pl-5 mt-1.5 space-y-1 text-emerald-900">
                  <li>
                    <strong>Tap any player on the field</strong> to log Goals (auto-adds SOG &amp; SH and prompts for Assist!), Shots on Goal, Shots, Assists, Steals/Tackles, Cards, or GK Saves/Goals Allowed.
                  </li>
                  <li>
                    <strong>Tap any Bench player</strong>, then tap a player on the field to substitute them immediately and log the minute.
                  </li>
                  <li>
                    <strong>Minutes Played:</strong> Press <em>Kickoff</em> to run the half clock. Field players accumulate field minutes and the GK slot automatically tracks Goalkeeper minutes for GAA &amp; Shutouts!
                  </li>
                </ul>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <h4 className="font-extrabold text-slate-900">✏️ Custom Formations &amp; Field Sizes</h4>
                <p className="mt-1 text-slate-600">
                  Switch between 11v11, 9v9, 7v7, or custom player counts. Click{" "}
                  <strong>Customize Formation (Drag)</strong> to drag players anywhere on the pitch, rename position labels, and save reusable custom formations for your school.
                </p>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5">
                <h4 className="font-extrabold text-amber-950">📶 Offline Sideline Support</h4>
                <p className="mt-1 text-amber-900">
                  Poor field reception? Keep tapping! Every stat, sub, and clock update saves immediately to your device and syncs automatically when connection returns.
                </p>
              </div>

              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5">
                <h4 className="font-extrabold text-sky-950">🔒 Student Privacy on Public Site</h4>
                <p className="mt-1 text-sky-900">
                  Coaches and managers see full player names, grades, and minutes played for their own team. The public League Standings, Team Stats, Box Scores, and Records pages automatically display only{" "}
                  <strong>First Name and Last Initial</strong> (with player grade levels and minutes played hidden).
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {sent && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
                  ✓ Thank you! Your feedback was sent to the League Admin inbox.
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="suggestion">Feature Recommendation</option>
                  <option value="bug">Bug / Issue Report</option>
                  <option value="question">Question</option>
                  <option value="help">Need Help</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Details</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the feature idea or bug you ran into..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 text-sm"
              >
                Send to League Admin
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
