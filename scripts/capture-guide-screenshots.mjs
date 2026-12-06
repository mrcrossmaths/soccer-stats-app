import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "/Users/robertcross/Desktop/Menifee-Fit/node_modules/playwright/index.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "guide");
const VIEWPORT = { width: 1360, height: 880 };

function startViteServer(port, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.platform === "win32" ? "npx.cmd" : "npx",
      ["vite", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
      {
        cwd: ROOT,
        env: { ...process.env, ...extraEnv },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill("SIGTERM");
        reject(new Error(`Timed out waiting for Vite on port ${port}`));
      }
    }, 20000);

    const onOutput = (chunk) => {
      const text = chunk.toString();
      if (!settled && text.includes(`http://127.0.0.1:${port}`)) {
        settled = true;
        clearTimeout(timeout);
        resolve(child);
      }
    };

    child.stdout.on("data", onOutput);
    child.stderr.on("data", onOutput);
    child.on("exit", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Vite exited early on port ${port} with code ${code}`));
      }
    });
  });
}

async function stopServer(child) {
  if (!child || child.killed) return;
  child.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 400));
  if (!child.killed) child.kill("SIGKILL");
}

async function shot(page, filename, options = {}) {
  const dest = path.join(OUT_DIR, filename);
  await page.waitForTimeout(350);
  await page.screenshot({ path: dest, ...options });
  console.log(`Captured: public/guide/${filename}`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  let demoServer = null;

  try {
    const port = 4179;
    demoServer = await startViteServer(port, {
      VITE_FIREBASE_API_KEY: "your_api_key",
      VITE_FIREBASE_PROJECT_ID: "your_project_id",
    });

    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();

    // 01: Public Standings & Scores
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    await page.getByText(/League Standings/i).first().waitFor({ timeout: 10000 });
    await shot(page, "01-public-standings.png");

    // 11: Public League Records (First Name + Last Initial only, zero grades/minutes)
    await page.getByRole("button", { name: /League Records/i }).first().click();
    await page.getByText(/Soccer Records/i).first().waitFor({ timeout: 8000 });
    await shot(page, "11-public-records-privacy.png");

    // 02: Coach / Manager Login screen
    await page.getByRole("button", { name: /Coach \/ Manager Login/i }).first().click();
    await page.getByText(/Coach, Manager & Admin Sign In/i).first().waitFor({ timeout: 8000 });
    await shot(page, "02-coach-login.png");

    // Sign in as Demo Coach
    await page.getByRole("button", { name: /Coach Robert Cross/i }).click();
    await page.getByRole("button", { name: /Live Pitch Tracker/i }).first().waitFor({ timeout: 8000 });

    // 03: Schedule & Quick Score Reporting
    await shot(page, "03-schedule-and-quick-score.png");

    // 04: Team, Roster & Managers (top roster view)
    await page.getByRole("button", { name: /Team, Roster & Managers/i }).first().click();
    await page.getByText(/Public Display/i).first().waitFor({ timeout: 8000 });
    await shot(page, "04-team-roster.png");

    // 05: Sideline Manager Access Codes & Invites
    const codesHeading = page.getByText(/Sideline Manager Access Codes/i).first();
    await codesHeading.scrollIntoViewIfNeeded();
    await shot(page, "05-managers-and-invites.png");

    // 10: Coach Team Stats & Records (full names + Grade + Min)
    await page.getByRole("button", { name: /My Team Stats & Records/i }).first().click();
    await page.getByText(/Field Player Season Leaders/i).first().waitFor({ timeout: 8000 });
    await shot(page, "10-team-stats-and-records.png");

    // 09: Match Box Score (open a COMPLETED final match with rich stats!)
    await page.getByRole("button", { name: /Schedule & Live Pitch/i }).first().click();
    await page.getByRole("button", { name: /Box Score/i }).nth(1).click();
    await page.getByText(/Field Player Stats/i).first().waitFor({ timeout: 8000 });
    await shot(page, "09-match-box-score.png");

    // Return to Schedule & launch a Scheduled match in Live Pitch Tracker
    await page.getByRole("button", { name: /← Back/i }).first().click();
    await page.getByRole("button", { name: /Live Pitch Tracker/i }).first().waitFor({ timeout: 8000 });
    await page.getByRole("button", { name: /Live Pitch Tracker/i }).first().click();
    await page.getByRole("button", { name: /Kickoff/i }).first().waitFor({ timeout: 8000 });

    // Load Previous Lineup so pre-game shot looks populated and realistic
    const loadPrevBtn = page.getByRole("button", { name: /Load Previous Lineup/i }).first();
    if (await loadPrevBtn.isVisible()) {
      await loadPrevBtn.click();
      await page.waitForTimeout(250);
      const firstPrevMatch = page.locator("div.fixed.inset-0 button").filter({ hasText: /vs|Bell|Menifee|Harvest/i }).first();
      if (await firstPrevMatch.isVisible()) {
        await firstPrevMatch.click();
        await page.waitForTimeout(250);
      }
    }

    // 06: Live Pitch Pre-Game Setup
    await shot(page, "06-live-pitch-pregame.png");

    // 07 & 08: Live Pitch Active Match + Player Stat Modal
    await page.getByRole("button", { name: /Kickoff/i }).first().click();
    await page.waitForTimeout(400);

    // Tap striker #9 Vargas to capture 08-live-pitch-stat-modal.png, then log a Goal so 07 shows live Last 5 Entries!
    const strikerToken = page.locator(".soccer-pitch-bg").getByText("Vargas").first();
    await strikerToken.click();
    await page.getByRole("button", { name: /Goal/i }).first().waitFor({ timeout: 5000 });
    await shot(page, "08-live-pitch-stat-modal.png");

    // Log a Goal (+ skip assist) so the active pitch shot shows 1-0 score & Last 5 Entries!
    await page.getByRole("button", { name: /⚽ Goal/i }).first().click();
    await page.waitForTimeout(250);
    const noAssistBtn = page.getByRole("button", { name: /Unassisted|Skip|No Assist/i }).first();
    if (await noAssistBtn.isVisible()) {
      await noAssistBtn.click();
      await page.waitForTimeout(250);
    }
    await shot(page, "07-live-pitch-active.png");

    // Sign out (confirm unfinished match modal if shown)
    await page.getByRole("button", { name: /Sign Out/i }).first().click();
    await page.waitForTimeout(200);
    const leaveBtn = page.getByRole("button", { name: /Leave Live Pitch/i });
    if (await leaveBtn.isVisible()) {
      await leaveBtn.click();
    }

    // 12: Sign in as Demo League Admin & capture Single Super Admin Console
    await page.getByRole("button", { name: /Coach \/ Manager Login/i }).first().click();
    await page.getByRole("button", { name: /League Director/i }).first().click();
    await page.getByText(/Single Super Admin Console/i).first().waitFor({ timeout: 8000 });
    await shot(page, "12-league-admin-console.png");

    await context.close();
    console.log("All 12 District Soccer Stats guide screenshots captured successfully!");
  } finally {
    await browser.close();
    await stopServer(demoServer);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
