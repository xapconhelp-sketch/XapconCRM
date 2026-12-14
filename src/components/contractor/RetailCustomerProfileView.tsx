import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeDollarSign, CalendarDays, FileText, MapPin, Pencil, Phone, Search, Trash2, UserRound } from "lucide-react";
import { supabase } from "../../lib/supabase";
import type { Lead } from "../../types";
import { estimateStatusPresentation } from "../../lib/estimateStatus";

type ProfileTab = "Datos" | "Bitácora" | "Finanzas";
const currency = (value?: number) => value == null ? "—" : `$${new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;
const dateLabel = (value?: string) => {
  if (!value) return "Fecha no disponible";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(date);
};
const timelineDateTimeLabel = (event: Lead["timeline"][number], lead: Lead) => {
  const legacyIdTimestamp = event.id.match(/(?:^|\D)(\d{13})(?:\D|$)/)?.[1];
  const value = [event.date, event.timestamp, lead.created_at, lead.createdAt]
    .find(candidate => candidate && Number.isFinite(Date.parse(candidate)));
  const date = value ? new Date(value) : legacyIdTimestamp ? new Date(Number(legacyIdTimestamp)) : null;
  if (!date || Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(date);
};

function RetailNoteForm({ leadId, onAddNote }: { leadId: string; onAddNote: (leadId: string, content: string) => Promise<void> }) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = note.trim();
    if (!content || saving) return;
    setSaving(true);
    setError("");
    try {
      await onAddNote(leadId, content);
      setNote("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo guardar la nota.");
    } finally {
      setSaving(false);
    }
  };
  return <form onSubmit={submit} className="space-y-2 rounded-xl border border-slate-200 p-3">
    <label htmlFor="retail-note" className="block text-sm font-semibold text-slate-800">Nueva nota</label>
    <textarea id="retail-note" rows={3} value={note} disabled={saving} maxLength={4000}
      onChange={event => setNote(event.target.value)}
      className="w-full resize-y rounded-md border border-slate-300 p-2 text-sm"
      placeholder="Escribe una nota de seguimiento" />
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex justify-end">
      <button type="submit" disabled={saving || !note.trim()}
        className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
        {saving ? "Guardando…" : "Guardar nota"}
      </button>
    </div>
  </form>;
}

export default function RetailCustomerProfileView({ leads, initialFinanceLeadId, onBackToList, onEditEstimate, onDeleteClient, onAddNote }: {
  leads: Lead[];
  initialFinanceLeadId?: string;
  onBackToList?: () => void;
  onEditEstimate: (leadId: string) => void;
  onDeleteClient: (leadId: string) => Promise<void>;
  onAddNote: (leadId: string, content: string) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState(initialFinanceLeadId ?? "");
  const [tab, setTab] = useState<ProfileTab>(initialFinanceLeadId ? "Finanzas" : "Datos");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const filteredLeads = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-CO");
    if (!query) return leads;
    return leads.filter(lead => [lead.name, lead.address, lead.phone, lead.email]
      .some(value => value?.toLocaleLowerCase("es-CO").includes(query)));
  }, [leads, search]);

  useEffect(() => {
    if (selectedLeadId && !leads.some(lead => lead.id === selectedLeadId)) setSelectedLeadId("");
  }, [leads, selectedLeadId]);

  const selectedLead = leads.find(lead => lead.id === selectedLeadId);
  const [history, setHistory] = useState<{ id: string; organizationId: string; events?: Lead["timeline"] }>();
  const [historyRevision, setHistoryRevision] = useState(0);
  const organizationId = selectedLead?.organizationId;
  useEffect(() => {
    if (tab !== "Bitácora" || !selectedLeadId || !organizationId) return;
    let cancelled = false;
    const readHistory = async () => {
      const { data, error } = await supabase.from("leads").select("timeline")
        .eq("id", selectedLeadId).eq("organization_id", organizationId).maybeSingle();
      if (!cancelled) setHistory({
        id: selectedLeadId, organizationId,
        events: error || !data ? undefined : (data.timeline || []) as Lead["timeline"],
      });
    };
    void readHistory();
    return () => { cancelled = true; };
  }, [tab, selectedLeadId, organizationId, historyRevision, selectedLead?.timeline]);
  const selectedHistory = history?.id === selectedLeadId && history.organizationId === organizationId ? history : undefined;

  const estimate = selectedLead?.estimate;
  const status = estimateStatusPresentation(estimate?.status);
  const goBackToList = () => {
    setDeleteError("");
    setSelectedLeadId("");
    setTab("Datos");
    onBackToList?.();
  };
  const deleteClient = async () => {
    if (!selectedLead || deleting) return;
    const name = selectedLead.name || "este cliente";
    if (!window.confirm(`¿Eliminar a ${name}? Se eliminarán sus datos, su bitácora y su cotización. Esta acción no se puede deshacer.`)) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await onDeleteClient(selectedLead.id);
      goBackToList();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "No se pudo eliminar el cliente.");
    } finally {
      setDeleting(false);
    }
  };

  return <main className="crm-workspace min-h-0 flex-1 overflow-y-auto bg-[#F5F6F7] p-4 sm:p-6" aria-label="Perfil Cliente de Retail">
    <div className="mx-auto w-full max-w-[1500px] space-y-4">
      <header className="border-b border-slate-200 pb-2">
        <h1 className="text-xl font-bold tracking-tight text-[#102A46]">Perfil Cliente</h1>
      </header>

      {leads.length === 0 ? <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
        <UserRound className="mx-auto size-8 text-slate-400" />
        <h2 className="mt-3 text-base font-semibold text-slate-800">Todavía no hay clientes Retail</h2>
        <p className="mt-1 text-sm text-slate-500">Los clientes aparecerán aquí cuando se cree su estimado.</p>
      </section> : !selectedLead ? <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Lista de clientes Retail">
        <div className="flex justify-end bg-black px-4 py-3 sm:px-5">
          <label className="relative block w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por nombre, dirección o teléfono" aria-label="Buscar cliente Retail" className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition focus:border-[#8C6A22] focus:bg-white" />
          </label>
        </div>
        <div className="hidden grid-cols-[minmax(150px,1.15fr)_minmax(180px,1.7fr)_minmax(130px,1fr)_140px] gap-4 bg-slate-50 px-5 py-3 text-[10px] font-bold uppercase tracking-[.08em] text-slate-500 sm:grid">
          <span>Cliente</span><span>Dirección</span><span>Teléfono</span><span>Estado</span>
        </div>
        <div className="divide-y divide-slate-100">
          {filteredLeads.length === 0 ? <p className="px-5 py-10 text-center text-sm text-slate-500">No se encontraron clientes con esos datos.</p> : filteredLeads.map(lead => {
            const leadStatus = estimateStatusPresentation(lead.estimate?.status);
            return <button key={lead.id} type="button" onClick={() => { setSelectedLeadId(lead.id); setTab("Datos"); }} className="grid w-full grid-cols-1 gap-2 px-4 py-4 text-left transition hover:bg-[#F8FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8C6A22] sm:grid-cols-[minmax(150px,1.15fr)_minmax(180px,1.7fr)_minmax(130px,1fr)_140px] sm:items-center sm:gap-4 sm:px-5">
              <span className="min-w-0"><span className="block truncate text-sm font-semibold text-[#102A46]">{lead.name || "Cliente sin nombre"}</span><span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:hidden">Cliente</span></span>
              <span className="flex min-w-0 items-start gap-2 text-xs text-slate-600"><MapPin className="mt-0.5 size-3.5 shrink-0 text-slate-400"/><span className="break-words">{lead.address || "Dirección no registrada"}</span></span>
              <span className="flex items-center gap-2 text-xs text-slate-600"><Phone className="size-3.5 shrink-0 text-slate-400"/>{lead.phone || "No registrado"}</span>
              <span className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${leadStatus.className}`}>{leadStatus.label}</span>
            </button>;
          })}
        </div>
      </section> : <section className="claim-workspace retail-customer-workspace flex min-w-0 flex-col space-y-6 rounded-2xl border bg-white p-5 shadow-sm sm:p-6" aria-label={`Perfil de ${selectedLead.name}`}>
          <header className="claim-case-header flex flex-col gap-4 border-b border-[#E6ECF1] pb-4 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" disabled={deleting} onClick={goBackToList} className="claim-case-back mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE4EB]/50 p-2 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50" title="Volver a la lista de clientes"><ArrowLeft className="size-4"/><span>Volver</span></button>
              <span className="claim-case-icon grid size-11 shrink-0 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-[#8C6A22] to-[#664A14] text-white shadow-lg"><UserRound className="size-5"/></span>
              <div className="min-w-0"><h2 className="truncate text-lg font-bold leading-tight text-[#102A46] sm:text-xl">{selectedLead.name || "Cliente sin nombre"}</h2></div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`claim-status-badge inline-flex w-fit items-center rounded-md border px-2.5 py-1 text-xs font-bold ${status.className}`}>{status.label}</span>
              <button type="button" onClick={() => void deleteClient()} disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                <Trash2 aria-hidden="true" className="size-4" /> {deleting ? "Eliminando…" : "Eliminar cliente"}
              </button>
            </div>
          </header>
          {deleteError && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>}

          <nav className="claim-tabs retail-customer-tabs flex flex-wrap gap-1" role="tablist" aria-label="Secciones del perfil del cliente">
            {(["Datos", "Bitácora", "Finanzas"] as const).map(label => <button key={label} type="button" role="tab" aria-selected={tab === label} onClick={() => setTab(label)} className="min-h-9 px-3 text-xs font-semibold">{label}</button>)}
          </nav>

          {tab === "Datos" ? <div role="tabpanel" aria-label="Datos">
            <h3 className="text-sm font-bold text-[#102A46]">Datos del cliente</h3>
            <div className="mt-4 grid gap-8 border-t border-slate-200 pt-2 md:grid-cols-2 md:gap-10">
              <section aria-labelledby="retail-contact-title">
                <h4 id="retail-contact-title" className="py-3 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">Contacto</h4>
                <dl className="divide-y divide-slate-100">
                  <div className="grid grid-cols-[minmax(105px,0.7fr)_minmax(0,1.3fr)] items-start gap-4 py-3"><dt className="text-xs text-slate-500">Cliente</dt><dd className="break-words text-right text-sm font-semibold text-[#102A46]">{selectedLead.name || "Cliente sin nombre"}</dd></div>
                  <div className="grid grid-cols-[minmax(105px,0.7fr)_minmax(0,1.3fr)] items-start gap-4 py-3"><dt className="text-xs text-slate-500">Teléfono</dt><dd className="break-words text-right text-sm font-medium text-slate-700">{selectedLead.phone || "No registrado"}</dd></div>
                  <div className="grid grid-cols-[minmax(105px,0.7fr)_minmax(0,1.3fr)] items-start gap-4 py-3"><dt className="text-xs text-slate-500">Correo electrónico</dt><dd className="break-all text-right text-sm font-medium text-slate-700">{selectedLead.email || "No registrado"}</dd></div>
                </dl>
              </section>
              <section aria-labelledby="retail-estimate-title">
                <h4 id="retail-estimate-title" className="py-3 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">Ubicación y seguimiento</h4>
                <dl className="divide-y divide-slate-100">
                  <div className="grid grid-cols-[minmax(105px,0.7fr)_minmax(0,1.3fr)] items-start gap-4 py-3"><dt className="text-xs text-slate-500">Dirección</dt><dd className="break-words text-right text-sm font-medium text-slate-700">{selectedLead.address || "No registrada"}</dd></div>
                  <div className="grid grid-cols-[minmax(105px,0.7fr)_minmax(0,1.3fr)] items-center gap-4 py-3"><dt className="text-xs text-slate-500">Estado del estimado</dt><dd className="flex justify-end"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${status.className}`}>{status.label}</span></dd></div>
                  <div className="grid grid-cols-[minmax(105px,0.7fr)_minmax(0,1.3fr)] items-start gap-4 py-3"><dt className="text-xs text-slate-500">Cliente desde</dt><dd className="text-right text-sm font-medium tabular-nums text-slate-700">{dateLabel(selectedLead.created_at || selectedLead.createdAt)}</dd></div>
                </dl>
              </section>
            </div>
          </div> : tab === "Bitácora" ? <div className="space-y-4" role="tabpanel" aria-label="Bitácora">
            <RetailNoteForm key={selectedLead.id} leadId={selectedLead.id} onAddNote={async (id, content) => {
              await onAddNote(id, content);
              setHistoryRevision(revision => revision + 1);
            }} />
            {!selectedHistory ? <p role="status">Cargando bitácora…</p> : !selectedHistory.events ? <p role="alert">No se pudo cargar la bitácora. <button type="button" onClick={() => setHistoryRevision(revision => revision + 1)}>Reintentar</button></p> : selectedHistory.events.length ? <ol className="claim-timeline space-y-3">{selectedHistory.events.map(event => <li key={event.id} className="claim-timeline-entry flex gap-3 rounded-xl border p-4"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-slate-50 text-[#315875]"><FileText className="size-4"/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-slate-800">{event.title || event.author || "Actividad"}</h4><time className="text-xs text-slate-500">{timelineDateTimeLabel(event, selectedLead)}</time></div>{event.author && <p className="mt-1 text-xs text-slate-500">{event.author}</p>}<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{event.content}</p></div></li>)}</ol> : <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center"><CalendarDays className="mx-auto size-6 text-slate-400"/><p className="mt-3 text-sm font-semibold text-slate-700">No hay actividad registrada</p><p className="mt-1 text-xs text-slate-500">La bitácora de este cliente está vacía.</p></div>}
          </div> : <div className="space-y-4" role="tabpanel" aria-label="Finanzas">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="text-base font-bold text-[#102A46]">Finanzas del estimado</h3><p className="mt-1 text-xs text-slate-500">Valores del estimado Retail de este cliente.</p></div>
              {estimate && <button type="button" disabled={deleting} onClick={() => onEditEstimate(selectedLead.id)}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#102A46] hover:bg-slate-50">
                <Pencil aria-hidden="true" className="size-4" /> Editar
              </button>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[{ label: "Total del estimado", value: estimate?.total, icon: BadgeDollarSign }, { label: "Materiales", value: estimate?.subtotalMaterials, icon: FileText }, { label: "Mano de obra", value: estimate?.subtotalLabor, icon: UserRound }, { label: "Impuestos", value: estimate?.taxAmount, icon: BadgeDollarSign }].map(({ label, value, icon: Icon }) => <article key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-slate-500">{label}</p><Icon className="size-4 text-[#61778d]"/></div><p className="mt-2 text-xl font-bold tabular-nums text-[#102A46]">{currency(value)}</p></article>)}
            </div>
            {estimate && <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
              <div className="flex gap-2"><dt>Permisos</dt><dd className="font-semibold">{currency(estimate.subtotalFees)}</dd></div>
              {!!estimate.projectCharges && <div className="flex gap-2"><dt>Recargos</dt><dd className="font-semibold">{currency(estimate.projectCharges)}</dd></div>}
            </dl>}
            {estimate?.items?.length ? <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3 font-semibold">Concepto</th><th className="px-4 py-3 font-semibold">Cantidad</th><th className="px-4 py-3 text-right font-semibold">Importe</th></tr></thead><tbody className="divide-y divide-slate-100">{estimate.items.map(item => <tr key={item.id}><td className="px-4 py-3 font-medium text-slate-700">{item.description}</td><td className="px-4 py-3 text-slate-600">{item.qty} {item.unit}</td><td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">{currency(item.total)}</td></tr>)}<tr className="bg-slate-50"><td colSpan={2} className="px-4 py-3 font-bold text-slate-800">Total estimado</td><td className="px-4 py-3 text-right font-bold tabular-nums text-[#102A46]">{currency(estimate.total)}</td></tr></tbody></table></div> : <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center"><BadgeDollarSign className="mx-auto size-6 text-slate-400"/><p className="mt-3 text-sm font-semibold text-slate-700">Aún no hay partidas en el estimado</p><p className="mt-1 text-xs text-slate-500">Los valores se mostrarán aquí cuando se registren partidas para este cliente.</p></div>}
          </div>}
        </section>
      }
    </div>
  </main>;
}
