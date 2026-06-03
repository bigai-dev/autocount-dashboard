"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Plus } from "lucide-react";

export interface LineItem {
  description: string;
  qty: number | string;
  unitPrice: number | string;
}

interface Props {
  initial?: LineItem[];
}

let nextLineId = 0;

export function LineItemsEditor({ initial }: Props) {
  const [lines, setLines] = useState<(LineItem & { _id: number })[]>(() => {
    const seed = initial && initial.length ? initial : [{ description: "", qty: 1, unitPrice: 0 }];
    return seed.map((l) => ({ ...l, _id: nextLineId++ }));
  });

  function addLine() {
    setLines((ls) => [...ls, { description: "", qty: 1, unitPrice: 0, _id: nextLineId++ }]);
  }

  function removeLine(id: number) {
    setLines((ls) => (ls.length > 1 ? ls.filter((l) => l._id !== id) : ls));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-700 uppercase tracking-wide">Line Items</span>
        <Button type="button" variant="ghost" size="sm" onClick={addLine} className="text-xs">
          <Plus className="w-3 h-3 mr-1" /> Add line
        </Button>
      </div>
      {lines.map((line) => (
        <div key={line._id} className="grid grid-cols-12 gap-2 items-center">
          <Input
            name="line_desc"
            defaultValue={line.description}
            placeholder="Description"
            className="col-span-6 h-8 text-sm"
          />
          <Input
            name="line_qty"
            type="number"
            step="0.01"
            defaultValue={String(line.qty)}
            placeholder="Qty"
            className="col-span-2 h-8 text-sm text-right num"
          />
          <Input
            name="line_price"
            type="number"
            step="0.01"
            defaultValue={String(line.unitPrice)}
            placeholder="Unit Price"
            className="col-span-3 h-8 text-sm text-right num"
          />
          <button
            type="button"
            onClick={() => removeLine(line._id)}
            className="col-span-1 text-red-500 hover:text-red-700"
            aria-label="Remove line"
          >
            <X className="w-4 h-4 mx-auto" />
          </button>
        </div>
      ))}
    </div>
  );
}
