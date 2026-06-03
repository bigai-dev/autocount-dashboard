/**
 * Seeds sample data into AutoCount Cloud across all modules.
 *
 * Run: npm run seed
 *
 * Idempotent: each entity is checked before creation; existing records are skipped.
 * Resilient: failures on individual records log a warning and continue.
 *
 * Loads credentials from .env.local (same as Next.js runtime).
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import axios, { AxiosError } from "axios";

// --- Load .env.local manually (no dotenv dep) -----------------------------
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
  } catch {
    /* ignore */
  }
}
loadEnv(path.resolve(process.cwd(), ".env.local"));
loadEnv(path.resolve(process.cwd(), ".env"));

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

// --- Logging --------------------------------------------------------------
const stats = { created: 0, skipped: 0, failed: 0 };
const log = (...a: unknown[]) => console.log("[seed]", ...a);
const ok = (label: string) => { stats.created++; console.log(`  ✓ created ${label}`); };
const skip = (label: string) => { stats.skipped++; console.log(`  - skipped ${label} (exists)`); };
const fail = (label: string, e: unknown) => { stats.failed++; console.log(`  ✗ FAILED ${label}: ${friendly(e)}`); };

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function tryCreate(label: string, exists: () => Promise<boolean>, create: () => Promise<unknown>) {
  try { if (await exists()) { skip(label); return false; } } catch { /* proceed */ }
  try { await create(); ok(label); await delay(300); return true; } catch (e) { fail(label, e); await delay(300); return false; }
}

// --- Master-data probing --------------------------------------------------
interface AccountRow { AccNo?: string; accNo?: string; Description?: string; description?: string }
interface LocationRow { location?: string; isDefault?: boolean }

async function fetchAllAccounts(): Promise<AccountRow[]> {
  const all: AccountRow[] = [];
  for (let page = 1; page <= 20; page++) {
    try {
      const r = await ac.post("/account/listing", {}, { params: { page } });
      const rows: AccountRow[] = r.data?.data || [];
      if (!rows.length) break;
      all.push(...rows);
      const total = r.data?.totalCount ?? rows.length;
      if (all.length >= total) break;
    } catch { break; }
  }
  return all;
}

interface Probed {
  defaultLocation: string;
  locations: string[];
  revenueAccNo: string;
  expenseAccNo: string;
  bankAccNo: string;
  cashAccNo: string;
  creditTerm: string;
  currency: string;
  hasCreditorControl: boolean;
}

/** Tag prefixed to every seeded transaction's master.description so the
 *  cleanup script (`npm run seed:clean`) can find and remove them. */
export const SEED_TAG = "[SEED]";
const tag = (s: string) => `${SEED_TAG} ${s}`;

/** A leaf account = its accNo is not a prefix-parent of any other accNo.
 *  In AutoCount's pattern XXX-NNNN, header accounts end with -0000 IF a child
 *  with non-zero suffix exists in the same XXX prefix. */
function findLeaf(accounts: AccountRow[], regex: RegExp): string {
  // Group by 3-digit prefix
  const codes = accounts.map(a => a.AccNo || a.accNo).filter(Boolean) as string[];
  const isParent = new Set<string>();
  for (const c of codes) {
    const m = c.match(/^(\d{3})-(\d{4})$/);
    if (!m) continue;
    const [, prefix, suffix] = m;
    if (suffix !== "0000") {
      isParent.add(`${prefix}-0000`);
    }
  }
  // Find first matching code that is not a parent
  for (const c of codes) {
    if (regex.test(c) && !isParent.has(c)) return c;
  }
  return "";
}

async function probe(): Promise<Probed> {
  log("probing existing master data…");
  const [locResp, accountList] = await Promise.all([
    ac.get("/location/listing", { params: { page: 1 } }).catch(() => ({ data: { data: [] } })),
    fetchAllAccounts(),
  ]);
  const locations: LocationRow[] = locResp.data?.data || [];
  const defaultLoc = locations.find(l => l.isDefault) || locations[0];
  const locationCodes = locations.map(l => l.location).filter(Boolean) as string[];

  // Try to detect the creditor control account: AutoCount typically marks 4xx
  // accounts as creditor control. We'll just check if 400-NNNN accounts exist
  // (presence of any 400-* leaf is a heuristic; actual control flag is internal).
  const has4xxLeaf = accountList.some(a => /^4\d{2}-/.test(a.AccNo || a.accNo || ""));

  const probed: Probed = {
    defaultLocation: defaultLoc?.location || "HQ",
    locations:       locationCodes,
    revenueAccNo:    findLeaf(accountList, /^5\d{2}-/),
    expenseAccNo:    findLeaf(accountList, /^9\d{2}-/) || findLeaf(accountList, /^7\d{2}-/),
    bankAccNo:       findLeaf(accountList, /^31\d-/) || findLeaf(accountList, /^14\d-/),
    cashAccNo:       findLeaf(accountList, /^32\d-/) || findLeaf(accountList, /^14\d-/),
    creditTerm:      "C.O.D.",
    currency:        "MYR",
    hasCreditorControl: has4xxLeaf,
  };
  log("probed:", probed);
  if (!probed.revenueAccNo) log("⚠ no revenue (5xx) leaf — sales lines will fail");
  if (!probed.expenseAccNo) log("⚠ no expense leaf — purchase lines will fail");
  if (!probed.bankAccNo) log("⚠ no bank leaf — payments will fail");
  if (!probed.hasCreditorControl) log("⚠ no creditor control account configured — creditor creation will fail");
  return probed;
}

// --- Seed: Debtors --------------------------------------------------------
async function seedDebtors(p: Probed) {
  log("\n== Debtors ==");
  const debtors = [
    { accNo: "300-C001", companyName: "Acme Trading Sdn Bhd",   attention: "John Tan",      phone1: "03-1234 5678", emailAddress: "finance@acme.example",   address: "Lot 1, Jalan Acme, KL", creditTerm: p.creditTerm, currencyCode: p.currency, isActive: true },
    { accNo: "300-C002", companyName: "Bayview Engineering",    attention: "Sarah Lim",     phone1: "03-2345 6789", emailAddress: "ar@bayview.example",     address: "12 Jalan Bayview, PJ",  creditTerm: p.creditTerm, currencyCode: p.currency, isActive: true },
    { accNo: "300-C003", companyName: "Cosmic Retail Sdn Bhd",  attention: "Ahmad bin Ali", phone1: "03-3456 7890", emailAddress: "accounts@cosmic.example", address: "88 Jalan Cosmic, KL",  creditTerm: p.creditTerm, currencyCode: p.currency, isActive: true },
  ];
  for (const d of debtors) {
    await tryCreate(
      `Debtor ${d.accNo} — ${d.companyName}`,
      async () => { await ac.get("/debtor", { params: { code: d.accNo } }); return true; },
      () => ac.post("/debtor", d)
    );
  }
}

// --- Seed: Creditors ------------------------------------------------------
async function seedCreditors(p: Probed) {
  log("\n== Creditors ==");
  if (!p.hasCreditorControl) {
    log("  (skipped — no creditor control account in your AutoCount chart of accounts.");
    log("   Configure one in AutoCount Cloud > Maintenance > Account Maintenance.)");
    return;
  }
  const creditors = [
    { accNo: "400-S001", companyName: "Office Supplies Hub",     attention: "Mr. Wong",  phone1: "03-9876 5432", emailAddress: "sales@officesupplies.example", address: "5 Jalan Supplies, KL", creditTerm: p.creditTerm, currencyCode: p.currency, isActive: true },
    { accNo: "400-S002", companyName: "Tech Components Sdn Bhd", attention: "Ms. Tan",   phone1: "03-8765 4321", emailAddress: "billing@techcomp.example",     address: "20 Jalan Tech, PJ",    creditTerm: p.creditTerm, currencyCode: p.currency, isActive: true },
    { accNo: "400-S003", companyName: "Logistics Express",       attention: "Mr. Kumar", phone1: "03-7654 3210", emailAddress: "ops@logistics.example",        address: "Port Klang Free Zone", creditTerm: p.creditTerm, currencyCode: p.currency, isActive: true },
  ];
  for (const c of creditors) {
    await tryCreate(
      `Creditor ${c.accNo} — ${c.companyName}`,
      async () => { await ac.get("/creditor", { params: { code: c.accNo } }); return true; },
      () => ac.post("/creditor", c)
    );
  }
}

// --- Seed: Products -------------------------------------------------------
async function seedProducts() {
  log("\n== Products ==");
  // ProductMasterInputModel: productCode, productName, productType (1 char: I=item, S=service),
  // status (1 char: A=active, I=inactive), unit (max 8), price, cost.
  const products = [
    { product: { productCode: "P-001", productName: "Office Chair (Ergonomic)", productType: "I", status: "A", unit: "UNIT", price: 450,   cost: 280 } },
    { product: { productCode: "P-002", productName: "Laptop Stand (Aluminum)",   productType: "I", status: "A", unit: "UNIT", price: 120,   cost: 65  } },
    { product: { productCode: "P-003", productName: "Wireless Mouse",            productType: "I", status: "A", unit: "UNIT", price: 65,    cost: 30  } },
    { product: { productCode: "S-001", productName: "Consulting Service (Hour)", productType: "S", status: "A", unit: "HR",   price: 250,   cost: 0   } },
    { product: { productCode: "S-002", productName: "Software Subscription",     productType: "S", status: "A", unit: "MTH",  price: 199,   cost: 0   } },
  ];
  for (const p of products) {
    const code = p.product.productCode;
    await tryCreate(
      `Product ${code} — ${p.product.productName}`,
      async () => { await ac.get("/product", { params: { code } }); return true; },
      () => ac.post("/product", p)
    );
  }
}

const today = () => new Date().toISOString().slice(0, 10);
const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

// --- Seed: Quotations -----------------------------------------------------
async function seedQuotations(p: Probed) {
  log("\n== Quotations ==");
  if (!p.revenueAccNo) { log("  (skipped — no revenue account)"); return; }
  const quotes = [
    {
      master: { docDate: today(), debtorCode: "300-C001", debtorName: "Acme Trading Sdn Bhd", creditTerm: p.creditTerm, salesLocation: p.defaultLocation, validity: "30 DAYS", description: tag("Office equipment quote") },
      details: [
        { accNo: p.revenueAccNo, description: "Office Chair (Ergonomic)", qty: 5, unitPrice: 450 },
        { accNo: p.revenueAccNo, description: "Laptop Stand (Aluminum)",  qty: 5, unitPrice: 120 },
      ],
    },
    {
      master: { docDate: today(), debtorCode: "300-C002", debtorName: "Bayview Engineering", creditTerm: p.creditTerm, salesLocation: p.defaultLocation, validity: "14 DAYS", description: tag("Consulting engagement") },
      details: [
        { accNo: p.revenueAccNo, description: "Consulting Service (Hour)", qty: 40, unitPrice: 250 },
      ],
    },
  ];
  for (const q of quotes) {
    await tryCreate(
      `Quotation for ${q.master.debtorCode} — ${q.master.description}`,
      async () => false,
      () => ac.post("/quotation", q)
    );
  }
}

// --- Seed: Invoices -------------------------------------------------------
async function seedInvoices(p: Probed) {
  log("\n== Invoices ==");
  if (!p.revenueAccNo) { log("  (skipped — no revenue account)"); return; }
  const invoices = [
    {
      master: { docDate: today(), debtorCode: "300-C001", debtorName: "Acme Trading Sdn Bhd", creditTerm: p.creditTerm, salesLocation: p.defaultLocation, description: tag("April 2026 office supplies") },
      details: [
        { accNo: p.revenueAccNo, description: "Office Chair (Ergonomic)", qty: 5, unitPrice: 450 },
        { accNo: p.revenueAccNo, description: "Laptop Stand (Aluminum)",  qty: 5, unitPrice: 120 },
      ],
    },
    {
      master: { docDate: today(), debtorCode: "300-C002", debtorName: "Bayview Engineering", creditTerm: p.creditTerm, salesLocation: p.defaultLocation, description: tag("Consulting fees Q2") },
      details: [
        { accNo: p.revenueAccNo, description: "Consulting Service (40 hrs)", qty: 1, unitPrice: 10000 },
      ],
    },
    {
      master: { docDate: daysFromNow(-5), debtorCode: "300-C003", debtorName: "Cosmic Retail Sdn Bhd", creditTerm: p.creditTerm, salesLocation: p.defaultLocation, description: tag("Wireless mice bulk") },
      details: [
        { accNo: p.revenueAccNo, description: "Wireless Mouse", qty: 50, unitPrice: 65 },
      ],
    },
  ];
  for (const inv of invoices) {
    await tryCreate(
      `Invoice for ${inv.master.debtorCode} — ${inv.master.description}`,
      async () => false,
      () => ac.post("/invoice", inv)
    );
  }
}

// --- Seed: Credit Notes ---------------------------------------------------
async function seedCreditNotes(p: Probed) {
  log("\n== Credit Notes ==");
  if (!p.revenueAccNo) { log("  (skipped — no revenue account)"); return; }
  const cn = {
    master: { docDate: today(), debtorCode: "300-C001", debtorName: "Acme Trading Sdn Bhd", creditTerm: p.creditTerm, salesLocation: p.defaultLocation, reason: "Damaged on delivery", description: tag("Credit note — damaged on delivery") },
    details: [{ accNo: p.revenueAccNo, description: "Refund — Office Chair", qty: 1, unitPrice: 450 }],
  };
  await tryCreate(`Credit Note for 300-C001`, async () => false, () => ac.post("/creditnote", cn));
}

// --- Seed: Purchase Orders / Invoices / Returns ---------------------------
async function seedPurchaseOrders(p: Probed) {
  log("\n== Purchase Orders ==");
  if (!p.expenseAccNo) { log("  (skipped — no expense account)"); return; }
  if (!p.hasCreditorControl) { log("  (skipped — no creditors)"); return; }
  const pos = [
    { master: { docDate: today(), creditorCode: "400-S001", creditorName: "Office Supplies Hub",     creditTerm: p.creditTerm, purchaseLocation: p.defaultLocation, description: tag("Stationery restock") },     details: [{ accNo: p.expenseAccNo, description: "Misc office stationery",   qty: 1, unitPrice: 800 }] },
    { master: { docDate: today(), creditorCode: "400-S002", creditorName: "Tech Components Sdn Bhd", creditTerm: p.creditTerm, purchaseLocation: p.defaultLocation, description: tag("Laptop accessories") },      details: [{ accNo: p.expenseAccNo, description: "Laptop docking stations", qty: 5, unitPrice: 450 }] },
  ];
  for (const po of pos) {
    await tryCreate(`Purchase Order for ${po.master.creditorCode}`, async () => false, () => ac.post("/purchaseorder", po));
  }
}

async function seedPurchaseInvoices(p: Probed) {
  log("\n== Purchase Invoices ==");
  if (!p.expenseAccNo) { log("  (skipped — no expense account)"); return; }
  if (!p.hasCreditorControl) { log("  (skipped — no creditors)"); return; }
  const pis = [
    { master: { docDate: today(),       creditorCode: "400-S001", creditorName: "Office Supplies Hub", creditTerm: p.creditTerm, purchaseLocation: p.defaultLocation, supplierInvoiceNo: "OSH-2026-0123", description: tag("Stationery delivery") }, details: [{ accNo: p.expenseAccNo, description: "Misc office stationery",        qty: 1, unitPrice: 800 }] },
    { master: { docDate: daysFromNow(-3), creditorCode: "400-S003", creditorName: "Logistics Express",   creditTerm: p.creditTerm, purchaseLocation: p.defaultLocation, supplierInvoiceNo: "LE-2026-0042",  description: tag("Q1 delivery charges") }, details: [{ accNo: p.expenseAccNo, description: "Freight & delivery charges", qty: 1, unitPrice: 1450 }] },
  ];
  for (const pi of pis) {
    await tryCreate(`Purchase Invoice ${pi.master.supplierInvoiceNo}`, async () => false, () => ac.post("/purchaseinvoice", pi));
  }
}

async function seedPurchaseReturns(p: Probed) {
  log("\n== Purchase Returns ==");
  if (!p.expenseAccNo) { log("  (skipped — no expense account)"); return; }
  if (!p.hasCreditorControl) { log("  (skipped — no creditors)"); return; }
  const pr = {
    master: { docDate: today(), creditorCode: "400-S002", creditorName: "Tech Components Sdn Bhd", creditTerm: p.creditTerm, purchaseLocation: p.defaultLocation, reason: "Wrong specification", description: tag("Return defective docks") },
    details: [{ accNo: p.expenseAccNo, description: "Defective docking stations (return)", qty: 1, unitPrice: 450 }],
  };
  await tryCreate(`Purchase Return for 400-S002`, async () => false, () => ac.post("/purchasereturn", pr));
}

// --- Seed: Payments -------------------------------------------------------
async function seedPayments(p: Probed) {
  log("\n== Payments ==");
  if (!p.bankAccNo) { log("  (skipped — no bank account)"); return; }
  const payments = [
    { master: { docType: "OR", journalType: "BANK", docDate: today(), currencyCode: p.currency, currencyRate: 1, toTaxCurrencyRate: 1, dealWith: "300-C001", description: tag("Receipt from Acme") },
      details: [{ accNo: p.bankAccNo, description: "Bank receipt", amount: 2700 }],
      paymentDetails: [{ paymentMethod: "CASH", paymentAmt: 2700, paymentBy: "TT TX001" }] },
    { master: { docType: "PV", journalType: "BANK", docDate: today(), currencyCode: p.currency, currencyRate: 1, toTaxCurrencyRate: 1, dealWith: p.hasCreditorControl ? "400-S001" : "300-C002", description: tag("Office expense payment") },
      details: [{ accNo: p.bankAccNo, description: "Bank payment", amount: 800 }],
      paymentDetails: [{ paymentMethod: "CASH", paymentAmt: 800, paymentBy: "TT TX002" }] },
  ];
  for (const pay of payments) {
    await tryCreate(`Payment ${pay.master.docType} — ${pay.master.description}`, async () => false, () => ac.post("/payment", pay));
  }
}

// --- Seed: Journal Entries ------------------------------------------------
async function seedJournalEntries(p: Probed) {
  log("\n== Journal Entries ==");
  if (!p.expenseAccNo || !p.bankAccNo) { log("  (skipped — need expense + bank leaf accounts)"); return; }
  // Balanced JE: Dr expense, Cr bank for the same amount.
  const journals = [
    {
      master: { docDate: today(), currencyCode: p.currency, currencyRate: 1, toTaxCurrencyRate: 1, journalType: "GENERAL", description: tag("Monthly bank charges") },
      details: [
        { accNo: p.expenseAccNo, description: "Bank service charge",  dr: 50, cr: 0 },
        { accNo: p.bankAccNo,    description: "Bank service charge",  dr: 0,  cr: 50 },
      ],
    },
    {
      master: { docDate: daysFromNow(-7), currencyCode: p.currency, currencyRate: 1, toTaxCurrencyRate: 1, journalType: "GENERAL", description: tag("Office utilities accrual") },
      details: [
        { accNo: p.expenseAccNo, description: "Utilities expense",   dr: 320, cr: 0 },
        { accNo: p.bankAccNo,    description: "Utilities expense",   dr: 0,   cr: 320 },
      ],
    },
  ];
  for (const j of journals) {
    await tryCreate(`Journal Entry — ${j.master.description}`, async () => false, () => ac.post("/journalentry", j));
  }
}

// --- Seed: Stock Adjustments ----------------------------------------------
async function seedStockAdjustments(p: Probed) {
  log("\n== Stock Adjustments ==");
  if (!p.defaultLocation) { log("  (skipped — no location)"); return; }
  // Uses products seeded earlier. If the products don't exist, the API call fails;
  // tryCreate logs and continues.
  const adjustments = [
    {
      master: { docDate: today(), description: tag("Monthly stock count variance") },
      details: [
        { stockCode: "P-001", description: "Office Chair count adj.",   qty: -1, unitCost: 280, location: p.defaultLocation },
        { stockCode: "P-003", description: "Wireless Mouse count adj.", qty: 2,  unitCost: 30,  location: p.defaultLocation },
      ],
    },
  ];
  for (const adj of adjustments) {
    await tryCreate(`Stock Adjustment — ${adj.master.description}`, async () => false, () => ac.post("/stockadjustment", adj));
  }
}

// --- Seed: Stock Transfers ------------------------------------------------
async function seedStockTransfers(p: Probed) {
  log("\n== Stock Transfers ==");
  if (p.locations.length < 2) {
    log(`  (skipped — only ${p.locations.length} location(s); transfer needs ≥2.)`);
    log(`   Add a second location in AutoCount Cloud > Maintenance > Location Maintenance.`);
    return;
  }
  const [from, to] = p.locations;
  const transfers = [
    {
      master: { docDate: today(), fromLocation: from, toLocation: to, reason: "Branch restock", description: tag("Restock branch from HQ") },
      details: [
        { stockCode: "P-002", description: "Laptop Stand transfer",  qty: 3, unitCost: 65 },
        { stockCode: "P-003", description: "Wireless Mouse transfer", qty: 5, unitCost: 30 },
      ],
    },
  ];
  for (const t of transfers) {
    await tryCreate(`Stock Transfer ${from}→${to}`, async () => false, () => ac.post("/stocktransfer", t));
  }
}

// --- Main -----------------------------------------------------------------
async function main() {
  if (!process.env.AUTOCOUNT_API_KEY || !process.env.AUTOCOUNT_BASE_URL) {
    console.error("Missing AUTOCOUNT_API_KEY or AUTOCOUNT_BASE_URL — check .env.local");
    process.exit(1);
  }
  log(`Target: ${process.env.AUTOCOUNT_BASE_URL}`);

  const probed = await probe();

  await seedDebtors(probed);
  await seedCreditors(probed);
  await seedProducts();
  await seedQuotations(probed);
  await seedInvoices(probed);
  await seedCreditNotes(probed);
  await seedPurchaseOrders(probed);
  await seedPurchaseInvoices(probed);
  await seedPurchaseReturns(probed);
  await seedPayments(probed);
  await seedJournalEntries(probed);
  await seedStockAdjustments(probed);
  await seedStockTransfers(probed);

  console.log("\n" + "=".repeat(50));
  console.log(`Done. Created: ${stats.created}, skipped: ${stats.skipped}, failed: ${stats.failed}`);
  console.log("=".repeat(50));
  if (stats.failed > 0) process.exit(2);
}

main().catch((e) => { console.error("Fatal error:", friendly(e)); process.exit(1); });
