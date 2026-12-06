// Parses CSV, TSV, or Excel/Sheets copy-paste into soccer roster rows.
// Supports headers: Jersey / #, First Name, Last Name, Player Name ("Last, First" or "First Last"), Grade, Position.
// K-12 Privacy: Any Student ID / Stu Id / SSID / DOB / Email / Phone / Address columns are explicitly discarded.

function isSensitiveIgnoredHeader(headerLower) {
  const h = String(headerLower || "").trim().toLowerCase();
  return [
    "stu id",
    "stuid",
    "student id",
    "student_id",
    "studentid",
    "ssid",
    "local id",
    "id number",
    "id num",
    "dob",
    "birth",
    "email",
    "phone",
    "address",
  ].some((kw) => h.includes(kw));
}

function splitLine(line, delimiter) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizePosition(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (!s) return "MID";
  if (s.includes("GK") || s.includes("KEEP") || s.includes("GOAL")) return "GK";
  if (s.includes("DEF") || s.includes("BACK") || s === "CB" || s === "LB" || s === "RB" || s === "D") return "DEF";
  if (s.includes("FWD") || s.includes("FORW") || s.includes("STR") || s === "ST" || s === "LW" || s === "RW" || s === "F") return "FWD";
  return "MID";
}

function normalizeGrade(raw) {
  const m = String(raw || "").match(/\d+/);
  return m ? m[0] : "";
}

function normalizeJersey(raw) {
  const m = String(raw || "").match(/\d+/);
  return m ? String(Number(m[0])) : "";
}

function splitFullName(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return { firstName: "", lastName: "" };
  if (clean.includes(",")) {
    const [last, ...rest] = clean.split(",");
    return {
      firstName: rest.join(" ").trim(),
      lastName: last.trim(),
    };
  }
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export function parseRosterText(rawText) {
  const lines = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const firstCols = splitLine(lines[0], delimiter).map((c) => c.toLowerCase());

  const hasHeader = firstCols.some((c) =>
    ["first", "last", "name", "jersey", "#", "number", "grade", "pos", "position"].some((kw) =>
      c.includes(kw)
    )
  );

  let idxJersey = -1;
  let idxFirst = -1;
  let idxLast = -1;
  let idxName = -1;
  let idxGrade = -1;
  let idxPos = -1;

  if (hasHeader) {
    firstCols.forEach((h, i) => {
      if (isSensitiveIgnoredHeader(h)) return;
      if (idxJersey === -1 && (h === "#" || h.includes("jersey") || h.includes("num"))) idxJersey = i;
      else if (idxFirst === -1 && h.includes("first")) idxFirst = i;
      else if (idxLast === -1 && h.includes("last")) idxLast = i;
      else if (idxName === -1 && h.includes("name")) idxName = i;
      else if (idxGrade === -1 && (h.includes("grade") || h === "gr" || h === "yr")) idxGrade = i;
      else if (idxPos === -1 && h.includes("pos")) idxPos = i;
    });
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const parsed = [];

  for (const line of dataLines) {
    const cols = splitLine(line, delimiter);
    if (cols.every((c) => !c)) continue;

    let jerseyNumber = "";
    let firstName = "";
    let lastName = "";
    let grade = "";
    let primaryPosition = "MID";

    if (hasHeader) {
      if (idxJersey >= 0) jerseyNumber = normalizeJersey(cols[idxJersey]);
      if (idxFirst >= 0) firstName = (cols[idxFirst] || "").trim();
      if (idxLast >= 0) lastName = (cols[idxLast] || "").trim();
      if ((!firstName || !lastName) && idxName >= 0) {
        const split = splitFullName(cols[idxName]);
        if (!firstName) firstName = split.firstName;
        if (!lastName) lastName = split.lastName;
      }
      if (idxGrade >= 0) grade = normalizeGrade(cols[idxGrade]);
      if (idxPos >= 0) primaryPosition = normalizePosition(cols[idxPos]);
    } else {
      // Heuristic without header:
      // If col 0 is numeric -> [#, First, Last, Grade, Pos] or [#, Full Name, Grade, Pos]
      if (/^\d{1,3}$/.test(cols[0])) {
        jerseyNumber = normalizeJersey(cols[0]);
        if (cols.length >= 3 && !/^\d+$/.test(cols[2]) && !["GK", "DEF", "MID", "FWD"].includes(cols[2].toUpperCase())) {
          firstName = cols[1] || "";
          lastName = cols[2] || "";
          grade = normalizeGrade(cols[3]);
          primaryPosition = normalizePosition(cols[4]);
        } else {
          const split = splitFullName(cols[1]);
          firstName = split.firstName;
          lastName = split.lastName;
          grade = normalizeGrade(cols[2]);
          primaryPosition = normalizePosition(cols[3]);
        }
      } else if (cols.length >= 2 && !/^\d+$/.test(cols[1])) {
        firstName = cols[0] || "";
        lastName = cols[1] || "";
        grade = normalizeGrade(cols[2]);
        primaryPosition = normalizePosition(cols[3]);
      } else {
        const split = splitFullName(cols[0]);
        firstName = split.firstName;
        lastName = split.lastName;
        grade = normalizeGrade(cols[1]);
        primaryPosition = normalizePosition(cols[2]);
      }
    }

    if (!firstName && !lastName) continue;

    parsed.push({
      jerseyNumber: jerseyNumber || String(parsed.length + 1),
      firstName,
      lastName,
      grade: grade || "8",
      primaryPosition,
    });
  }

  return parsed;
}
