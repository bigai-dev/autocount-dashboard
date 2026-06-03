"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogOut } from "lucide-react";

interface NavGroup {
  label?: string;
  items: [href: string, label: string][];
}

const NAV: NavGroup[] = [
  { items: [["/", "Dashboard"]] },
  {
    label: "Sales",
    items: [
      ["/quotations", "Quotations"],
      ["/invoices", "Invoices"],
      ["/creditnotes", "Credit Notes"],
      ["/debtors", "Debtors"],
    ],
  },
  {
    label: "Purchases",
    items: [
      ["/purchase-orders", "Purchase Orders"],
      ["/purchase-invoices", "Purchase Invoices"],
      ["/purchase-returns", "Purchase Returns"],
      ["/creditors", "Creditors"],
    ],
  },
  {
    label: "Inventory",
    items: [
      ["/products", "Products"],
      ["/stock-adjustments", "Stock Adjustments"],
      ["/stock-transfers", "Stock Transfers"],
    ],
  },
  {
    label: "Accounting",
    items: [
      ["/journal-entries", "Journal Entries"],
      ["/payments", "Payments"],
      ["/knock-off-entries", "Knock-Off Entries"],
      ["/tax-entities", "Tax Entities"],
    ],
  },
  {
    label: "Reference",
    items: [["/refdata", "Reference Data"]],
  },
];

export function Sidebar({ companyName }: { companyName: string }) {
  const pathname = usePathname();
  return (
    <aside className="w-64 bg-white border-r border-slate-200 fixed h-full flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-brand-700 text-white flex items-center justify-center font-bold text-sm">
            AC
          </div>
          <div>
            <div className="font-semibold text-slate-900 text-sm leading-tight">AutoCount</div>
            <div className="text-[11px] text-slate-500 leading-tight">Accounting Dashboard</div>
          </div>
        </div>
      </div>

      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/60">
        <div className="text-[10px] uppercase tracking-wide text-slate-500 font-medium">Company</div>
        <div className="mt-0.5 text-sm font-semibold text-slate-900 truncate" title={companyName}>
          {companyName}
        </div>
      </div>

      <nav className="flex-1 px-2.5 py-3 space-y-3 text-[13px] overflow-y-auto">
        {NAV.map((group, gi) => (
          <div key={gi}>
            {group.label && (
              <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {group.label}
              </div>
            )}
            {group.items.map(([href, label]) => {
              const active = pathname === href || (href !== "/" && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "block px-3 py-1.5 rounded-md transition-colors",
                    active
                      ? "bg-brand-700 text-white font-semibold shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200">
        <button
          type="button"
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 text-[13px]"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}
