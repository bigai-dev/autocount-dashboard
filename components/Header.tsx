"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const TITLES: Record<string, string> = {
  "/": "Overview",
  "/invoices": "Invoices",
  "/debtors": "Debtors",
  "/creditors": "Creditors",
  "/payments": "Payments",
  "/quotations": "Quotations",
  "/creditnotes": "Credit Notes",
  "/journal-entries": "Journal Entries",
  "/knock-off-entries": "Knock-Off Entries",
  "/products": "Products",
  "/purchase-invoices": "Purchase Invoices",
  "/purchase-orders": "Purchase Orders",
  "/purchase-returns": "Purchase Returns",
  "/stock-adjustments": "Stock Adjustments",
  "/stock-transfers": "Stock Transfers",
  "/tax-entities": "Tax Entities",
  "/refdata": "Reference Data",
};

export function Header({ companyName }: { companyName: string }) {
  const pathname = usePathname();
  const title = TITLES[pathname] || "Page";
  const [now, setNow] = useState("");

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      setNow(
        `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
      );
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="px-8 py-3 flex items-center justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">{title}</div>
          <div className="text-sm font-semibold text-slate-900">{companyName}</div>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <div className="hidden md:flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Connected to AutoCount Cloud</span>
          </div>
          <div className="tabular">As at {now}</div>
        </div>
      </div>
    </header>
  );
}
