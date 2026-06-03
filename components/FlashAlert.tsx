"use client";

import { useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import type { Flash } from "@/lib/flash";

export function FlashAlert({ flash }: { flash: Flash }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const Icon = flash.type === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div
      className={`mb-4 px-4 py-3 rounded-md border text-sm flex items-start gap-2 ${
        flash.type === "success"
          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
          : "bg-red-50 border-red-200 text-red-800"
      }`}
    >
      <Icon className="w-4 h-4 mt-0.5 flex-shrink-0" />
      <span className="flex-1 break-words">{flash.text}</span>
      <button
        type="button"
        onClick={() => setHidden(true)}
        className="text-current opacity-60 hover:opacity-100"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
