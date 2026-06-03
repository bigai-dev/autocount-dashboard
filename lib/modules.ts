// Module registry — drives the generic CRUD page and Server Actions.
// Bespoke modules (invoices, debtors, creditors, payments, quotations) have
// their own pages and are NOT in this registry.

export interface ColumnDef {
  label: string;
  path: string;
  mono?: boolean;
  date?: boolean;
  num?: boolean;
  boolean?: boolean;
}

export interface ModuleConfig {
  title: string;
  singular: string;
  basePath: string;        // AutoCount API path
  listPath: string;        // AutoCount listing path
  listMethod?: "GET" | "POST";
  idParam: string;         // query param name for GET/PUT/DELETE single
  idPath: string;          // dot-path to the id within a record
  columns: ColumnDef[];
  hasVoid?: boolean;
  hasStatusUpdate?: boolean;
  template: unknown;       // default JSON for create
}

const today = () => new Date().toISOString().slice(0, 10);

const docMaster = (extra: Record<string, unknown> = {}) => ({
  master: { docDate: today(), description: "", remark1: "", ...extra },
  details: [],
});

export const MODULES: Record<string, ModuleConfig> = {
  creditnotes: {
    title: "Credit Notes",
    singular: "Credit Note",
    basePath: "/creditnote",
    listPath: "/creditnote/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Debtor", path: "master.debtorCode" },
      { label: "Description", path: "master.description" },
      { label: "Total", path: "master.total", num: true },
    ],
    hasVoid: true,
    template: docMaster({ debtorCode: "", debtorName: "", creditTerm: "C.O.D.", salesLocation: "MAIN", reason: "" }),
  },
  "journal-entries": {
    title: "Journal Entries",
    singular: "Journal Entry",
    basePath: "/journalentry",
    listPath: "/journalentry/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Type", path: "master.journalType" },
      { label: "Description", path: "master.description" },
    ],
    hasVoid: true,
    template: docMaster({ currencyCode: "MYR", journalType: "GENERAL" }),
  },
  "knock-off-entries": {
    title: "Knock-Off Entries",
    singular: "Knock-Off Entry",
    basePath: "/knockoffentry",
    listPath: "/knockoffentry/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Account", path: "master.accNo" },
    ],
    template: { master: { accNo: "", docDate: today() }, details: [] },
  },
  "purchase-invoices": {
    title: "Purchase Invoices",
    singular: "Purchase Invoice",
    basePath: "/purchaseinvoice",
    listPath: "/purchaseinvoice/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Creditor", path: "master.creditorCode" },
      { label: "Supplier Inv", path: "master.supplierInvoiceNo" },
      { label: "Total", path: "master.total", num: true },
    ],
    hasVoid: true,
    template: docMaster({ creditorCode: "", creditorName: "", creditTerm: "C.O.D.", purchaseLocation: "MAIN", supplierInvoiceNo: "" }),
  },
  "purchase-orders": {
    title: "Purchase Orders",
    singular: "Purchase Order",
    basePath: "/purchaseorder",
    listPath: "/purchaseorder/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Creditor", path: "master.creditorCode" },
      { label: "Status", path: "master.status" },
      { label: "Total", path: "master.total", num: true },
    ],
    hasVoid: true,
    hasStatusUpdate: true,
    template: docMaster({ creditorCode: "", creditorName: "", creditTerm: "C.O.D.", purchaseLocation: "MAIN" }),
  },
  "purchase-returns": {
    title: "Purchase Returns",
    singular: "Purchase Return",
    basePath: "/purchasereturn",
    listPath: "/purchasereturn/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Creditor", path: "master.creditorCode" },
      { label: "Reason", path: "master.reason" },
      { label: "Total", path: "master.total", num: true },
    ],
    hasVoid: true,
    template: docMaster({ creditorCode: "", creditorName: "", creditTerm: "C.O.D.", purchaseLocation: "MAIN", reason: "" }),
  },
  "stock-adjustments": {
    title: "Stock Adjustments",
    singular: "Stock Adjustment",
    basePath: "/stockadjustment",
    listPath: "/stockadjustment/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "Description", path: "master.description" },
    ],
    hasVoid: true,
    template: docMaster(),
  },
  "stock-transfers": {
    title: "Stock Transfers",
    singular: "Stock Transfer",
    basePath: "/stocktransfer",
    listPath: "/stocktransfer/listing",
    idParam: "docNo",
    idPath: "master.docNo",
    columns: [
      { label: "Doc No", path: "master.docNo", mono: true },
      { label: "Date", path: "master.docDate", date: true },
      { label: "From", path: "master.fromLocation" },
      { label: "To", path: "master.toLocation" },
    ],
    hasVoid: true,
    template: docMaster({ fromLocation: "MAIN", toLocation: "" }),
  },
  "tax-entities": {
    title: "Tax Entities",
    singular: "Tax Entity",
    basePath: "/taxentity",
    listPath: "/taxentity/listing",
    idParam: "taxEntityId",
    idPath: "taxEntityId",
    columns: [
      { label: "ID", path: "taxEntityId", mono: true },
      { label: "Name", path: "taxEntityName" },
      { label: "Reg No", path: "taxRegisterNo" },
    ],
    template: { taxEntityName: "", taxRegisterNo: "", isActive: true },
  },
};

export interface RefDataSource {
  key: string;
  title: string;
  listPath: string;
  columns: string[];
}

export const REFDATA: RefDataSource[] = [
  { key: "area",        title: "Areas",                listPath: "/area/listing",        columns: ["areaCode", "description"] },
  { key: "department",  title: "Departments",          listPath: "/department/listing",  columns: ["deptNo", "description"] },
  { key: "docnoformat", title: "Document No Formats",  listPath: "/docnoformat/listing", columns: ["docNoFormatName", "docType", "currentNumber"] },
  { key: "location",    title: "Locations",            listPath: "/location/listing",    columns: ["locationCode", "description"] },
  { key: "salesagent",  title: "Sales Agents",         listPath: "/salesagent/listing",  columns: ["salesAgentCode", "salesAgentName"] },
];
