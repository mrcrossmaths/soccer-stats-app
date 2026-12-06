// Preset soccer formations for 11v11, 9v9, 7v7, plus custom player count builder.
// Coordinates use percentages: x = 0..100 (left to right), y = 0..100 (top attacking goal -> bottom GK).

export const PRESET_FORMATIONS = [
  // ============== 11v11 ==============
  {
    id: "11-4-4-2",
    name: "4-4-2 Classic",
    playerCount: 11,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lb", label: "LB", role: "DEF", x: 16, y: 73 },
      { id: "lcb", label: "CB", role: "DEF", x: 38, y: 75 },
      { id: "rcb", label: "CB", role: "DEF", x: 62, y: 75 },
      { id: "rb", label: "RB", role: "DEF", x: 84, y: 73 },
      { id: "lm", label: "LM", role: "MID", x: 16, y: 49 },
      { id: "lcm", label: "CM", role: "MID", x: 38, y: 52 },
      { id: "rcm", label: "CM", role: "MID", x: 62, y: 52 },
      { id: "rm", label: "RM", role: "MID", x: 84, y: 49 },
      { id: "lst", label: "ST", role: "FWD", x: 37, y: 21 },
      { id: "rst", label: "ST", role: "FWD", x: 63, y: 21 },
    ],
  },
  {
    id: "11-4-3-3",
    name: "4-3-3 Attack",
    playerCount: 11,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lb", label: "LB", role: "DEF", x: 15, y: 73 },
      { id: "lcb", label: "CB", role: "DEF", x: 38, y: 76 },
      { id: "rcb", label: "CB", role: "DEF", x: 62, y: 76 },
      { id: "rb", label: "RB", role: "DEF", x: 85, y: 73 },
      { id: "lcm", label: "CM", role: "MID", x: 28, y: 50 },
      { id: "cdm", label: "CDM", role: "MID", x: 50, y: 56 },
      { id: "rcm", label: "CM", role: "MID", x: 72, y: 50 },
      { id: "lw", label: "LW", role: "FWD", x: 19, y: 24 },
      { id: "st", label: "ST", role: "FWD", x: 50, y: 17 },
      { id: "rw", label: "RW", role: "FWD", x: 81, y: 24 },
    ],
  },
  {
    id: "11-4-2-3-1",
    name: "4-2-3-1 Modern",
    playerCount: 11,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lb", label: "LB", role: "DEF", x: 15, y: 74 },
      { id: "lcb", label: "CB", role: "DEF", x: 38, y: 77 },
      { id: "rcb", label: "CB", role: "DEF", x: 62, y: 77 },
      { id: "rb", label: "RB", role: "DEF", x: 85, y: 74 },
      { id: "lcdm", label: "CDM", role: "MID", x: 37, y: 58 },
      { id: "rcdm", label: "CDM", role: "MID", x: 63, y: 58 },
      { id: "lam", label: "LW", role: "MID", x: 19, y: 38 },
      { id: "cam", label: "CAM", role: "MID", x: 50, y: 38 },
      { id: "ram", label: "RW", role: "MID", x: 81, y: 38 },
      { id: "st", label: "ST", role: "FWD", x: 50, y: 17 },
    ],
  },
  {
    id: "11-3-5-2",
    name: "3-5-2 Wingbacks",
    playerCount: 11,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lcb", label: "CB", role: "DEF", x: 26, y: 75 },
      { id: "cb", label: "CB", role: "DEF", x: 50, y: 77 },
      { id: "rcb", label: "CB", role: "DEF", x: 74, y: 75 },
      { id: "lwb", label: "LWB", role: "MID", x: 13, y: 50 },
      { id: "lcm", label: "CM", role: "MID", x: 33, y: 53 },
      { id: "cdm", label: "CDM", role: "MID", x: 50, y: 58 },
      { id: "rcm", label: "CM", role: "MID", x: 67, y: 53 },
      { id: "rwb", label: "RWB", role: "MID", x: 87, y: 50 },
      { id: "lst", label: "ST", role: "FWD", x: 36, y: 21 },
      { id: "rst", label: "ST", role: "FWD", x: 64, y: 21 },
    ],
  },
  {
    id: "11-4-5-1",
    name: "4-5-1 Compact",
    playerCount: 11,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lb", label: "LB", role: "DEF", x: 15, y: 74 },
      { id: "lcb", label: "CB", role: "DEF", x: 38, y: 76 },
      { id: "rcb", label: "CB", role: "DEF", x: 62, y: 76 },
      { id: "rb", label: "RB", role: "DEF", x: 85, y: 74 },
      { id: "lm", label: "LM", role: "MID", x: 14, y: 47 },
      { id: "lcm", label: "CM", role: "MID", x: 33, y: 52 },
      { id: "cdm", label: "CDM", role: "MID", x: 50, y: 57 },
      { id: "rcm", label: "CM", role: "MID", x: 67, y: 52 },
      { id: "rm", label: "RM", role: "MID", x: 86, y: 47 },
      { id: "st", label: "ST", role: "FWD", x: 50, y: 20 },
    ],
  },
  {
    id: "11-5-3-2",
    name: "5-3-2 Defensive",
    playerCount: 11,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lwb", label: "LWB", role: "DEF", x: 13, y: 69 },
      { id: "lcb", label: "CB", role: "DEF", x: 31, y: 76 },
      { id: "cb", label: "CB", role: "DEF", x: 50, y: 78 },
      { id: "rcb", label: "CB", role: "DEF", x: 69, y: 76 },
      { id: "rwb", label: "RWB", role: "DEF", x: 87, y: 69 },
      { id: "lcm", label: "CM", role: "MID", x: 28, y: 48 },
      { id: "cm", label: "CM", role: "MID", x: 50, y: 52 },
      { id: "rcm", label: "CM", role: "MID", x: 72, y: 48 },
      { id: "lst", label: "ST", role: "FWD", x: 37, y: 21 },
      { id: "rst", label: "ST", role: "FWD", x: 63, y: 21 },
    ],
  },

  // ============== 9v9 ==============
  {
    id: "9-3-3-2",
    name: "3-3-2 (9v9)",
    playerCount: 9,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lb", label: "LB", role: "DEF", x: 22, y: 73 },
      { id: "cb", label: "CB", role: "DEF", x: 50, y: 75 },
      { id: "rb", label: "RB", role: "DEF", x: 78, y: 73 },
      { id: "lm", label: "LM", role: "MID", x: 20, y: 48 },
      { id: "cm", label: "CM", role: "MID", x: 50, y: 51 },
      { id: "rm", label: "RM", role: "MID", x: 80, y: 48 },
      { id: "lst", label: "ST", role: "FWD", x: 36, y: 22 },
      { id: "rst", label: "ST", role: "FWD", x: 64, y: 22 },
    ],
  },
  {
    id: "9-3-2-3",
    name: "3-2-3 (9v9)",
    playerCount: 9,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lb", label: "LB", role: "DEF", x: 22, y: 73 },
      { id: "cb", label: "CB", role: "DEF", x: 50, y: 76 },
      { id: "rb", label: "RB", role: "DEF", x: 78, y: 73 },
      { id: "lcm", label: "CM", role: "MID", x: 35, y: 50 },
      { id: "rcm", label: "CM", role: "MID", x: 65, y: 50 },
      { id: "lw", label: "LW", role: "FWD", x: 20, y: 25 },
      { id: "st", label: "ST", role: "FWD", x: 50, y: 18 },
      { id: "rw", label: "RW", role: "FWD", x: 80, y: 25 },
    ],
  },
  {
    id: "9-2-4-2",
    name: "2-4-2 (9v9)",
    playerCount: 9,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      { id: "lcb", label: "CB", role: "DEF", x: 34, y: 74 },
      { id: "rcb", label: "CB", role: "DEF", x: 66, y: 74 },
      { id: "lm", label: "LM", role: "MID", x: 16, y: 48 },
      { id: "lcm", label: "CM", role: "MID", x: 39, y: 52 },
      { id: "rcm", label: "CM", role: "MID", x: 61, y: 52 },
      { id: "rm", label: "RM", role: "MID", x: 84, y: 48 },
      { id: "lst", label: "ST", role: "FWD", x: 36, y: 21 },
      { id: "rst", label: "ST", role: "FWD", x: 64, y: 21 },
    ],
  },

  // ============== 7v7 ==============
  {
    id: "7-2-3-1",
    name: "2-3-1 (7v7)",
    playerCount: 7,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 89 },
      { id: "lcb", label: "LD", role: "DEF", x: 32, y: 71 },
      { id: "rcb", label: "RD", role: "DEF", x: 68, y: 71 },
      { id: "lm", label: "LM", role: "MID", x: 20, y: 47 },
      { id: "cm", label: "CM", role: "MID", x: 50, y: 49 },
      { id: "rm", label: "RM", role: "MID", x: 80, y: 47 },
      { id: "st", label: "ST", role: "FWD", x: 50, y: 21 },
    ],
  },
  {
    id: "7-3-2-1",
    name: "3-2-1 (7v7)",
    playerCount: 7,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 89 },
      { id: "lb", label: "LB", role: "DEF", x: 22, y: 71 },
      { id: "cb", label: "CB", role: "DEF", x: 50, y: 74 },
      { id: "rb", label: "RB", role: "DEF", x: 78, y: 71 },
      { id: "lcm", label: "CM", role: "MID", x: 34, y: 47 },
      { id: "rcm", label: "CM", role: "MID", x: 66, y: 47 },
      { id: "st", label: "ST", role: "FWD", x: 50, y: 21 },
    ],
  },
];

export function getFormationsForCount(count, customFormations = []) {
  const n = Number(count) || 11;
  const presets = PRESET_FORMATIONS.filter((f) => f.playerCount === n);
  const customs = customFormations.filter((f) => Number(f.playerCount) === n);
  return [...presets, ...customs];
}

export function buildBalancedFormation(playerCount = 11, name = "") {
  const count = Math.max(5, Math.min(11, Number(playerCount) || 11));
  const preset = PRESET_FORMATIONS.find((f) => f.playerCount === count);
  if (preset && !name) {
    return {
      ...preset,
      slots: preset.slots.map((s) => ({ ...s })),
    };
  }

  // Build balanced lines for custom counts (e.g., 5, 6, 8, 10)
  const outfield = count - 1;
  const defCount = Math.max(1, Math.round(outfield * 0.36));
  const fwdCount = Math.max(1, Math.round(outfield * 0.25));
  const midCount = Math.max(1, outfield - defCount - fwdCount);

  const spreadLine = (n, y, prefix, role) => {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 50 : Math.round(18 + (64 * i) / (n - 1));
      arr.push({
        id: `${prefix.toLowerCase()}${i + 1}`,
        label: n === 1 ? prefix : `${prefix}${i + 1}`,
        role,
        x,
        y,
      });
    }
    return arr;
  };

  return {
    id: `custom-${count}-${Date.now()}`,
    name: name || `${defCount}-${midCount}-${fwdCount} (${count}v${count})`,
    playerCount: count,
    slots: [
      { id: "gk", label: "GK", role: "GK", x: 50, y: 90 },
      ...spreadLine(defCount, 73, "DEF", "DEF"),
      ...spreadLine(midCount, 49, "MID", "MID"),
      ...spreadLine(fwdCount, 22, "FWD", "FWD"),
    ],
  };
}
