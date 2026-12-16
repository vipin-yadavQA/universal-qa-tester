import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

/**
 * Portal settings and safety checks for the standalone skill. Same rules as the QA Agent's src/config.ts,
 * without its AI settings or shared .env.
 *
 * A portal is one file of KEY=value lines (see portals/example.env):
 *   BASE_URL, ALLOWED_HOSTS, LOGIN_PATH, QA_USER, QA_PASS
 * Looked up in this order:
 *   1. $QA_PORTALS_DIR/<portal>.env (when QA_PORTALS_DIR is set)
 *   2. <skill folder>/portals/<portal>.env
 *   3. <current folder>/.env.<portal>   (the QA Agent project's own panel files, if you run from there)
 */

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Where run folders go: $QA_RUNS_DIR, else ./qa-runs in the folder Claude Code is working in. */
export const RUNS_DIR = process.env.QA_RUNS_DIR ? path.resolve(process.env.QA_RUNS_DIR) : path.join(process.cwd(), "qa-runs");

export type Panel = string;

function candidates(panel: string): string[] {
  return [
    ...(process.env.QA_PORTALS_DIR ? [path.join(path.resolve(process.env.QA_PORTALS_DIR), `${panel}.env`)] : []),
    path.join(SKILL_DIR, "portals", `${panel}.env`),
    path.join(process.cwd(), `.env.${panel}`),
  ];
}

export function portalFile(panel: string): string | undefined {
  return candidates(panel).find((f) => fs.existsSync(f));
}

/** Portal names that have a settings file. */
export function listPortals(): string[] {
  const names = new Set<string>();
  const dirs = [...(process.env.QA_PORTALS_DIR ? [path.resolve(process.env.QA_PORTALS_DIR)] : []), path.join(SKILL_DIR, "portals")];
  for (const d of dirs) {
    for (const f of fs.existsSync(d) ? fs.readdirSync(d) : []) {
      if (f.endsWith(".env") && f !== "example.env") names.add(f.slice(0, -4));
    }
  }
  for (const f of fs.readdirSync(process.cwd())) {
    const m = /^\.env\.([a-z0-9-]+)$/.exec(f);
    if (m && m[1] !== "example" && !m[1].includes("example")) names.add(m[1]);
  }
  return [...names].sort();
}

export function parsePanel(value: string): Panel {
  const panel = value.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(panel)) throw new Error(`Bad portal name "${value}" (use letters, digits and dashes)`);
  if (!portalFile(panel)) {
    const known = listPortals();
    throw new Error(
      `No settings for the "${panel}" portal. Copy portals/example.env to portals/${panel}.env in the skill folder (${SKILL_DIR}) and fill it in.` +
        (known.length ? ` Portals set up: ${known.join(", ")}.` : ""),
    );
  }
  return panel;
}

function build(panel: Panel) {
  const file = portalFile(panel);
  const vars: Record<string, string | undefined> = file ? parseEnv(fs.readFileSync(file, "utf8")) : {};
  return {
    panel,
    panelFile: file ?? path.join(SKILL_DIR, "portals", `${panel}.env`),
    /** Empty when the file is missing or has no BASE_URL; assertSafeHost reports it. */
    baseUrl: (vars.BASE_URL ?? "").trim().replace(/\/$/, ""),
    /** Exact hostnames (or "*.example.com" wildcards) the tester may touch. */
    allowedHosts: (vars.ALLOWED_HOSTS || "localhost,127.0.0.1")
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
    login: {
      path: vars.LOGIN_PATH || "/login",
      username: vars.QA_USER || "",
      password: vars.QA_PASS || "",
    },
  };
}

export let config: ReturnType<typeof build> = build("admin");

export function usePanel(panel: Panel) {
  config = build(panel);
}

export const hasLogin = () => Boolean(config.login.username && config.login.password);

/** Refuse any URL whose host is not allowed for the current portal. */
export function assertSafeHost(url: string = config.baseUrl) {
  if (!url) throw new Error(`No BASE_URL for the ${config.panel} portal: set it in ${config.panelFile}`);
  const host = new URL(url).hostname.toLowerCase();
  const ok = config.allowedHosts.some((h) => h === host || (h.startsWith("*.") && host.endsWith(h.slice(1))));
  if (!ok) {
    throw new Error(
      `Refusing to run against ${host}: not in ALLOWED_HOSTS for the ${config.panel} portal ` +
        `(${config.allowedHosts.join(", ")}; see ${config.panelFile})`,
    );
  }
}

const DESTRUCTIVE = /delete|remove|pay|purchase|send|cancel|log ?out|sign ?out/i;

/** True if an element name looks destructive and the user has not explicitly allowed it (exact name). */
export function isBlockedAction(name: string, allowed: string[] = []): boolean {
  return DESTRUCTIVE.test(name) && !allowed.some((a) => a.toLowerCase() === name.trim().toLowerCase());
}
