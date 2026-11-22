import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { estimateTradeLabels } from "../../lib/estimateTrades";
import {
  amount, decimalInput, isCompleteLine, templateRows,
  type DraftLine, type RetailEstimateDraft, type ScopeGroup,
} from "../../lib/retailEstimateDraft";

const fieldClass = "w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-700 focus:ring-1 focus:ring-zinc-700";
const columns = "grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,.65fr)_minmax(0,.65fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,.85fr)_2rem] md:items-start";
const currency = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function RetailScopeEditor({ draft, onChange, showIncludedFirst = false }: {
  draft: RetailEstimateDraft;
  onChange: (draft: RetailEstimateDraft) => void;
  showIncludedFirst?: boolean;
}) {
  const groups: ScopeGroup[] = [...draft.trades];
  if (draft.rows.legacy?.length) groups.unshift("legacy");
  const [selectedGroup, setSelectedGroup] = useState<ScopeGroup | "included">();
  const [newLineId, setNewLineId] = useState("");
  const includedRows = groups.flatMap(group => (draft.rows[group] ?? [])
    .filter(line => line.included).map(line => ({ line, group })));
  const firstWithItems = includedRows[0]?.group;
  const defaultGroup = (showIncludedFirst && firstWithItems ? "included" : firstWithItems) ?? draft.trades[0] ?? groups[0];
  const group = selectedGroup === "included" || (selectedGroup && groups.includes(selectedGroup)) ? selectedGroup : defaultGroup;
  const labelFor = (value: ScopeGroup) => value === "legacy" ? "Partidas anteriores" : estimateTradeLabels[value];
  const rowsFor = (value: ScopeGroup) => draft.rows[value] ?? (value === "legacy" ? [] : templateRows(value));
  const rows = group === "included" ? includedRows : group ? rowsFor(group).map(line => ({ line, group })) : [];
  const includedCount = rows.filter(({ line }) => line.included).length;

  const saveRows = (target: ScopeGroup, next: DraftLine[]) => {
    onChange({ ...draft, rows: { ...draft.rows, [target]: next } });
  };
  const update = (target: ScopeGroup, id: string, changes: Partial<DraftLine>) => {
    saveRows(target, rowsFor(target).map(row => row.id === id ? { ...row, ...changes } : row));
  };

  const addLine = (fee = false) => {
    const target = group === "included" ? draft.trades[0] ?? groups[0] : group;
    if (!target) return;
    const id = `custom-${crypto.randomUUID()}`;
    setNewLineId(id);
    saveRows(target, [{
      id, description: "", unit: "EA", qty: "1",
      material: "", labor: "", included: true, fee, trade: target === "legacy" ? undefined : target,
    }, ...rowsFor(target)]);
  };

  return <section aria-label="Partidas de la cotización" className="no-print overflow-hidden rounded-xl border border-zinc-200 bg-white">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:px-5">
      <h2 className="text-sm font-semibold text-zinc-900">Partidas de la cotización</h2>
      {group && <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => addLine(true)} className="rounded-md border border-zinc-300 px-3 py-2 text-xs font-semibold">
          Agregar permiso o tasa
        </button>
        <button type="button" onClick={() => addLine()}
          className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-2 text-xs font-semibold text-white">
          <Plus aria-hidden="true" className="size-4" /> Agregar partida
        </button>
      </div>}
    </div>
    {!group ? <p className="px-4 py-6 text-sm text-zinc-600 sm:px-5">Selecciona un tipo de trabajo para ver sus partidas.</p> : <>
      <div role="group" aria-label="Ver partidas por tipo de trabajo" className="flex flex-wrap gap-2 px-4 pt-3 sm:px-5">
        {(includedRows.length > 0 || group === "included") && <button type="button" aria-pressed={group === "included"}
          onClick={() => setSelectedGroup("included")}
          className={`rounded-md border px-3 py-2 text-xs font-semibold ${group === "included" ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-700"}`}>
          Partidas incluidas ({includedRows.length})
        </button>}
        {groups.map(value => {
          const count = draft.rows[value]?.filter(row => row.included).length ?? 0;
          return <button key={value} type="button" aria-pressed={group === value} onClick={() => setSelectedGroup(value)}
            className={`rounded-md border px-3 py-2 text-xs font-semibold ${group === value ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-700"}`}>
            {labelFor(value)}{count > 0 && <span className="ml-2 tabular-nums">({count})</span>}
          </button>;
        })}
      </div>
      <div className="flex flex-wrap justify-between gap-2 px-4 py-3 text-xs text-zinc-600 sm:px-5">
        <p>Marca la partida para sumarla. Importe = cantidad × (precio unitario de material + precio unitario de mano de obra).
          Por ejemplo, 100 SF a $3 de material y $2 de mano de obra por SF dan $500. Deja en blanco el precio que no aplique.</p>
        <span className="font-semibold tabular-nums">{includedCount} de {rows.length} incluidas</span>
      </div>
      <div className={`${columns} hidden bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-700 md:grid sm:px-5`} aria-hidden="true">
        <span>Partida</span><span>Cantidad</span><span>Unidad</span><span>Precio unitario de material</span>
        <span>Precio unitario de mano de obra</span><span className="text-right">Importe</span><span />
      </div>
      <ul className="divide-y divide-zinc-200">
        {rows.map(({ line, group: origin }, index) => {
          const rowLabel = line.description.trim() || `Partida ${index + 1}`;
          const complete = isCompleteLine(line);
          const total = amount(line.qty) * (amount(line.material) + amount(line.labor));
          const numeric = (field: "qty" | "material" | "labor", label: string) => (
            <label className="block min-w-0">
              <span className="mb-1 block text-xs text-zinc-600 md:sr-only">{label}</span>
              <input className={`${fieldClass} tabular-nums`} value={line[field]} inputMode="decimal"
                aria-label={`${label}: ${rowLabel}`} placeholder={field === "qty" ? "0" : "—"}
                onChange={event => { if (decimalInput(event.target.value)) update(origin, line.id, { [field]: event.target.value }); }} />
            </label>
          );
          return <li key={`${origin}:${line.id}`} className={`${columns} px-4 py-3 sm:px-5 ${line.included ? "bg-amber-50/40" : ""}`}>
            <div className="col-span-2 flex items-center gap-2 md:col-span-1">
              <input type="checkbox" checked={line.included} aria-label={`Incluir ${rowLabel}`} className="size-4 shrink-0 accent-zinc-900"
                onChange={event => update(origin, line.id, { included: event.target.checked })} />
              <input aria-label={`Nombre: ${rowLabel}`} autoFocus={line.id === newLineId} className={fieldClass} value={line.description}
                placeholder="Nombre de la partida" onChange={event => update(origin, line.id, { description: event.target.value })} />
            </div>
            {numeric("qty", "Cantidad")}
            <label className="block min-w-0">
              <span className="mb-1 block text-xs text-zinc-600 md:sr-only">Unidad</span>
              <input className={fieldClass} value={line.unit} aria-label={`Unidad: ${rowLabel}`}
                onChange={event => update(origin, line.id, { unit: event.target.value })} />
            </label>
            {numeric("material", line.fee ? "Tasa por unidad" : "Precio unitario de material")}
            {line.fee ? <span className="self-center text-xs text-zinc-600">Permiso o tasa</span> : numeric("labor", "Precio unitario de mano de obra")}
            <div className="py-2 text-sm font-semibold tabular-nums text-zinc-900 md:text-right">
              <span className="mr-2 text-xs font-medium text-zinc-600 md:sr-only">Importe</span>
              {line.included && complete ? `$${currency.format(total)}` : line.included ? <span className="text-xs text-amber-800">Por completar</span> : "—"}
            </div>
            {line.id.startsWith("custom-") && <button type="button" aria-label={`Quitar ${rowLabel}`}
              onClick={() => saveRows(origin, rowsFor(origin).filter(row => row.id !== line.id))}
              className="justify-self-end rounded p-2 text-zinc-600 hover:bg-red-50 hover:text-red-700">
              <Trash2 aria-hidden="true" className="size-4" />
            </button>}
          </li>;
        })}
      </ul>
    </>}
  </section>;
}
