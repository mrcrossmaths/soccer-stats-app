export const DEFAULT_LEAGUE_GREEN = "#14532d";
export const ADMIN_BLACK = "#111827";

export const SUPER_ADMIN_EMAIL = "ddprophoto@gmail.com";

export const SUPER_ADMIN_EMAILS = (
  import.meta.env.VITE_SUPER_ADMIN_EMAILS || SUPER_ADMIN_EMAIL
)
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const DIVISIONS = [
  { id: "boys", label: "Boys", shortLabel: "Boys", icon: "⚽" },
  { id: "girls", label: "Girls", shortLabel: "Girls", icon: "⚽" },
];

export const GRADES = ["6", "7", "8", "9", "10", "11", "12"];

export const POSITIONS = [
  { id: "GK", label: "Goalkeeper", color: "#d97706" },
  { id: "DEF", label: "Defender", color: "#2563eb" },
  { id: "MID", label: "Midfielder", color: "#16a34a" },
  { id: "FWD", label: "Forward", color: "#dc2626" },
];

export const MATCH_PERIODS = [
  { id: "pre", label: "Pre-Game", short: "PRE" },
  { id: "h1", label: "1st Half", short: "1ST" },
  { id: "ht", label: "Halftime", short: "HT" },
  { id: "h2", label: "2nd Half", short: "2ND" },
  { id: "ot1", label: "Overtime 1", short: "OT1" },
  { id: "ot2", label: "Overtime 2", short: "OT2" },
  { id: "pk", label: "Penalty Shootout", short: "PKs" },
  { id: "final", label: "Final", short: "FINAL" },
];

// Matches xc-timing-app's 28-color unique school palette
export const TEAM_COLOR_PALETTE = [
  { hex: "#7F1D1D", name: "Deep Maroon" },
  { hex: "#991B1B", name: "Crimson" },
  { hex: "#DC2626", name: "Scarlet Red" },
  { hex: "#F43F5E", name: "Rose Red" },
  { hex: "#9A3412", name: "Burnt Orange" },
  { hex: "#EA580C", name: "Bright Orange" },
  { hex: "#D97706", name: "Athletic Gold" },
  { hex: "#EAB308", name: "Vegas Yellow" },
  { hex: "#14532D", name: "Hunter Green" },
  { hex: "#15803D", name: "Forest Green" },
  { hex: "#16A34A", name: "Kelly Green" },
  { hex: "#65A30D", name: "Lime Green" },
  { hex: "#115E59", name: "Deep Teal" },
  { hex: "#0D9488", name: "Turquoise Teal" },
  { hex: "#0891B2", name: "Ocean Cyan" },
  { hex: "#0284C7", name: "Carolina Blue" },
  { hex: "#172554", name: "Midnight Navy" },
  { hex: "#1E3A8A", name: "Classic Navy" },
  { hex: "#1D4ED8", name: "Royal Blue" },
  { hex: "#3B82F6", name: "Cobalt Blue" },
  { hex: "#4C1D95", name: "Deep Violet" },
  { hex: "#6D28D9", name: "Royal Purple" },
  { hex: "#9333EA", name: "Orchid Purple" },
  { hex: "#BE185D", name: "Berry Magenta" },
  { hex: "#111827", name: "Jet Black" },
  { hex: "#374151", name: "Charcoal Gray" },
  { hex: "#64748B", name: "Steel Silver" },
  { hex: "#78350F", name: "Bronze Brown" },
];

export function formatPlayerName(firstName, lastName, publicOnly = false) {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();
  if (!publicOnly) {
    return `${first} ${last}`.trim() || "Unknown Player";
  }
  if (!last) return first || "Player";
  const initial = last.replace(/\.+$/, "").charAt(0).toUpperCase();
  return `${first} ${initial}.`.trim();
}

export function formatPitchShortName(firstName, lastName, publicOnly = false) {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();
  if (publicOnly) {
    return formatPlayerName(first, last, true);
  }
  if (!last) return first;
  if (last.length <= 10) return last;
  return `${first.charAt(0)}. ${last.slice(0, 9)}`;
}

export function formatGradeLabel(grade) {
  const g = String(grade || "").trim();
  if (!g) return "";
  if (/^\d+$/.test(g)) {
    const n = Number(g);
    const suffix = n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th";
    return `${n}${suffix}`;
  }
  return g;
}

export function formatDivisionLabel(division) {
  return division === "girls" ? "Girls" : "Boys";
}

export function parseHexColor(hex) {
  if (typeof hex !== "string") return null;
  const clean = hex.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    hex: clean.toLowerCase(),
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

export function getRelativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function shiftHexBrightness({ r, g, b }, delta) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = clamp(delta >= 0 ? r + (255 - r) * delta : r * (1 + delta));
  const ng = clamp(delta >= 0 ? g + (255 - g) * delta : g * (1 + delta));
  const nb = clamp(delta >= 0 ? b + (255 - b) * delta : b * (1 + delta));
  const toHex = (n) => n.toString(16).padStart(2, "0");
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

export function buildHeaderTheme(baseHex) {
  const parsed = parseHexColor(baseHex) || parseHexColor(DEFAULT_LEAGUE_GREEN);
  const lum = getRelativeLuminance(parsed);
  const isLightHeader = lum > 0.22;

  const subBg =
    parsed.hex === DEFAULT_LEAGUE_GREEN
      ? "#166534"
      : lum < 0.04
      ? shiftHexBrightness(parsed, 0.09)
      : shiftHexBrightness(parsed, -0.14);

  const subParsed = parseHexColor(subBg) || parsed;
  const isLightSub = getRelativeLuminance(subParsed) > 0.22;

  return {
    headerBg: parsed.hex,
    headerText: isLightHeader ? "#111827" : "#ffffff",
    subText: isLightHeader ? "rgba(17, 24, 39, 0.75)" : "rgba(255, 255, 255, 0.82)",
    subBg,
    idleTabText: isLightSub ? "rgba(17, 24, 39, 0.85)" : "rgba(255, 255, 255, 0.88)",
    activePillBg: isLightSub ? "#111827" : "#ffffff",
    activePillText: isLightSub ? "#ffffff" : isLightHeader ? subBg : parsed.hex,
    badgeBg: isLightHeader ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.14)",
    badgeBorder: isLightHeader ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.26)",
  };
}

export function getReadableAccentText(hex) {
  const parsed = parseHexColor(hex);
  if (!parsed) return "#15803d";
  const lum = getRelativeLuminance(parsed);
  if (lum <= 0.24) return parsed.hex;
  const factor = 0.55;
  const toHex = (n) =>
    Math.max(0, Math.min(255, Math.round(n * factor)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`;
}

export function resizeLogoFile(file, maxSize = 200) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = (height * maxSize) / width;
          width = maxSize;
        } else if (height > maxSize) {
          width = (width * maxSize) / height;
          height = maxSize;
        }
        canvas.width = Math.round(width);
        canvas.height = Math.round(height);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png", 0.85));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export function generateCode(length = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}
