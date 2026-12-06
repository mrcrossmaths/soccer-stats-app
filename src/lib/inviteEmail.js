import { auth } from "./firebase";

export function buildGmailInviteDraftUrl({ to = "", code = "", role = "coach", schoolName = "", divisions = [], inviteUrl = "" }) {
  const divText =
    divisions.length === 2
      ? "Boys & Girls Soccer"
      : divisions[0] === "girls"
      ? "Girls Soccer"
      : divisions[0] === "boys"
      ? "Boys Soccer"
      : "";

  const subject = `You're invited to District Soccer Stats (${String(role).toUpperCase()}${schoolName ? ` — ${schoolName}` : ""})`;
  const body = [
    "Hello,",
    "",
    `You have been invited as a ${String(role).toUpperCase()}${schoolName ? ` for ${schoolName}` : ""}${divText ? ` (${divText})` : ""}.`,
    "",
    "Sign-in / Invite Link:",
    inviteUrl,
    "",
    `Invite Code: ${code}`,
    "",
    "Open the link above and sign in with Google to activate your account.",
  ].join("\n");

  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    to || ""
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function sendInviteEmail({
  to,
  code,
  role,
  schoolName,
  leagueName = "District Soccer League",
  divisions = [],
  inviteUrl,
}) {
  const gmailComposeUrl = buildGmailInviteDraftUrl({
    to,
    code,
    role,
    schoolName,
    divisions,
    inviteUrl,
  });

  try {
    const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : "";
    if (!idToken) {
      return {
        ok: false,
        needsConfig: true,
        gmailComposeUrl,
        error: "Demo mode — copy the invite link or open a Gmail draft.",
      };
    }

    const res = await fetch("/api/send-invite", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        to,
        code,
        role,
        schoolName,
        leagueName,
        divisions,
        inviteUrl,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.sent) {
      return {
        ok: true,
        provider: data.provider || "resend",
        emailId: data.id || "",
        gmailComposeUrl,
      };
    }
    return {
      ok: false,
      needsConfig: Boolean(data.needsConfig),
      gmailComposeUrl,
      error: data.error || "Resend email delivery is not configured yet in Vercel.",
    };
  } catch (err) {
    return {
      ok: false,
      needsConfig: true,
      gmailComposeUrl,
      error: err.message,
    };
  }
}
