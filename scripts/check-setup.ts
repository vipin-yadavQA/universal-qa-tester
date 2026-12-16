/**
 * Checks that the skill is ready to use: Node version, packages, the Playwright browser, and portal files.
 * Prints no passwords.
 *
 *   node <skill>/scripts/check-setup.ts
 */
import fs from "node:fs";
import path from "node:path";
import { SKILL_DIR, RUNS_DIR, listPortals, portalFile, parsePanel, usePanel, config } from "./lib/config.ts";

let problems = 0;
const ok = (s: string) => console.log(`OK    ${s}`);
const bad = (s: string) => {
  problems++;
  console.log(`FIX   ${s}`);
};

const [major, minor] = process.versions.node.split(".").map(Number);
if (major > 22 || (major === 22 && minor >= 18)) ok(`Node ${process.versions.node}`);
else bad(`Node ${process.versions.node} is too old: install Node 22.18 or newer (https://nodejs.org)`);

const missing = ["playwright", "exceljs", "mammoth", "unpdf"].filter((m) => !fs.existsSync(path.join(SKILL_DIR, "node_modules", m, "package.json")));
if (missing.length) bad(`Packages missing (${missing.join(", ")}): run "npm install" in ${SKILL_DIR}`);
else ok("Packages installed");

if (!missing.includes("playwright")) {
  const { chromium } = await import("playwright");
  if (fs.existsSync(chromium.executablePath())) ok("Playwright Chromium installed");
  else bad(`Browser missing: run "npx playwright install chromium" in ${SKILL_DIR}`);
}

const portals = listPortals();
if (!portals.length) bad(`No portal set up: copy portals/example.env to portals/<portal>.env in ${SKILL_DIR} and fill it in`);
for (const p of portals) {
  usePanel(parsePanel(p));
  const gaps = [!config.baseUrl && "BASE_URL", !config.login.username && "QA_USER", !config.login.password && "QA_PASS"].filter(Boolean);
  if (gaps.length) bad(`Portal "${p}" (${portalFile(p)}): fill in ${gaps.join(", ")}`);
  else ok(`Portal "${p}": ${config.baseUrl}, user ${config.login.username}, allowed hosts ${config.allowedHosts.join(", ")}`);
}

console.log(`\nRun folders will be written to ${RUNS_DIR} (set QA_RUNS_DIR to change).`);
console.log(problems ? `\n${problems} thing(s) to fix.` : "\nReady.");
process.exit(problems ? 1 : 0);
