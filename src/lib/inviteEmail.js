import { auth } from "./firebase";

export function buildGmailInviteDraftUrl({
  to = "",
  code = "",
  role = "coach",
  schoolName = "",
  divisions = [],
  inviteUrl = "",
}) {
  const divText =
    divisions.length === 2
      ? "Boys & Girls Soccer"
      : divisions[0] === "girls"
      ? "Girls Soccer"
      : divisions[0] === "boys"
      ? "Boys Soccer"
      : "";

  const subject = `You're invited to District Soccer Stats (${String(role).toUpperCase()}${
    schoolName ? ` — ${schoolName}` : ""
  })`;
  const body = [
    "Hello,",
    "",
    `You have been invited as a ${String(role).toUpperCase()}${
      schoolName ? ` for ${schoolName}` : ""
    }${divText ? ` (${divText})` : ""}.`,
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
  const now = new Date().toISOString();

  try {
    const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : "";
    if (!idToken) {
      return {
        ok: false,
        needsConfig: true,
        gmailComposeUrl,
        emailLog: {
          provider: "none",
          status: "not_configured",
          emailId: "",
          sentAt: "",
          checkedAt: now,
          error: "",
          note: "Local Demo Mode — live Resend emails send when signed into Firebase.",
        },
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
      const emailLog = {
        provider: data.provider || "resend",
        status: data.status || "sent",
        emailId: data.id || "",
        sentAt: data.sentAt || now,
        checkedAt: data.checkedAt || now,
        error: "",
        note: "",
      };
      return {
        ok: true,
        provider: emailLog.provider,
        emailId: emailLog.emailId,
        emailLog,
        gmailComposeUrl,
      };
    }

    const needsConfig = Boolean(data.needsConfig);
    const errMsg =
      data.error || "Resend email delivery is not configured yet in Vercel.";
    const emailLog = {
      provider: data.provider || (needsConfig ? "none" : "resend"),
      status: needsConfig ? "not_configured" : "failed",
      emailId: "",
      sentAt: data.sentAt || "",
      checkedAt: now,
      error: errMsg,
      note: "",
    };
    return {
      ok: false,
      needsConfig,
      emailLog,
      gmailComposeUrl,
      error: errMsg,
    };
  } catch (err) {
    const errMsg = err?.message || "Could not reach /api/send-invite.";
    return {
      ok: false,
      needsConfig: true,
      emailLog: {
        provider: "resend",
        status: "failed",
        emailId: "",
        sentAt: "",
        checkedAt: now,
        error: errMsg,
        note: "",
      },
      gmailComposeUrl,
      error: errMsg,
    };
  }
}

export async function checkResendEmailStatus(emailId, existingLog = {}) {
  const now = new Date().toISOString();
  try {
    const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : "";
    if (!idToken) {
      return {
        ok: false,
        error: "Sign in to live Firebase to check Resend delivery status.",
      };
    }

    const res = await fetch(
      `/api/send-invite?emailId=${encodeURIComponent(emailId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      return {
        ok: true,
        emailLog: {
          provider: "resend",
          status: data.status || existingLog.status || "sent",
          emailId: data.id || emailId,
          sentAt: data.sentAt || existingLog.sentAt || now,
          checkedAt: data.checkedAt || now,
          error: "",
          note: "",
        },
      };
    }

    // Never overwrite a previously accepted email to "failed" if the API key is send-only!
    if (data.restrictedKey) {
      return {
        ok: false,
        restrictedKey: true,
        error: data.error,
        emailLog: {
          provider: "resend",
          status: existingLog.status || "sent",
          emailId: existingLog.emailId || emailId,
          sentAt: existingLog.sentAt || "",
          checkedAt: data.checkedAt || now,
          error: "",
          note: data.error || "Send-only Resend key (email was accepted; use a Full Access key for live delivery tracking).",
        },
      };
    }

    return {
      ok: false,
      error: data.error || `Resend status lookup failed (HTTP ${res.status}).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Could not check Resend status.",
    };
  }
}

export function formatEmailLogTimestamp(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getEmailStatusBadgeMeta(emailLog) {
  const st = String(emailLog?.status || "").toLowerCase();
  if (st === "delivered" || st === "opened" || st === "clicked") {
    return {
      label: `Resend: ${st.charAt(0).toUpperCase() + st.slice(1)}`,
      cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
    };
  }
  if (st === "sent") {
    return {
      label: "Resend: Sent",
      cls: "bg-sky-100 text-sky-800 border-sky-200",
    };
  }
  if (st === "bounced" || st === "complained" || st === "failed") {
    return {
      label: `Resend: ${st.charAt(0).toUpperCase() + st.slice(1)}`,
      cls: "bg-red-100 text-red-800 border-red-200",
    };
  }
  if (st === "delivery_delayed") {
    return {
      label: "Resend: Delayed",
      cls: "bg-amber-100 text-amber-900 border-amber-200",
    };
  }
  if (st === "not_configured") {
    return {
      label: "Email Not Configured",
      cls: "bg-amber-100 text-amber-900 border-amber-200",
    };
  }
  return null;
}
