export default function PrivacyPolicyPage({
  isSignedIn = false,
  leagueName = "District Soccer Stats",
  onExitPrivacy,
}) {
  const effectiveDate = "December 6, 2026";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-[#14532d] text-white shadow-md no-print">
        <div className="max-w-4xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              {leagueName}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Student Data &amp; Privacy Policy
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onExitPrivacy}
              className="px-3.5 py-1.5 rounded-xl bg-white text-[#14532d] hover:bg-emerald-50 text-xs font-bold shadow-xs transition"
            >
              {isSignedIn ? "← Back to App" : "← Back to Standings"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl w-full mx-auto px-4 py-6 sm:py-8 flex-1">
        <article className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                District Soccer Stats — Student Privacy &amp; K–12 Compliance Notice
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Effective Date: {effectiveDate} • Designed for California K–12
                Public School Athletics
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              Zero Ads • Zero Trackers • Zero Student IDs
            </span>
          </div>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-slate-900">
              1. Purpose &amp; Scope
            </h3>
            <p>
              District Soccer Stats (
              <code className="bg-slate-100 px-1 rounded text-xs">
                soccer.crosstechnow.com
              </code>
              ) is a school-directed athletic stat-tracking and league standings
              application built exclusively for authorized district soccer
              coaches, sideline stat managers, and a single district Super
              Administrator. The application processes limited athletic roster
              and match statistics solely on behalf of participating schools and
              districts.
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-slate-900">
              2. Strict Data Minimization &amp; Public Site Protections
            </h3>
            <p>
              District Soccer Stats enforces strict data minimization both in
              the user interface and inside the cloud database:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-slate-700 pl-1">
              <li>
                <strong>Private School Rosters (Coach/Admin Only):</strong>{" "}
                Stored in an access-controlled{" "}
                <code className="bg-slate-100 px-1 rounded text-xs">
                  players
                </code>{" "}
                collection containing only jersey number, first name, last name,
                grade level, school, and Boys/Girls division. Readable strictly
                by that school&apos;s authorized coaches/managers and the
                district Super Administrator.
              </li>
              <li>
                <strong>
                  Public Live Site (First Name + Last Initial Only):
                </strong>{" "}
                Public Standings, Team Stats, Match Box Scores, League Records,
                and public CSV exports display only{" "}
                <strong>First Name and Last Initial</strong> (for example,{" "}
                <em>Mateo A.</em>). Student{" "}
                <strong>full last names, grade levels, and minutes played</strong>{" "}
                are omitted from public views, and public match database
                documents are automatically sanitized to store only last
                initials (never full last names or grade levels).
              </li>
              <li>
                <strong>Never Collected or Stored:</strong> District or state
                Student ID numbers (SSIDs/Local IDs), dates of birth, home
                addresses, phone numbers, student email addresses, student
                photos, medical/IEP details, or geolocation data. Any Student ID
                column in pasted spreadsheet rosters is automatically discarded
                in the browser and rejected by database security rules.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-slate-900">
              3. Alignment with Federal &amp; California K–12 Privacy Laws
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#14532d]">
                  FERPA &amp; CA AB 1584 (Ed. Code § 49073.1)
                </div>
                <p className="text-xs text-slate-700">
                  All student athletic records remain the exclusive property and
                  under the control of the school or school district. District
                  Soccer Stats acts solely as a school-directed service
                  provider, never uses student data for non-educational
                  purposes, and supports full export, correction, and permanent
                  deletion on request.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#14532d]">
                  COPPA (15 U.S.C. § 6501 et seq.)
                </div>
                <p className="text-xs text-slate-700">
                  Students never create personal accounts or submit personal
                  contact information. Coaches sign in via invite-only school
                  Google accounts. When a coach authorizes a sideline manager
                  using a coach-generated Sideline Access Code, the device uses
                  an ephemeral anonymous session (no email or personal login
                  collected) that the coach can pause or delete instantly.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#14532d]">
                  California SOPIPA (Bus. &amp; Prof. Code § 22584)
                </div>
                <p className="text-xs text-slate-700">
                  District Soccer Stats displays zero advertisements, runs zero
                  third-party analytics or tracking pixels, never sells or rents
                  student data, and never builds behavioral or non-educational
                  profiles of students.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#14532d]">
                  CIPA (Children&apos;s Internet Protection Act)
                </div>
                <p className="text-xs text-slate-700">
                  The application contains no student chat, messaging, social
                  feeds, open forums, or unfiltered external web content. Public
                  pages show strictly school-level standings, scores, and
                  minimized game statistics (First Name + Last Initial only).
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-slate-900">
              4. Access Controls, Single Super Admin &amp; Shared Sideline Devices
            </h3>
            <ul className="list-disc list-inside space-y-1.5 text-slate-700 pl-1">
              <li>
                <strong>Single Super Administrator &amp; School Isolation:</strong>{" "}
                District-wide administrative access is restricted in server-side
                Firestore Security Rules to a single verified Super
                Administrator account. Coaches and managers are invite-only and
                isolated strictly to their assigned school and Boys/Girls
                division—they cannot read another school&apos;s private roster
                or edit another school&apos;s stat sheet.
              </li>
              <li>
                <strong>Instant Sideline Access Code Revocation:</strong>{" "}
                Coaches can pause or delete any Sideline Manager Access Code in
                one click to immediately revoke database write access, and
                unused anonymous sessions auto-expire after 30 days.
              </li>
              <li>
                <strong>Encryption:</strong> All traffic is encrypted in transit
                via HTTPS (TLS) and encrypted at rest by Google Cloud Firestore.
              </li>
              <li>
                <strong>Shared Sideline Device Cache Wipe (with Sync Guard):</strong>{" "}
                Because coaches and managers track matches on outdoor soccer
                fields without Wi-Fi, offline caching is enabled during
                sessions. When a user clicks <strong>Sign Out</strong>, the app
                first verifies that all match stats have synced to the cloud
                (warning the user if the device is still offline so game stats
                are never lost) and then automatically clears the local offline
                Firestore IndexedDB cache and local match drafts so student
                rosters do not linger on shared school iPads or Chromebooks.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-slate-900">
              5. Infrastructure Subprocessors
            </h3>
            <p>
              District Soccer Stats relies on a minimal set of cloud providers
              strictly to operate the service:
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <th className="py-2 px-3">Provider</th>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Student Data Handled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 px-3 font-bold text-slate-900">
                      Google Firebase (Google Cloud)
                    </td>
                    <td className="py-2 px-3">
                      Coach Google Authentication, Ephemeral Sideline Sessions
                      &amp; Cloud Firestore Database
                    </td>
                    <td className="py-2 px-3">
                      Encrypted school rosters (private) &amp; sanitized match
                      stats (First Name + Last Initial only; zero Student IDs)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-bold text-slate-900">
                      Vercel
                    </td>
                    <td className="py-2 px-3">
                      Web application hosting &amp; HTTPS delivery
                    </td>
                    <td className="py-2 px-3">
                      None stored (serves static frontend &amp; coach invite
                      API)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-bold text-slate-900">
                      Resend
                    </td>
                    <td className="py-2 px-3">
                      Transactional invite emails to adult coaches &amp; staff
                    </td>
                    <td className="py-2 px-3">
                      <strong>None</strong> (adult staff email addresses only)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-slate-900">
              6. Data Retention, Deletion &amp; Privacy Contact
            </h3>
            <p>
              Authorized coaches may edit or delete individual players or match
              records at any time, and the district Super Administrator can
              remove any school, roster, or season archive upon request. Upon
              written request from a participating school district or
              termination of service, all district student records will be
              permanently deleted within 30 days.
            </p>
            <p>
              Parents or legal guardians who wish to review, correct, or request
              removal of their student&apos;s athletic roster or match stats
              should contact their school&apos;s coach or athletic director. For
              district IT security reviews, California Student Data Privacy
              Agreement (CSDPA) inquiries, or deletion requests, contact the
              District Soccer Stats Super Administrator at{" "}
              <a
                href="mailto:ddprophoto@gmail.com"
                className="font-bold text-[#14532d] hover:underline"
              >
                ddprophoto@gmail.com
              </a>
              .
            </p>
          </section>
        </article>
      </main>

      <footer className="py-4 px-4 text-center text-[11px] text-slate-500 border-t border-slate-200 bg-white no-print">
        {leagueName} • Student Data &amp; Privacy Policy
      </footer>
    </div>
  );
}
