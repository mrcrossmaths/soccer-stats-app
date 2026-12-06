function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function verifyFirebaseIdToken(idToken, apiKey) {
  if (!idToken || !apiKey) {
    return { ok: false, reason: "Missing authentication token or Firebase API key." };
  }
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!resp.ok) {
    return { ok: false, reason: "Invalid or expired Firebase ID token." };
  }
  const data = await resp.json().catch(() => ({}));
  const user = data?.users?.[0];
  const email = String(user?.email || "").trim().toLowerCase();
  if (!user?.localId || !email) {
    return { ok: false, reason: "Only signed-in Google coaches or admins can send invite emails." };
  }
  return { ok: true, uid: user.localId, email };
}

function buildInviteEmailContent({ to, code, role, schoolName, divisions = [], inviteUrl, leagueName }) {
  const safeLeague = leagueName || "District Soccer League";
  const safeRole = String(role || "coach").toUpperCase();
  const safeSchool = schoolName || safeLeague;
  const divText =
    divisions.length === 2
      ? "Boys & Girls Soccer"
      : divisions[0] === "girls"
      ? "Girls Soccer"
      : divisions[0] === "boys"
      ? "Boys Soccer"
      : "";

  const subject = `You're invited to ${safeLeague} (${safeRole}${schoolName ? ` — ${schoolName}` : ""})`;
  const text = [
    "Hello,",
    "",
    `You have been invited as a ${safeRole} for ${safeSchool}${divText ? ` (${divText})` : ""} on ${safeLeague}.`,
    "",
    `Activate your account here: ${inviteUrl}`,
    `Invite Code: ${code}`,
    "",
    `Open the link above and click "Continue with Google" using ${to || "your school Google email"}.`,
    "",
    `— ${safeLeague}`,
  ].join("\n");

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; background: #f8fafc; padding: 24px; border-radius: 16px;">
      <div style="background: #14532d; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #bbf7d0; font-weight: 700;">
          ${escapeHtml(safeLeague)}
        </div>
        <h1 style="margin: 6px 0 0; font-size: 22px; font-weight: 800;">
          Your ${escapeHtml(safeRole)} Invite Is Ready
        </h1>
      </div>
      <div style="background: #ffffff; padding: 24px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="margin: 0 0 12px; font-size: 15px;">Hello,</p>
        <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.5;">
          You have been invited as a <strong>${escapeHtml(safeRole)}</strong> for
          <strong>${escapeHtml(safeSchool)}</strong>${divText ? ` (<strong>${escapeHtml(divText)}</strong>)` : ""}.
        </p>
        <div style="margin: 24px 0; text-align: center;">
          <a href="${escapeHtml(inviteUrl)}" style="display: inline-block; background: #15803d; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 12px 24px; border-radius: 10px;">
            Accept Invite &amp; Sign In with Google
          </a>
        </div>
        <div style="background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; text-align: center; margin-bottom: 16px;">
          <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700;">Invite Code</div>
          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 20px; font-weight: 800; letter-spacing: 0.14em; color: #0f172a; margin-top: 4px;">
            ${escapeHtml(code)}
          </div>
        </div>
        <p style="margin: 0 0 12px; font-size: 13px; color: #334155; line-height: 1.5;">
          Click the button above and sign in with Google${to ? ` using <strong>${escapeHtml(to)}</strong>` : ""}.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
          Direct link: <a href="${escapeHtml(inviteUrl)}" style="color: #15803d;">${escapeHtml(inviteUrl)}</a>
        </p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function fetchResendEmailDetails(resendKey, emailId) {
  const resp = await fetch(
    `https://api.resend.com/emails/${encodeURIComponent(emailId)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${resendKey}` },
    }
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const rawMsg = String(data?.message || "");
    const restrictedKey = /restricted to only send emails/i.test(rawMsg);
    return {
      ok: false,
      statusCode: resp.status,
      restrictedKey,
      error: restrictedKey
        ? 'Your Resend API key is set to "Sending access" only. Email accepted by Resend; live delivery lookups require a "Full access" API key.'
        : rawMsg || `Resend status lookup failed (HTTP ${resp.status}).`,
    };
  }
  return {
    ok: true,
    id: data?.id || emailId,
    lastEvent: String(data?.last_event || "sent").toLowerCase(),
    createdAt: data?.created_at || "",
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const authHeader = String(req.headers.authorization || "");
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const apiKey = process.env.VITE_FIREBASE_API_KEY || "";

  const verified = await verifyFirebaseIdToken(idToken, apiKey);
  if (!verified.ok) {
    return res.status(403).json({ error: verified.reason });
  }

  // GET /api/send-invite?emailId=<id> — Live delivery status lookup from Resend
  if (req.method === "GET") {
    const emailId = String(req.query?.emailId || "").trim();
    if (!emailId) {
      return res.status(400).json({ error: "Missing emailId query parameter." });
    }
    const resendKey = process.env.RESEND_API_KEY || "";
    if (!resendKey) {
      return res.status(400).json({
        ok: false,
        error: "RESEND_API_KEY is not configured in Vercel environment variables.",
      });
    }
    const lookup = await fetchResendEmailDetails(resendKey, emailId);
    const checkedAt = new Date().toISOString();
    if (!lookup.ok) {
      return res.status(lookup.statusCode || 502).json({
        ok: false,
        provider: "resend",
        id: emailId,
        restrictedKey: Boolean(lookup.restrictedKey),
        checkedAt,
        error: lookup.error,
      });
    }
    return res.status(200).json({
      ok: true,
      provider: "resend",
      id: lookup.id,
      status: lookup.lastEvent || "sent",
      sentAt: lookup.createdAt || checkedAt,
      checkedAt,
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const to = String(body.to || "").trim().toLowerCase();
  const code = String(body.code || "").trim().toUpperCase();
  const role = String(body.role || "coach").trim().toLowerCase();
  const schoolName = String(body.schoolName || "").trim();
  const leagueName = String(body.leagueName || "").trim();
  const divisions = Array.isArray(body.divisions) ? body.divisions : [];
  const inviteUrl = String(body.inviteUrl || "").trim();

  if (!to || !to.includes("@")) {
    return res.status(400).json({ error: "Valid recipient email is required." });
  }
  if (!code || !inviteUrl) {
    return res.status(400).json({ error: "Missing invite code or invite URL." });
  }

  const { subject, text, html } = buildInviteEmailContent({
    to,
    code,
    role,
    schoolName,
    divisions,
    inviteUrl,
    leagueName,
  });

  // Provider 1: Resend API (RESEND_API_KEY + optional RESEND_FROM)
  const resendKey = process.env.RESEND_API_KEY || "";
  if (resendKey) {
    const attemptAt = new Date().toISOString();
    const fromAddr =
      process.env.RESEND_FROM ||
      process.env.INVITE_FROM_EMAIL ||
      "District Soccer Stats <onboarding@resend.dev>";

    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [to],
        reply_to: verified.email,
        subject,
        text,
        html,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const errDetail = data?.message
        ? data?.name
          ? `${data.name}: ${data.message}`
          : data.message
        : `Resend failed to deliver email (HTTP ${resp.status}).`;
      return res.status(502).json({
        sent: false,
        provider: "resend",
        status: "failed",
        sentAt: attemptAt,
        error: errDetail,
      });
    }

    // Immediately query Resend for official created_at & last_event status if key allows
    let sentAt = attemptAt;
    let lastEvent = "sent";
    if (data?.id) {
      try {
        const details = await fetchResendEmailDetails(resendKey, data.id);
        if (details.ok) {
          if (details.createdAt) sentAt = details.createdAt;
          if (details.lastEvent) lastEvent = details.lastEvent;
        }
      } catch {
        // Non-fatal: email was already accepted by Resend
      }
    }

    return res.status(200).json({
      sent: true,
      provider: "resend",
      id: data?.id || "",
      status: lastEvent,
      sentAt,
      checkedAt: new Date().toISOString(),
    });
  }

  // Provider 2: Gmail / SMTP via Nodemailer (optional fallback)
  const smtpUser = process.env.GMAIL_USER || process.env.SMTP_USER || "";
  const smtpPass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || "";
  const smtpHost = process.env.SMTP_HOST || (process.env.GMAIL_USER ? "smtp.gmail.com" : "");
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const nodemailerMod = await import("nodemailer");
      const nodemailer = nodemailerMod.default || nodemailerMod;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: process.env.INVITE_FROM_EMAIL || `District Soccer Stats <${smtpUser}>`,
        to,
        replyTo: verified.email,
        subject,
        text,
        html,
      });
      return res.status(200).json({
        sent: true,
        provider: "smtp",
        status: "sent",
        sentAt: new Date().toISOString(),
      });
    } catch (err) {
      return res.status(502).json({
        sent: false,
        provider: "smtp",
        error: err?.message || "SMTP failed to send invite email.",
      });
    }
  }

  return res.status(200).json({
    sent: false,
    needsConfig: true,
    error: "RESEND_API_KEY is not configured yet in Vercel environment variables.",
  });
}
