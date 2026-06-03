"use client";

import * as React from "react";
import { NativeSelect } from "./native-select";
import { Input } from "./input";

const OTHER = "__other__";

interface Props {
  name: string;
  options: string[];
  required?: boolean;
  defaultValue?: string;
  id?: string;
  placeholder?: string;
}

/**
 * A select dropdown that always offers an "Other (type custom)" option.
 * When picked, the select is replaced with a text input. The form-submitted
 * value comes from whichever control is currently active (via a hidden field).
 */
export function SmartSelect({ name, options, required, defaultValue = "", id, placeholder }: Props) {
  const inOptions = !!defaultValue && options.includes(defaultValue);
  const startInCustom = !!defaultValue && !inOptions;
  const [mode, setMode] = React.useState<"select" | "custom">(startInCustom ? "custom" : "select");
  const [value, setValue] = React.useState(defaultValue);

  function onSelectChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const v = e.target.value;
    if (v === OTHER) {
      setMode("custom");
      setValue("");
      return;
    }
    setValue(v);
  }

  return (
    <div className="space-y-1.5">
      {mode === "select" ? (
        <NativeSelect id={id} value={value} onChange={onSelectChange} required={required}>
          {options.length === 0 && <option value="">— Select —</option>}
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          <option value={OTHER}>Other (type custom)…</option>
        </NativeSelect>
      ) : (
        <div className="flex gap-2">
          <Input
            id={id}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            required={required}
            autoFocus
          />
          <button
            type="button"
            onClick={() => { setMode("select"); setValue(options[0] || ""); }}
            className="text-xs text-slate-500 hover:text-slate-700 underline whitespace-nowrap"
          >
            ← Back
          </button>
        </div>
      )}
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
