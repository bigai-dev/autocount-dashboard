"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";

interface Props {
  value: string;
  options: { value: string; label: string }[];
  paramName?: string;
}

export function SalesRangeSelect({ value, options, paramName = "salesRange" }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const params = new URLSearchParams(search.toString());
    params.set(paramName, e.target.value);
    router.push(`${pathname}?${params.toString()}#sales`, { scroll: false });
  }

  return (
    <select
      id="sales"
      value={value}
      onChange={onChange}
      className="text-sm text-slate-700 bg-transparent border border-slate-200 rounded-md px-2.5 py-1 hover:border-slate-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-200"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
