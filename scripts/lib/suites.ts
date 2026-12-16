import path from "node:path";
import mammoth from "mammoth";
import { isLegacySpreadsheet, isSpreadsheet, readSpreadsheet, sheetsToText } from "./spreadsheet.ts";

/**
 * Test-suite shape and document readers from the QA Agent's src/suites.ts (without its AI generation).
 */

export const CASE_TYPES = ["positive", "negative", "boundary", "edge", "validation", "ui", "permission", "exploratory"] as const;

export interface ManualCase {
  id: string;
  section: string;
  title: string;
  type: (typeof CASE_TYPES)[number];
  priority: "high" | "medium" | "low";
  preconditions: string;
  steps: string[];
  testData: string;
  expected: string;
  source: "document" | "design" | "live-app" | "assumption";
}

export interface SuiteFile {
  name: string;
  kind: "document" | "image";
  stored: string;
}

export interface Suite {
  id: string;
  panel: string;
  module: string;
  about: string;
  createdAt: string;
  model: string;
  files: SuiteFile[];
  summary: string;
  gaps: string[];
  cases: ManualCase[];
}

export interface Upload {
  name: string;
  type: string;
  /** base64 file contents */
  data: string;
}

export type Part =
  | { type: "text"; text: string }
  | { type: "image"; mediaType: string; data: string }
  | { type: "document"; title: string; text?: string; pdfBase64?: string };

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;

/** Turn uploaded files into content parts the model can read; unsupported or oversized files are skipped. */
export async function toBlocks(uploads: Upload[]): Promise<{ blocks: Part[]; used: Upload[]; skipped: string[] }> {
  const blocks: Part[] = [];
  const used: Upload[] = [];
  const skipped: string[] = [];
  let total = 0;
  for (const u of uploads) {
    const bytes = Buffer.from(u.data, "base64");
    total += bytes.length;
    if (total > MAX_TOTAL_BYTES) throw new Error(`Uploads exceed ${MAX_TOTAL_BYTES / 1024 / 1024} MB in total`);
    const ext = path.extname(u.name).toLowerCase();
    const title = u.name;

    if (u.type.startsWith("image/") && ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(u.type)) {
      if (bytes.length > MAX_IMAGE_BYTES) {
        skipped.push(`${u.name} (image over 5 MB)`);
        continue;
      }
      blocks.push({ type: "text", text: `Design screenshot: ${title}` });
      blocks.push({ type: "image", mediaType: u.type, data: u.data });
      used.push(u);
    } else if (ext === ".pdf" || u.type === "application/pdf") {
      blocks.push({ type: "document", title, pdfBase64: u.data });
      used.push(u);
    } else if (ext === ".docx") {
      const { value } = await mammoth.extractRawText({ buffer: bytes });
      blocks.push({ type: "document", title, text: value });
      used.push(u);
    } else if (isLegacySpreadsheet(u.name, u.type)) {
      skipped.push(`${u.name} (old .xls/.xlsb or .ods spreadsheet; open it in Excel and "Save As" .xlsx, then upload again)`);
    } else if (isSpreadsheet(u.name, u.type)) {
      try {
        const sheets = await readSpreadsheet(u.name, bytes, u.type);
        if (!sheets.some((s) => s.rows.length)) {
          skipped.push(`${u.name} (the spreadsheet has no data)`);
          continue;
        }
        blocks.push({ type: "document", title, text: sheetsToText(u.name, sheets) });
        used.push(u);
      } catch (e) {
        skipped.push(`${u.name} (${(e as Error).message})`);
      }
    } else if ([".txt", ".md", ".json", ".html", ".htm"].includes(ext) || u.type.startsWith("text/")) {
      blocks.push({ type: "document", title, text: bytes.toString("utf8") });
      used.push(u);
    } else {
      skipped.push(`${u.name} (unsupported type; use PDF, DOCX, Excel (.xlsx/.xlsm), CSV, TXT, MD or PNG/JPG/WEBP)`);
    }
  }
  return { blocks, used, skipped };
}

/** Spreadsheet-friendly copy of a suite (Excel opens CSV directly). */
export function suiteCsv(suite: Suite): string {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["ID", "Title", "Type", "Priority", "Preconditions", "Steps", "Test Data", "Expected", "Source"];
  const rows = suite.cases.map((c) =>
    [c.id, c.title, c.type, c.priority, c.preconditions, c.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"), c.testData, c.expected, c.source]
      .map(cell)
      .join(","),
  );
  return "﻿" + [header.join(","), ...rows].join("\r\n");
}
