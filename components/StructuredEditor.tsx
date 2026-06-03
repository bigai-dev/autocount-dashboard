"use client";

import { useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

// Auto-generates a form for any object/template shape used by the AutoCount
// modules. Strings → text, numbers → number, booleans → checkbox, ISO date
// strings or keys ending in *Date → date picker, arrays of objects → repeating
// row editor, nested objects → labeled fieldset.

type Json = unknown;
type JsonObject = Record<string, Json>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
const DATE_KEY = /date$/i;
const READONLY_KEYS = new Set(["docNo", "total", "createdDate", "modifiedDate", "createdBy", "modifiedBy"]);

function humanize(key: string): string {
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
}
function isPlainObject(v: unknown): v is JsonObject {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function isDateValue(key: string, v: unknown): boolean {
  if (typeof v === "string" && ISO_DATE.test(v)) return true;
  if (DATE_KEY.test(key) && (v == null || v === "" || typeof v === "string")) return true;
  return false;
}
function asDateInputValue(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.slice(0, 10);
}

interface Props {
  value: Json;
  onChange: (next: Json) => void;
  // Top-level keys to lock as read-only on edit (e.g. master.docNo).
  // Currently uses heuristic READONLY_KEYS; pass `editMode` to scope.
  editMode?: boolean;
}

export function StructuredEditor({ value, onChange, editMode }: Props) {
  // Compute a stable key set from the initial render so adding fields doesn't
  // remount existing inputs.
  const initialKeyset = useMemo(() => collectKeys(value), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!isPlainObject(value)) {
    return (
      <Textarea value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} rows={6} />
    );
  }
  return <ObjectFields obj={value} onChange={onChange} editMode={!!editMode} keyset={initialKeyset} />;
}

function collectKeys(v: Json, depth = 0): Set<string> {
  const set = new Set<string>();
  if (depth > 5) return set;
  if (isPlainObject(v)) {
    for (const k of Object.keys(v)) set.add(k);
  }
  return set;
}

interface FieldsProps {
  obj: JsonObject;
  onChange: (next: JsonObject) => void;
  editMode: boolean;
  keyset: Set<string>;
}

function ObjectFields({ obj, onChange, editMode }: FieldsProps) {
  function setField(key: string, v: Json) {
    onChange({ ...obj, [key]: v });
  }
  const entries = Object.entries(obj);
  const scalars = entries.filter(([, v]) => !isPlainObject(v) && !Array.isArray(v));
  const nestedObjects = entries.filter(([, v]) => isPlainObject(v));
  const arrays = entries.filter(([, v]) => Array.isArray(v));

  return (
    <div className="space-y-4">
      {scalars.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {scalars.map(([k, v]) => (
            <ScalarField
              key={k}
              k={k}
              v={v}
              readOnly={editMode && READONLY_KEYS.has(k)}
              onChange={(nv) => setField(k, nv)}
            />
          ))}
        </div>
      )}
      {nestedObjects.map(([k, v]) => (
        <fieldset key={k} className="border border-slate-200 rounded p-3 space-y-3">
          <legend className="px-1 text-xs font-semibold text-slate-600 uppercase tracking-wide">
            {humanize(k)}
          </legend>
          <ObjectFields
            obj={v as JsonObject}
            onChange={(nv) => setField(k, nv)}
            editMode={editMode}
            keyset={collectKeys(v)}
          />
        </fieldset>
      ))}
      {arrays.map(([k, v]) => (
        <ArrayField key={k} k={k} arr={v as Json[]} onChange={(nv) => setField(k, nv)} editMode={editMode} />
      ))}
    </div>
  );
}

function ScalarField({
  k, v, readOnly, onChange,
}: {
  k: string;
  v: Json;
  readOnly?: boolean;
  onChange: (nv: Json) => void;
}) {
  const id = `f-${k}`;

  if (typeof v === "boolean") {
    return (
      <div className="col-span-2 flex items-center gap-2 pt-1">
        <input
          id={id}
          type="checkbox"
          checked={v}
          onChange={(e) => onChange(e.target.checked)}
          disabled={readOnly}
          className="h-4 w-4 rounded border-slate-300"
        />
        <Label htmlFor={id} className="text-sm">{humanize(k)}</Label>
      </div>
    );
  }

  if (isDateValue(k, v)) {
    return (
      <div>
        <Label htmlFor={id}>{humanize(k)}</Label>
        <Input
          id={id}
          type="date"
          value={asDateInputValue(v)}
          onChange={(e) => onChange(e.target.value || "")}
          readOnly={readOnly}
        />
      </div>
    );
  }

  if (typeof v === "number") {
    return (
      <div>
        <Label htmlFor={id}>{humanize(k)}</Label>
        <Input
          id={id}
          type="number"
          step="any"
          value={Number.isFinite(v) ? v : ""}
          onChange={(e) => {
            const s = e.target.value;
            if (s === "") onChange(0);
            else {
              const n = Number(s);
              onChange(Number.isFinite(n) ? n : 0);
            }
          }}
          readOnly={readOnly}
        />
      </div>
    );
  }

  // Long-text heuristic for richer fields
  const text = typeof v === "string" ? v : v == null ? "" : String(v);
  const isLong = text.length > 80 || /(description|note|remark|address|message)/i.test(k);

  if (isLong) {
    return (
      <div className="col-span-2">
        <Label htmlFor={id}>{humanize(k)}</Label>
        <Textarea
          id={id}
          value={text}
          rows={2}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
        />
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={id}>{humanize(k)}</Label>
      <Input
        id={id}
        type="text"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
      />
    </div>
  );
}

function ArrayField({
  k, arr, onChange, editMode,
}: {
  k: string;
  arr: Json[];
  onChange: (next: Json[]) => void;
  editMode: boolean;
}) {
  const isObjectRows = arr.length > 0 && arr.every(isPlainObject);
  // Determine columns from existing rows (or empty default).
  const cols = isObjectRows
    ? Array.from(new Set((arr as JsonObject[]).flatMap((r) => Object.keys(r))))
    : [];
  const blankRow: JsonObject =
    isObjectRows && arr[0] && isPlainObject(arr[0])
      ? Object.fromEntries(Object.entries(arr[0] as JsonObject).map(([kk, vv]) => [kk, blankValue(vv)]))
      : {};

  function setRow(i: number, next: JsonObject) {
    const copy = arr.slice();
    copy[i] = next;
    onChange(copy);
  }
  function removeRow(i: number) {
    const copy = arr.slice();
    copy.splice(i, 1);
    onChange(copy);
  }
  function addRow() {
    onChange([...arr, blankRow]);
  }

  return (
    <fieldset className="border border-slate-200 rounded p-3 space-y-2">
      <legend className="px-1 text-xs font-semibold text-slate-600 uppercase tracking-wide">
        {humanize(k)}
      </legend>
      {!isObjectRows && arr.length === 0 ? (
        <p className="text-xs text-slate-500">No items.</p>
      ) : null}
      {isObjectRows && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50">
              <tr>
                {cols.map((c) => (
                  <th key={c} className="px-2 py-1.5 text-left font-medium text-slate-600 whitespace-nowrap">
                    {humanize(c)}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {(arr as JsonObject[]).map((row, i) => (
                <tr key={i} className="border-t border-slate-100">
                  {cols.map((c) => (
                    <td key={c} className="p-1 align-top">
                      <RowCell
                        value={row[c]}
                        col={c}
                        onChange={(nv) => setRow(i, { ...row, [c]: nv })}
                        readOnly={editMode && READONLY_KEYS.has(c)}
                      />
                    </td>
                  ))}
                  <td className="p-1 align-top">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => removeRow(i)}
                      className="text-xs h-7 px-2"
                    >
                      ×
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Button type="button" variant="outline" size="sm" onClick={addRow} className="text-xs">
        + Add row
      </Button>
    </fieldset>
  );
}

function RowCell({
  value, col, onChange, readOnly,
}: {
  value: Json;
  col: string;
  onChange: (nv: Json) => void;
  readOnly?: boolean;
}) {
  if (typeof value === "boolean") {
    return (
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        disabled={readOnly}
        className="h-4 w-4"
      />
    );
  }
  if (isDateValue(col, value)) {
    return (
      <Input
        type="date"
        value={asDateInputValue(value)}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        className="h-8 text-xs"
      />
    );
  }
  if (typeof value === "number") {
    return (
      <Input
        type="number"
        step="any"
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => {
          const s = e.target.value;
          onChange(s === "" ? 0 : Number(s) || 0);
        }}
        readOnly={readOnly}
        className="h-8 text-xs"
      />
    );
  }
  if (isPlainObject(value) || Array.isArray(value)) {
    return <span className="text-slate-400 text-xs">{"{…}"}</span>;
  }
  return (
    <Input
      type="text"
      value={typeof value === "string" ? value : value == null ? "" : String(value)}
      onChange={(e) => onChange(e.target.value)}
      readOnly={readOnly}
      className="h-8 text-xs"
    />
  );
}

function blankValue(v: Json): Json {
  if (typeof v === "number") return 0;
  if (typeof v === "boolean") return false;
  if (Array.isArray(v)) return [];
  if (isPlainObject(v)) {
    return Object.fromEntries(Object.entries(v).map(([k, vv]) => [k, blankValue(vv)]));
  }
  return "";
}
