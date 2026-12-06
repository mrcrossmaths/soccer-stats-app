import { PRESET_FORMATIONS } from "./formations";

const CURRENT_SEASON = "2026-27";

function makePlayer(id, schoolId, division, jerseyNumber, firstName, lastName, grade, primaryPosition) {
  return {
    id,
    schoolId,
    division,
    season: CURRENT_SEASON,
    jerseyNumber: String(jerseyNumber),
    firstName,
    lastName,
    grade: String(grade),
    primaryPosition,
    active: true,
    createdAt: "2026-09-01T16:00:00.000Z",
  };
}

export function createDemoSeedData() {
  const league = {
    id: "config",
    leagueName: "Menifee District Soccer League",
    districtName: "Menifee Union School District",
    currentSeason: CURRENT_SEASON,
    availableSeasons: ["2025-26", "2026-27"],
    defaultHalfLengthMin: 30,
    defaultOtLengthMin: 10,
    defaultPlayersOnField: 11,
    pointsForWin: 3,
    pointsForTie: 1,
    pointsForLoss: 0,
    updatedAt: "2026-10-01T12:00:00.000Z",
  };

  const schools = [
    {
      id: "school_hhms",
      name: "Harvest Hill STEAM Academy",
      initials: "HH",
      mascot: "Huskies",
      primaryColor: "#1D4ED8",
      logoUrl: "",
      currentSeason: CURRENT_SEASON,
      active: true,
      createdAt: "2026-09-01T12:00:00.000Z",
    },
    {
      id: "school_bmms",
      name: "Bell Mountain Middle School",
      initials: "BM",
      mascot: "Bobcats",
      primaryColor: "#991B1B",
      logoUrl: "",
      currentSeason: CURRENT_SEASON,
      active: true,
      createdAt: "2026-09-01T12:00:00.000Z",
    },
    {
      id: "school_mvms",
      name: "Menifee Valley Middle School",
      initials: "MV",
      mascot: "Mustangs",
      primaryColor: "#14532D",
      logoUrl: "",
      currentSeason: CURRENT_SEASON,
      active: true,
      createdAt: "2026-09-01T12:00:00.000Z",
    },
    {
      id: "school_hcms",
      name: "Hans Christensen Middle School",
      initials: "HC",
      mascot: "Hawks",
      primaryColor: "#6D28D9",
      logoUrl: "",
      currentSeason: CURRENT_SEASON,
      active: true,
      createdAt: "2026-09-01T12:00:00.000Z",
    },
  ];

  // Full 14-player Boys & Girls rosters for Harvest Hill, plus core rosters for other schools
  const players = [
    // Harvest Hill Boys (14 players — 11 starters + 3 bench ready for live pitch testing!)
    makePlayer("p_hh_b1", "school_hhms", "boys", 1, "Mateo", "Ramirez", 8, "GK"),
    makePlayer("p_hh_b2", "school_hhms", "boys", 2, "Liam", "Carter", 8, "DEF"),
    makePlayer("p_hh_b3", "school_hhms", "boys", 4, "Noah", "Delgado", 8, "DEF"),
    makePlayer("p_hh_b4", "school_hhms", "boys", 5, "Ethan", "Brooks", 7, "DEF"),
    makePlayer("p_hh_b5", "school_hhms", "boys", 3, "Owen", "Patel", 7, "DEF"),
    makePlayer("p_hh_b6", "school_hhms", "boys", 6, "Lucas", "Mendoza", 8, "MID"),
    makePlayer("p_hh_b7", "school_hhms", "boys", 8, "Caleb", "Nguyen", 8, "MID"),
    makePlayer("p_hh_b8", "school_hhms", "boys", 10, "Diego", "Salazar", 8, "MID"),
    makePlayer("p_hh_b9", "school_hhms", "boys", 7, "Jayden", "Kim", 7, "MID"),
    makePlayer("p_hh_b10", "school_hhms", "boys", 9, "Julian", "Vargas", 8, "FWD"),
    makePlayer("p_hh_b11", "school_hhms", "boys", 11, "Aiden", "Foster", 7, "FWD"),
    makePlayer("p_hh_b12", "school_hhms", "boys", 12, "Gabriel", "Torres", 7, "FWD"),
    makePlayer("p_hh_b13", "school_hhms", "boys", 14, "Mason", "Rivera", 6, "MID"),
    makePlayer("p_hh_b14", "school_hhms", "boys", 22, "Carter", "Hayes", 7, "GK"),

    // Harvest Hill Girls (14 players — 11 starters + 3 bench)
    makePlayer("p_hh_g1", "school_hhms", "girls", 1, "Sofia", "Morales", 8, "GK"),
    makePlayer("p_hh_g2", "school_hhms", "girls", 2, "Chloe", "Bennett", 8, "DEF"),
    makePlayer("p_hh_g3", "school_hhms", "girls", 4, "Maya", "Castillo", 8, "DEF"),
    makePlayer("p_hh_g4", "school_hhms", "girls", 5, "Harper", "Lin", 7, "DEF"),
    makePlayer("p_hh_g5", "school_hhms", "girls", 3, "Avery", "Gomez", 7, "DEF"),
    makePlayer("p_hh_g6", "school_hhms", "girls", 6, "Emma", "Reyes", 8, "MID"),
    makePlayer("p_hh_g7", "school_hhms", "girls", 8, "Zoe", "Alvarez", 8, "MID"),
    makePlayer("p_hh_g8", "school_hhms", "girls", 10, "Camila", "Herrera", 8, "MID"),
    makePlayer("p_hh_g9", "school_hhms", "girls", 7, "Mia", "Sullivan", 7, "MID"),
    makePlayer("p_hh_g10", "school_hhms", "girls", 9, "Isabella", "Cruz", 8, "FWD"),
    makePlayer("p_hh_g11", "school_hhms", "girls", 11, "Layla", "Jenkins", 7, "FWD"),
    makePlayer("p_hh_g12", "school_hhms", "girls", 15, "Aria", "Flores", 6, "FWD"),
    makePlayer("p_hh_g13", "school_hhms", "girls", 16, "Scarlett", "Diaz", 7, "DEF"),
    makePlayer("p_hh_g14", "school_hhms", "girls", 21, "Nora", "Price", 7, "GK"),

    // Bell Mountain Boys
    makePlayer("p_bm_b1", "school_bmms", "boys", 1, "Elijah", "Navarro", 8, "GK"),
    makePlayer("p_bm_b2", "school_bmms", "boys", 9, "Sebastian", "Ortiz", 8, "FWD"),
    makePlayer("p_bm_b3", "school_bmms", "boys", 10, "Daniel", "Park", 8, "MID"),
    makePlayer("p_bm_b4", "school_bmms", "boys", 4, "Wyatt", "Cole", 7, "DEF"),

    // Bell Mountain Girls
    makePlayer("p_bm_g1", "school_bmms", "girls", 1, "Abigail", "Ruiz", 8, "GK"),
    makePlayer("p_bm_g2", "school_bmms", "girls", 9, "Elena", "Molina", 8, "FWD"),
    makePlayer("p_bm_g3", "school_bmms", "girls", 10, "Riley", "Stewart", 7, "MID"),

    // Menifee Valley Boys
    makePlayer("p_mv_b1", "school_mvms", "boys", 1, "Gavin", "Silva", 8, "GK"),
    makePlayer("p_mv_b2", "school_mvms", "boys", 11, "Xavier", "Luna", 8, "FWD"),
    makePlayer("p_mv_b3", "school_mvms", "boys", 7, "Landon", "Reed", 7, "MID"),

    // Menifee Valley Girls
    makePlayer("p_mv_g1", "school_mvms", "girls", 1, "Hannah", "Chavez", 8, "GK"),
    makePlayer("p_mv_g2", "school_mvms", "girls", 11, "Madison", "Flores", 8, "FWD"),

    // Hans Christensen Boys & Girls
    makePlayer("p_hc_b1", "school_hcms", "boys", 1, "Brayden", "Guerrero", 8, "GK"),
    makePlayer("p_hc_b2", "school_hcms", "boys", 9, "Isaac", "Romero", 8, "FWD"),
    makePlayer("p_hc_g1", "school_hcms", "girls", 1, "Addison", "Vega", 8, "GK"),
    makePlayer("p_hc_g2", "school_hcms", "girls", 10, "Brooklyn", "Soto", 8, "FWD"),
  ];

  const default442 = PRESET_FORMATIONS.find((f) => f.id === "11-4-4-2");
  const default433 = PRESET_FORMATIONS.find((f) => f.id === "11-4-3-3");

  const hhBoysStarters = {
    gk: "p_hh_b1",
    lb: "p_hh_b2",
    lcb: "p_hh_b3",
    rcb: "p_hh_b4",
    rb: "p_hh_b5",
    lm: "p_hh_b6",
    lcm: "p_hh_b7",
    rcm: "p_hh_b8",
    rm: "p_hh_b9",
    lst: "p_hh_b10",
    rst: "p_hh_b11",
  };

  const hhGirlsStarters = {
    gk: "p_hh_g1",
    lb: "p_hh_g2",
    lcb: "p_hh_g3",
    rcb: "p_hh_g4",
    rb: "p_hh_g5",
    lcm: "p_hh_g6",
    cdm: "p_hh_g7",
    rcm: "p_hh_g8",
    lw: "p_hh_g9",
    st: "p_hh_g10",
    rw: "p_hh_g11",
  };

  const matches = [
    // 1. Completed Boys League Match: Harvest Hill 3 - 1 Bell Mountain
    {
      id: "match_b1",
      season: CURRENT_SEASON,
      division: "boys",
      date: "2026-10-08",
      time: "15:30",
      fieldLocation: "Harvest Hill North Field",
      homeSchoolId: "school_hhms",
      homeTeamName: "Harvest Hill STEAM Academy",
      awaySchoolId: "school_bmms",
      awayTeamName: "Bell Mountain Middle School",
      isLeagueGame: true,
      isPostSeason: false,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "final",
      scores: {
        home: { h1: 2, h2: 1, ot: 0, final: 3 },
        away: { h1: 1, h2: 0, ot: 0, final: 1 },
      },
      wentToOvertime: false,
      wentToPenalties: false,
      penaltyShootout: { home: 0, away: 0, winner: "" },
      teamSheets: {
        school_hhms: {
          formationId: default442.id,
          formationName: default442.name,
          formationSlots: default442.slots,
          startingLineup: hhBoysStarters,
          lineup: hhBoysStarters,
          absentPlayerIds: [],
          setPieces: {
            our: { corners: 6, fouls: 7, offsides: 2, pkAttempts: 1, pkMade: 1 },
            opp: { corners: 3, fouls: 9, offsides: 1, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_hh_b1: { playerId: "p_hh_b1", jerseyNumber: "1", firstName: "Mateo", lastName: "Ramirez", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 3600, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 1, yellowCards: 0, redCards: 0, saves: 6, goalsAllowed: 1, shutoutOverride: null },
            p_hh_b2: { playerId: "p_hh_b2", jerseyNumber: "2", firstName: "Liam", lastName: "Carter", grade: "8", primaryPosition: "DEF", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 1, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 5, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b3: { playerId: "p_hh_b3", jerseyNumber: "4", firstName: "Noah", lastName: "Delgado", grade: "8", primaryPosition: "DEF", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 7, yellowCards: 1, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b8: { playerId: "p_hh_b8", jerseyNumber: "10", firstName: "Diego", lastName: "Salazar", grade: "8", primaryPosition: "MID", played: true, fieldSeconds: 3420, gkSeconds: 0, shots: 4, shotsOnGoal: 3, goals: 1, goalsByPeriod: { h1: 1, h2: 0, ot: 0 }, assists: 2, steals: 4, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b10: { playerId: "p_hh_b10", jerseyNumber: "9", firstName: "Julian", lastName: "Vargas", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3180, gkSeconds: 0, shots: 6, shotsOnGoal: 4, goals: 2, goalsByPeriod: { h1: 1, h2: 1, ot: 0 }, assists: 0, steals: 2, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b11: { playerId: "p_hh_b11", jerseyNumber: "11", firstName: "Aiden", lastName: "Foster", grade: "7", primaryPosition: "FWD", played: true, fieldSeconds: 2700, gkSeconds: 0, shots: 3, shotsOnGoal: 2, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 1, steals: 1, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b12: { playerId: "p_hh_b12", jerseyNumber: "12", firstName: "Gabriel", lastName: "Torres", grade: "7", primaryPosition: "FWD", played: true, fieldSeconds: 900, gkSeconds: 0, shots: 2, shotsOnGoal: 1, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 1, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [
            { id: "ev1", minute: 11, period: "h1", type: "goal", playerId: "p_hh_b10", playerLabel: "#9 Julian Vargas", detail: "Assisted by #10 Diego Salazar" },
            { id: "ev2", minute: 22, period: "h1", type: "goal", playerId: "p_hh_b8", playerLabel: "#10 Diego Salazar", detail: "Penalty Kick Made" },
            { id: "ev3", minute: 45, period: "h2", type: "sub", playerId: "p_hh_b12", playerLabel: "IN #12 Gabriel Torres", detail: "OUT #11 Aiden Foster" },
            { id: "ev4", minute: 53, period: "h2", type: "goal", playerId: "p_hh_b10", playerLabel: "#9 Julian Vargas", detail: "Assisted by #10 Diego Salazar" },
          ],
        },
        school_bmms: {
          setPieces: {
            our: { corners: 3, fouls: 9, offsides: 1, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 6, fouls: 7, offsides: 2, pkAttempts: 1, pkMade: 1 },
          },
          playerStats: {
            p_bm_b1: { playerId: "p_bm_b1", jerseyNumber: "1", firstName: "Elijah", lastName: "Navarro", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 3600, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 0, yellowCards: 0, redCards: 0, saves: 7, goalsAllowed: 3, shutoutOverride: null },
            p_bm_b2: { playerId: "p_bm_b2", jerseyNumber: "9", firstName: "Sebastian", lastName: "Ortiz", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 4, shotsOnGoal: 3, goals: 1, goalsByPeriod: { h1: 1, h2: 0, ot: 0 }, assists: 0, steals: 1, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_bm_b3: { playerId: "p_bm_b3", jerseyNumber: "10", firstName: "Daniel", lastName: "Park", grade: "8", primaryPosition: "MID", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 2, shotsOnGoal: 1, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 1, steals: 3, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
      },
      createdAt: "2026-10-05T12:00:00.000Z",
      updatedAt: "2026-10-08T17:15:00.000Z",
    },

    // 2. Completed Boys League Match: Menifee Valley 0 - 2 Harvest Hill (Shutout!)
    {
      id: "match_b2",
      season: CURRENT_SEASON,
      division: "boys",
      date: "2026-10-15",
      time: "15:30",
      fieldLocation: "Menifee Valley Stadium Field",
      homeSchoolId: "school_mvms",
      homeTeamName: "Menifee Valley Middle School",
      awaySchoolId: "school_hhms",
      awayTeamName: "Harvest Hill STEAM Academy",
      isLeagueGame: true,
      isPostSeason: false,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "final",
      scores: {
        home: { h1: 0, h2: 0, ot: 0, final: 0 },
        away: { h1: 1, h2: 1, ot: 0, final: 2 },
      },
      wentToOvertime: false,
      wentToPenalties: false,
      penaltyShootout: { home: 0, away: 0, winner: "" },
      teamSheets: {
        school_hhms: {
          setPieces: {
            our: { corners: 5, fouls: 5, offsides: 1, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 2, fouls: 8, offsides: 3, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_hh_b1: { playerId: "p_hh_b1", jerseyNumber: "1", firstName: "Mateo", lastName: "Ramirez", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 3600, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 0, yellowCards: 0, redCards: 0, saves: 5, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b10: { playerId: "p_hh_b10", jerseyNumber: "9", firstName: "Julian", lastName: "Vargas", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3300, gkSeconds: 0, shots: 5, shotsOnGoal: 3, goals: 1, goalsByPeriod: { h1: 1, h2: 0, ot: 0 }, assists: 1, steals: 2, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b11: { playerId: "p_hh_b11", jerseyNumber: "11", firstName: "Aiden", lastName: "Foster", grade: "7", primaryPosition: "FWD", played: true, fieldSeconds: 3000, gkSeconds: 0, shots: 4, shotsOnGoal: 2, goals: 1, goalsByPeriod: { h1: 0, h2: 1, ot: 0 }, assists: 0, steals: 3, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_b6: { playerId: "p_hh_b6", jerseyNumber: "6", firstName: "Lucas", lastName: "Mendoza", grade: "8", primaryPosition: "MID", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 1, shotsOnGoal: 1, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 1, steals: 8, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
        school_mvms: {
          setPieces: {
            our: { corners: 2, fouls: 8, offsides: 3, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 5, fouls: 5, offsides: 1, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_mv_b1: { playerId: "p_mv_b1", jerseyNumber: "1", firstName: "Gavin", lastName: "Silva", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 3600, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 0, yellowCards: 0, redCards: 0, saves: 4, goalsAllowed: 2, shutoutOverride: null },
            p_mv_b2: { playerId: "p_mv_b2", jerseyNumber: "11", firstName: "Xavier", lastName: "Luna", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 3, shotsOnGoal: 2, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 2, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
      },
      createdAt: "2026-10-12T12:00:00.000Z",
      updatedAt: "2026-10-15T17:15:00.000Z",
    },

    // 3. Completed Boys League Match: Bell Mountain 2 - 2 Hans Christensen (Tie)
    {
      id: "match_b3",
      season: CURRENT_SEASON,
      division: "boys",
      date: "2026-10-15",
      time: "15:30",
      fieldLocation: "Bell Mountain Field 1",
      homeSchoolId: "school_bmms",
      homeTeamName: "Bell Mountain Middle School",
      awaySchoolId: "school_hcms",
      awayTeamName: "Hans Christensen Middle School",
      isLeagueGame: true,
      isPostSeason: false,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "final",
      scores: {
        home: { h1: 1, h2: 1, ot: 0, final: 2 },
        away: { h1: 0, h2: 2, ot: 0, final: 2 },
      },
      wentToOvertime: false,
      wentToPenalties: false,
      penaltyShootout: { home: 0, away: 0, winner: "" },
      teamSheets: {
        school_bmms: {
          setPieces: {
            our: { corners: 4, fouls: 6, offsides: 2, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 4, fouls: 7, offsides: 1, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_bm_b2: { playerId: "p_bm_b2", jerseyNumber: "9", firstName: "Sebastian", lastName: "Ortiz", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 5, shotsOnGoal: 3, goals: 2, goalsByPeriod: { h1: 1, h2: 1, ot: 0 }, assists: 0, steals: 1, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
        school_hcms: {
          setPieces: {
            our: { corners: 4, fouls: 7, offsides: 1, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 4, fouls: 6, offsides: 2, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_hc_b2: { playerId: "p_hc_b2", jerseyNumber: "9", firstName: "Isaac", lastName: "Romero", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 4, shotsOnGoal: 3, goals: 2, goalsByPeriod: { h1: 0, h2: 2, ot: 0 }, assists: 0, steals: 2, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
      },
      createdAt: "2026-10-12T12:00:00.000Z",
      updatedAt: "2026-10-15T17:20:00.000Z",
    },

    // 4. Girls League Match: Harvest Hill 4 - 0 Bell Mountain (Shutout!)
    {
      id: "match_g1",
      season: CURRENT_SEASON,
      division: "girls",
      date: "2026-10-08",
      time: "16:45",
      fieldLocation: "Harvest Hill North Field",
      homeSchoolId: "school_hhms",
      homeTeamName: "Harvest Hill STEAM Academy",
      awaySchoolId: "school_bmms",
      awayTeamName: "Bell Mountain Middle School",
      isLeagueGame: true,
      isPostSeason: false,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "final",
      scores: {
        home: { h1: 2, h2: 2, ot: 0, final: 4 },
        away: { h1: 0, h2: 0, ot: 0, final: 0 },
      },
      wentToOvertime: false,
      wentToPenalties: false,
      penaltyShootout: { home: 0, away: 0, winner: "" },
      teamSheets: {
        school_hhms: {
          formationId: default433.id,
          formationName: default433.name,
          formationSlots: default433.slots,
          startingLineup: hhGirlsStarters,
          lineup: hhGirlsStarters,
          absentPlayerIds: [],
          setPieces: {
            our: { corners: 7, fouls: 4, offsides: 2, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 1, fouls: 6, offsides: 0, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_hh_g1: { playerId: "p_hh_g1", jerseyNumber: "1", firstName: "Sofia", lastName: "Morales", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 3600, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 0, yellowCards: 0, redCards: 0, saves: 4, goalsAllowed: 0, shutoutOverride: null },
            p_hh_g10: { playerId: "p_hh_g10", jerseyNumber: "9", firstName: "Isabella", lastName: "Cruz", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 3300, gkSeconds: 0, shots: 7, shotsOnGoal: 5, goals: 3, goalsByPeriod: { h1: 2, h2: 1, ot: 0 }, assists: 0, steals: 3, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_g8: { playerId: "p_hh_g8", jerseyNumber: "10", firstName: "Camila", lastName: "Herrera", grade: "8", primaryPosition: "MID", played: true, fieldSeconds: 3600, gkSeconds: 0, shots: 3, shotsOnGoal: 2, goals: 1, goalsByPeriod: { h1: 0, h2: 1, ot: 0 }, assists: 2, steals: 6, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
            p_hh_g9: { playerId: "p_hh_g9", jerseyNumber: "7", firstName: "Mia", lastName: "Sullivan", grade: "7", primaryPosition: "MID", played: true, fieldSeconds: 3000, gkSeconds: 0, shots: 2, shotsOnGoal: 1, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 1, steals: 4, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
        school_bmms: {
          setPieces: {
            our: { corners: 1, fouls: 6, offsides: 0, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 7, fouls: 4, offsides: 2, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_bm_g1: { playerId: "p_bm_g1", jerseyNumber: "1", firstName: "Abigail", lastName: "Ruiz", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 3600, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 0, yellowCards: 0, redCards: 0, saves: 8, goalsAllowed: 4, shutoutOverride: null },
          },
          events: [],
        },
      },
      createdAt: "2026-10-05T12:00:00.000Z",
      updatedAt: "2026-10-08T18:10:00.000Z",
    },

    // 5. Post-Season Girls Tournament Match with OT + Penalty Shootout (CIF Tie + Separate Shootout Winner!)
    {
      id: "match_g2_postseason",
      season: CURRENT_SEASON,
      division: "girls",
      date: "2026-10-20",
      time: "16:00",
      fieldLocation: "Menifee District Championship Field",
      homeSchoolId: "school_hhms",
      homeTeamName: "Harvest Hill STEAM Academy",
      awaySchoolId: "school_hcms",
      awayTeamName: "Hans Christensen Middle School",
      isLeagueGame: false,
      isPostSeason: true,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "final",
      scores: {
        home: { h1: 1, h2: 0, ot: 0, final: 1 },
        away: { h1: 0, h2: 1, ot: 0, final: 1 },
      },
      wentToOvertime: true,
      wentToPenalties: true,
      penaltyShootout: { home: 4, away: 3, winner: "home" },
      teamSheets: {
        school_hhms: {
          setPieces: {
            our: { corners: 5, fouls: 8, offsides: 2, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 4, fouls: 7, offsides: 1, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {
            p_hh_g1: { playerId: "p_hh_g1", jerseyNumber: "1", firstName: "Sofia", lastName: "Morales", grade: "8", primaryPosition: "GK", played: true, fieldSeconds: 0, gkSeconds: 4800, shots: 0, shotsOnGoal: 0, goals: 0, goalsByPeriod: { h1: 0, h2: 0, ot: 0 }, assists: 0, steals: 0, yellowCards: 0, redCards: 0, saves: 9, goalsAllowed: 1, shutoutOverride: null },
            p_hh_g10: { playerId: "p_hh_g10", jerseyNumber: "9", firstName: "Isabella", lastName: "Cruz", grade: "8", primaryPosition: "FWD", played: true, fieldSeconds: 4800, gkSeconds: 0, shots: 5, shotsOnGoal: 3, goals: 1, goalsByPeriod: { h1: 1, h2: 0, ot: 0 }, assists: 0, steals: 2, yellowCards: 0, redCards: 0, saves: 0, goalsAllowed: 0, shutoutOverride: null },
          },
          events: [],
        },
      },
      createdAt: "2026-10-18T12:00:00.000Z",
      updatedAt: "2026-10-20T18:10:00.000Z",
    },

    // 6. Upcoming Boys Match READY for Live Pitch Stat Tracking!
    {
      id: "match_b_live_ready",
      season: CURRENT_SEASON,
      division: "boys",
      date: "2026-12-06",
      time: "15:30",
      fieldLocation: "Harvest Hill North Field",
      homeSchoolId: "school_hhms",
      homeTeamName: "Harvest Hill STEAM Academy",
      awaySchoolId: "school_hcms",
      awayTeamName: "Hans Christensen Middle School",
      isLeagueGame: true,
      isPostSeason: false,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "scheduled",
      scores: {
        home: { h1: 0, h2: 0, ot: 0, final: 0 },
        away: { h1: 0, h2: 0, ot: 0, final: 0 },
      },
      wentToOvertime: false,
      wentToPenalties: false,
      penaltyShootout: { home: 0, away: 0, winner: "" },
      teamSheets: {
        school_hhms: {
          formationId: default442.id,
          formationName: default442.name,
          formationSlots: default442.slots,
          lineup: {},
          startingLineup: {},
          absentPlayerIds: [],
          setPieces: {
            our: { corners: 0, fouls: 0, offsides: 0, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 0, fouls: 0, offsides: 0, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {},
          events: [],
        },
      },
      createdAt: "2026-12-01T12:00:00.000Z",
      updatedAt: "2026-12-01T12:00:00.000Z",
    },

    // 7. Upcoming Girls Match READY for Live Pitch Stat Tracking!
    {
      id: "match_g_live_ready",
      season: CURRENT_SEASON,
      division: "girls",
      date: "2026-12-06",
      time: "16:45",
      fieldLocation: "Harvest Hill North Field",
      homeSchoolId: "school_hhms",
      homeTeamName: "Harvest Hill STEAM Academy",
      awaySchoolId: "school_mvms",
      awayTeamName: "Menifee Valley Middle School",
      isLeagueGame: true,
      isPostSeason: true,
      halfLengthMin: 30,
      otLengthMin: 10,
      playersOnField: 11,
      status: "scheduled",
      scores: {
        home: { h1: 0, h2: 0, ot: 0, final: 0 },
        away: { h1: 0, h2: 0, ot: 0, final: 0 },
      },
      wentToOvertime: false,
      wentToPenalties: false,
      penaltyShootout: { home: 0, away: 0, winner: "" },
      teamSheets: {
        school_hhms: {
          formationId: default433.id,
          formationName: default433.name,
          formationSlots: default433.slots,
          lineup: {},
          startingLineup: {},
          absentPlayerIds: [],
          setPieces: {
            our: { corners: 0, fouls: 0, offsides: 0, pkAttempts: 0, pkMade: 0 },
            opp: { corners: 0, fouls: 0, offsides: 0, pkAttempts: 0, pkMade: 0 },
          },
          playerStats: {},
          events: [],
        },
      },
      createdAt: "2026-12-01T12:00:00.000Z",
      updatedAt: "2026-12-01T12:00:00.000Z",
    },
  ];

  const users = [
    {
      id: "demo_admin",
      name: "League Director (Admin)",
      email: "ddprophoto@gmail.com",
      role: "admin",
      schoolId: "",
      schoolName: "",
      divisions: ["boys", "girls"],
      active: true,
      createdAt: "2026-09-01T10:00:00.000Z",
    },
    {
      id: "demo_coach_both",
      name: "Coach Robert Cross",
      email: "rcross@harvesthill.edu",
      role: "coach",
      schoolId: "school_hhms",
      schoolName: "Harvest Hill STEAM Academy",
      divisions: ["boys", "girls"],
      active: true,
      createdAt: "2026-09-01T10:05:00.000Z",
    },
    {
      id: "demo_coach_boys",
      name: "Coach Marcus Silva",
      email: "msilva@bellmountain.edu",
      role: "coach",
      schoolId: "school_bmms",
      schoolName: "Bell Mountain Middle School",
      divisions: ["boys"],
      active: true,
      createdAt: "2026-09-01T10:10:00.000Z",
    },
    {
      id: "demo_manager_hh",
      name: "Taylor Chen (Manager)",
      email: "tchen.manager@harvesthill.edu",
      role: "manager",
      schoolId: "school_hhms",
      schoolName: "Harvest Hill STEAM Academy",
      divisions: ["boys", "girls"],
      active: true,
      createdAt: "2026-09-10T10:00:00.000Z",
    },
  ];

  const managerCodes = [
    {
      id: "HHSOCCER",
      code: "HHSOCCER",
      schoolId: "school_hhms",
      schoolName: "Harvest Hill STEAM Academy",
      divisions: ["boys", "girls"],
      label: "Harvest Hill Sideline iPad",
      active: true,
      createdBy: "demo_coach_both",
      createdAt: "2026-09-10T10:00:00.000Z",
    },
  ];

  return {
    league,
    schools,
    players,
    customFormations: [],
    matches,
    users,
    invites: [],
    managerCodes,
    feedback: [],
  };
}
