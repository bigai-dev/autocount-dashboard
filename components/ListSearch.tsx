"use client";

import { useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";

interface Props {
  rowClass: string;
  placeholder?: string;
  initial?: string;
}

export function ListSearch({ rowClass, placeholder = "Search…", initial = "" }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    const handler = () => {
      const q = input.value.toLowerCase();
      document.querySelectorAll<HTMLTableRowElement>(`.${rowClass}`).forEach((r) => {
        r.style.display = r.dataset.search?.includes(q) ? "" : "none";
      });
    };
    input.addEventListener("input", handler);
    return () => input.removeEventListener("input", handler);
  }, [rowClass]);

  return (
    <div className="p-4 border-b border-slate-100">
      <Input ref={ref} defaultValue={initial} placeholder={placeholder} className="max-w-sm" />
    </div>
  );
}
