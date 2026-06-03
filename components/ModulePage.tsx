import autocount, { friendly } from "@/lib/autocount";
import { fetchAllPages, getPath } from "@/lib/helpers";
import type { ModuleConfig } from "@/lib/modules";
import { fmtMYR, fmtDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableHead, TableHeader, TableRow, TableCell, TableBody } from "@/components/ui/table";
import { ConfirmForm } from "@/components/ConfirmForm";
import { ListSearch } from "@/components/ListSearch";
import { ModuleEditor } from "@/components/ModuleEditor";
import { ModuleViewer } from "@/components/ModuleViewer";
import { deleteModuleRecord, voidModuleRecord } from "@/actions/modules";

interface Props {
  moduleKey: string;
  cfg: ModuleConfig;
}

function formatCell(v: unknown, col: ModuleConfig["columns"][number]): string {
  if (v == null || v === "") return "";
  if (col.boolean) return v ? "Yes" : "No";
  if (col.date) return fmtDate(String(v));
  if (col.num) return fmtMYR(Number(v));
  return String(v);
}

export async function ModulePage({ moduleKey, cfg }: Props) {
  let records: Record<string, unknown>[] = [];
  let apiError: string | null = null;
  try {
    records = await fetchAllPages<Record<string, unknown>>(
      autocount,
      cfg.listPath,
      {},
      cfg.listMethod ?? "GET",
    );
  } catch (e) {
    apiError = friendly(e);
  }

  const rowClass = `${moduleKey}-row`;

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{cfg.title}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {records.length} record{records.length === 1 ? "" : "s"} · API:{" "}
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{cfg.basePath}</code>
          </p>
        </div>
        <ModuleEditor
          moduleKey={moduleKey}
          singular={cfg.singular}
          template={cfg.template}
          mode="create"
          trigger={<Button size="sm">+ New {cfg.singular}</Button>}
        />
      </div>

      {apiError && (
        <div className="p-4 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm mb-4">
          API error: {apiError}
        </div>
      )}

      <Card className="overflow-hidden">
        <ListSearch rowClass={rowClass} placeholder="Search…" />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {cfg.columns.map((col) => (
                  <TableHead key={col.label} className={col.num ? "text-right" : ""}>
                    {col.label}
                  </TableHead>
                ))}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.length === 0 && (
                <TableRow>
                  <TableCell colSpan={cfg.columns.length + 1} className="text-center text-slate-500 text-sm py-12">
                    No records yet.
                  </TableCell>
                </TableRow>
              )}
              {records.map((rec, i) => {
                const id = String(getPath(rec, cfg.idPath) || "");
                return (
                  <TableRow key={id || i} className={rowClass} data-search={JSON.stringify(rec).toLowerCase()}>
                    {cfg.columns.map((col) => {
                      const v = getPath(rec, col.path);
                      const display = formatCell(v, col);
                      const cls = [
                        col.mono ? "font-mono text-xs text-slate-700" : "text-slate-700",
                        col.num ? "num" : "",
                      ].join(" ");
                      return (
                        <TableCell key={col.label} className={cls}>
                          {display}
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <ModuleViewer
                        moduleKey={moduleKey}
                        singular={cfg.singular}
                        id={id}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-slate-500 hover:underline">
                            View
                          </Button>
                        }
                      />
                      <ModuleEditor
                        moduleKey={moduleKey}
                        singular={cfg.singular}
                        template={cfg.template}
                        mode="edit"
                        initialId={id}
                        trigger={
                          <Button variant="ghost" size="sm" className="text-xs h-auto px-2 py-1 text-brand-600 hover:underline">
                            Edit
                          </Button>
                        }
                      />
                      {cfg.hasVoid && (
                        <ConfirmForm
                          action={voidModuleRecord.bind(null, moduleKey, id)}
                          message={`Void ${cfg.singular} ${id}?`}
                          label="Void"
                          variant="warning"
                        />
                      )}
                      <ConfirmForm
                        action={deleteModuleRecord.bind(null, moduleKey, id)}
                        message={`Delete ${cfg.singular} ${id}?`}
                        label="Delete"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    </>
  );
}
