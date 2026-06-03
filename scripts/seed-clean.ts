/**
 * Removes records created by `npm run seed` from AutoCount Cloud.
 *
 * Usage:
 *   npm run seed:clean              — delete tagged transactions + seeded master data
 *   npm run seed:clean -- --dry-run — preview what would be deleted without deleting
 *   npm run seed:clean -- --txn     — only delete transactions (keep debtors/creditors/products)
 *
 * Matching strategy for transactions:
 *   1. Any record whose master.description starts with "[SEED]" (current tagging).
 *   2. Records whose master.description matches a known legacy seed string
 *      (covers duplicates created before the tag was added).
 *
 * Order of operations is critical: transactions are deleted first because
 * AutoCount blocks deleting a debtor/creditor that has linked documents.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import axios, { AxiosError } from "axios";

// --- Load .env.local ------------------------------------------------------
function loadEnv(p: string) {
  try {
    const text = readFileSync(p, "utf8");
    for (const raw of text.split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq < 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  } catch { /* ignore */ }
}
loadEnv(path.resolve(process.cwd(), ".env.local"));
loadEnv(path.resolve(process.cwd(), ".env"));

// --- Args -----------------------------------------------------------------
const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const TXN_ONLY = args.has("--txn");

// --- AutoCount client -----------------------------------------------------
const ac = axios.create({
  baseURL: process.env.AUTOCOUNT_BASE_URL,
  headers: {
    "API-Key": process.env.AUTOCOUNT_API_KEY,
    "Key-ID": process.env.AUTOCOUNT_KEY_ID,
    "Content-Type": "application/json",
  },
  timeout: 20_000,
});

function friendly(e: unknown): string {
  const err = e as AxiosError;
  const data = err?.response?.data as { message?: string; Message?: string } | undefined;
  return data?.message || data?.Message || err?.message || String(e);
}

const SEED_TAG = "[SEED]";

// Legacy descriptions that lack the [SEED] prefix — covers records created
// by older runs of the seed script before tagging was added.
const LEGACY_DESCRIPTIONS = new Set<string>([
  // quotations
  "Office equipment quote", "Consulting engagement",
  // invoices
  "April 2026 office supplies", "Consulting fees Q2", "Wireless mice bulk",
  // purchase orders
  "Stationery restock", "Laptop accessories",
  // purchase invoices
  "Stationery delivery", "Q1 delivery charges",
  // purchase returns
  "Return defective docks",
  // payments
  "Receipt from Acme — invoice settlement", "Office expense payment",
]);

// Older credit notes / purchase returns were seeded with only a reason string
// (no description). Match those via the reason field.
const LEGACY_REASONS = new Set<string>([
  "Damaged on delivery",   // credit note
  "Wrong specification",   // purchase return
]);

function isSeedDoc(master: { description?: string; reason?: string } | undefined): boolean {
  if (!master) return false;
  const desc = master.description;
  if (desc) {
    if (desc.startsWith(SEED_TAG)) return true;
    if (LEGACY_DESCRIPTIONS.has(desc)) return true;
  }
  if (master.reason && LEGACY_REASONS.has(master.reason)) return true;
  return false;
}

// --- Stats ----------------------------------------------------------------
const stats = { deleted: 0, kept: 0, failed: 0 };
const log = (...a: unknown[]) => console.log("[clean]", ...a);
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --- Listing helpers ------------------------------------------------------
interface ListedDoc {
  master?: {
    docNo?: string;
    description?: string;
    reason?: string;
  };
}

async function listAll(listPath: string): Promise<ListedDoc[]> {
  const all: ListedDoc[] = [];
  for (let page = 1; page <= 50; page++) {
    try {
      const r = await ac.get(listPath, { params: { page } });
      const rows: ListedDoc[] = r.data?.data || [];
      if (!rows.length) break;
      all.push(...rows);
      const total = r.data?.totalCount ?? rows.length;
      if (all.length >= total) break;
    } catch (e) {
      log(`  ! list ${listPath} page ${page}: ${friendly(e)}`); break;
    }
  }
  return all;
}

async function deleteByDocNo(label: string, basePath: string, docNo: string) {
  if (DRY_RUN) {
    console.log(`  [dry-run] would delete ${label} ${docNo}`);
    return;
  }
  try {
    await ac.delete(basePath, { params: { docNo } });
    stats.deleted++;
    console.log(`  ✓ deleted ${label} ${docNo}`);
  } catch (e) {
    stats.failed++;
    console.log(`  ✗ FAILED ${label} ${docNo}: ${friendly(e)}`);
  }
  await delay(250);
}

async function deleteByCode(label: string, basePath: string, code: string) {
  if (DRY_RUN) {
    console.log(`  [dry-run] would delete ${label} ${code}`);
    return;
  }
  try {
    await ac.delete(basePath, { params: { code } });
    stats.deleted++;
    console.log(`  ✓ deleted ${label} ${code}`);
  } catch (e) {
    const msg = friendly(e);
    // 404 = already gone; treat as success
    if (/not.*exist|not found/i.test(msg)) {
      console.log(`  - skipped ${label} ${code} (already gone)`);
      return;
    }
    stats.failed++;
    console.log(`  ✗ FAILED ${label} ${code}: ${msg}`);
  }
  await delay(250);
}

// --- Module groups --------------------------------------------------------
interface TxnModule {
  label: string;
  basePath: string;   // e.g. "/invoice"
  listPath: string;   // e.g. "/invoice/listing"
}

// Order matters for refer-integrity: dependent docs first, then masters they
// reference. Payments and credit notes can knock off invoices, so delete them
// before invoices. Purchase returns / payments before purchase invoices.
const TXN_MODULES: TxnModule[] = [
  // dependent / settling docs
  { label: "Payment",          basePath: "/payment",         listPath: "/payment/listing" },
  { label: "Credit Note",      basePath: "/creditnote",      listPath: "/creditnote/listing" },
  { label: "Purchase Return",  basePath: "/purchasereturn",  listPath: "/purchasereturn/listing" },
  { label: "Journal Entry",    basePath: "/journalentry",    listPath: "/journalentry/listing" },
  // base documents
  { label: "Invoice",          basePath: "/invoice",         listPath: "/invoice/listing" },
  { label: "Quotation",        basePath: "/quotation",       listPath: "/quotation/listing" },
  { label: "Purchase Invoice", basePath: "/purchaseinvoice", listPath: "/purchaseinvoice/listing" },
  { label: "Purchase Order",   basePath: "/purchaseorder",   listPath: "/purchaseorder/listing" },
  // stock movements last (tied to product master)
  { label: "Stock Adjustment", basePath: "/stockadjustment", listPath: "/stockadjustment/listing" },
  { label: "Stock Transfer",   basePath: "/stocktransfer",   listPath: "/stocktransfer/listing" },
];

const SEED_DEBTOR_CODES   = ["300-C001", "300-C002", "300-C003"];
const SEED_CREDITOR_CODES = ["400-S001", "400-S002", "400-S003"];
const SEED_PRODUCT_CODES  = ["P-001", "P-002", "P-003", "S-001", "S-002"];

// --- Main -----------------------------------------------------------------
async function cleanTransactions() {
  log("Scanning transactions for seeded records…");
  for (const mod of TXN_MODULES) {
    log(`\n== ${mod.label} ==`);
    const docs = await listAll(mod.listPath);
    const seeded = docs.filter((d) => isSeedDoc(d.master));
    const total = docs.length;
    if (!seeded.length) {
      console.log(`  - none of ${total} records match seed tag`);
      stats.kept += total;
      continue;
    }
    console.log(`  found ${seeded.length} seeded (of ${total} total)`);
    stats.kept += total - seeded.length;
    for (const d of seeded) {
      const docNo = d.master?.docNo;
      if (!docNo) { console.log(`  ! record missing docNo, skipping`); continue; }
      await deleteByDocNo(mod.label, mod.basePath, docNo);
    }
  }
}

async function cleanMasters() {
  log("\n== Master data (debtors / creditors / products) ==");
  // Products first — they're referenced by transactions; once transactions are
  // gone, products become deletable. Debtors/creditors typically also become
  // deletable once their docs are removed.
  for (const code of SEED_PRODUCT_CODES) {
    await deleteByCode("Product",  "/product",  code);
  }
  for (const code of SEED_DEBTOR_CODES) {
    await deleteByCode("Debtor",   "/debtor",   code);
  }
  for (const code of SEED_CREDITOR_CODES) {
    await deleteByCode("Creditor", "/creditor", code);
  }
}

async function main() {
  if (!process.env.AUTOCOUNT_API_KEY || !process.env.AUTOCOUNT_BASE_URL) {
    console.error("Missing AUTOCOUNT_API_KEY or AUTOCOUNT_BASE_URL — check .env.local");
    process.exit(1);
  }
  log(`Target: ${process.env.AUTOCOUNT_BASE_URL}`);
  if (DRY_RUN) log("DRY RUN — nothing will be deleted");
  if (TXN_ONLY) log("Mode: transactions only (master data preserved)");

  await cleanTransactions();
  if (!TXN_ONLY) await cleanMasters();

  console.log("\n" + "=".repeat(50));
  console.log(`Done. Deleted: ${stats.deleted}, kept: ${stats.kept}, failed: ${stats.failed}`);
  if (DRY_RUN) console.log("(dry run — no records were actually deleted)");
  console.log("=".repeat(50));
  if (stats.failed > 0) process.exit(2);
}

main().catch((e) => { console.error("Fatal error:", friendly(e)); process.exit(1); });
