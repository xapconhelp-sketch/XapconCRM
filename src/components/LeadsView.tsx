import CasePhoto from "./CasePhoto";
import { caseFileService } from "../services/caseFileService";
import { HomeownerProfile, InsuranceProfile } from "./contractor/CaseProfiles";
import { RoleIconTile, RoleSectionIcon, RoleCloseIcon, RoleTabIcon } from "./contractor/DesignSystem";
import { RoleModal } from "./contractor/DesignSystem";
import { RoleInput, RoleSelect, RoleTextarea } from "./contractor/DesignSystem";
import React, { useState, useEffect, useRef } from "react";
import { eligibleCaseMembers } from "../lib/teamAccess.js";
import { formatTimelineDate, getDaysSinceLastUpdate } from "../lib/caseActivity";
import { AdminClaimRecord, AdminHomeownerContact, Lead, TimelineEvent, DocumentItem, TeamMember } from "../types";
import {
  Users,
  MapPin,
  Building,
  FileCheck2,
  CalendarDays,
  Plus,
  CheckCircle2,
  Home,
  FileText,
  Upload,
  Send,
  Trash2,
  X,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  BookOpen,
  ShieldCheck,
} from "lucide-react";
import ClaimFinancialModule from "./ClaimFinancialModule";
import AdminCaseFinanceValues from "./AdminCaseFinanceValues";
import { getKnownContactsForInsurance, getAllInsuranceCompanyNames } from "../data/insuranceDirectoryData";

const CLOSED_CLAIM_STATUS: Partial<Record<Lead["status"], { label: string; initial: string; color: string }>> = {
  Finalizado: { label: "Finalizado", initial: "F", color: "text-emerald-700" },
  Cancelado: { label: "Cancelado", initial: "C", color: "text-red-700" },
  Negados: { label: "Negado", initial: "N", color: "text-red-700" },
};

const DAMAGE_TYPES = [
  "Hail Damage",
  "Wind Damage",
  "Impact damage",
  "Creasing (stress fractures)",
  "Material fatigue",
  "Mechanical damage (human error)",
  "Installation defect",
  "Leakage from penetrations",
  "Wear and Tear",
  "Manufacturing defect",
  "Cosmetic damage",
  "Water Damage",
  "Windstorm and Hail",
  "Fire Damage",
  "Hurricane Damage"
];

const SENT_DOCUMENT_OPTIONS = [
  "Suplemento",
  "Estimado",
  "LOR",
  "Cont. Paneles",
  "Foto Reporte",
  "Inv. Final",
  "COC",
  "W9",
  "Carta",
  "ITEL",
  "Fabricante",
];
const HOMEOWNER_CONTACT_CHANNELS: { value: AdminHomeownerContact["channels"][number]; label: string }[] = [
  { value: "call", label: "Llamada" },
  { value: "email", label: "Correo electrónico" },
  { value: "sms", label: "Mensaje de texto (SMS)" },
];

function localDateInputValue() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatAdminDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
}

function HomeownerServicePanel({
  lead,
  onAddContact,
  onDeleteContact,
}: {
  lead: Lead;
  onAddContact: (leadId: string, contact: Omit<AdminHomeownerContact, "id" | "createdAt">) => Promise<boolean>;
  onDeleteContact: (leadId: string, contactId: string) => Promise<boolean>;
}) {
  const [contactedAt, setContactedAt] = useState(localDateInputValue);
  const [channels, setChannels] = useState<AdminHomeownerContact["channels"]>([]);
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [deletingContactId, setDeletingContactId] = useState("");
  const contacts = lead.adminHomeownerContacts || [];

  useEffect(() => {
    setContactedAt(localDateInputValue());
    setChannels([]);
    setNote("");
    setMessage("");
  }, [lead.id]);

  const toggleChannel = (channel: AdminHomeownerContact["channels"][number]) => {
    setChannels(current => current.includes(channel)
      ? current.filter(item => item !== channel)
      : [...current, channel]);
    setMessage("");
  };

  const saveContact = async () => {
    if (!contactedAt || channels.length === 0) {
      setMessage("Indica la fecha y al menos un canal de contacto.");
      return;
    }
    setIsSaving(true);
    setMessage("");
    try {
      const saved = await onAddContact(lead.id, { contactedAt, channels, note: note.trim() });
      setMessage(saved ? "Contacto registrado" : "No se pudo guardar el contacto");
      if (saved) {
        setContactedAt(localDateInputValue());
        setChannels([]);
        setNote("");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#DCE4EB] bg-white p-3.5 sm:p-4" aria-label="Contacto HO">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="claim-record-heading text-sm font-bold text-[#102A46]">Contacto HO</h3>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(150px,0.7fr)_minmax(220px,1.3fr)]">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Fecha del contacto</span>
          <RoleInput
            type="date"
            value={contactedAt}
            max={localDateInputValue()}
            onChange={event => { setContactedAt(event.target.value); setMessage(""); }}
            className="w-full rounded-lg border border-[#DCE4EB] bg-white px-3 py-2 text-xs text-[#102A46] outline-none focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Canal utilizado</span>
          <div className="flex flex-wrap gap-2">
            {HOMEOWNER_CONTACT_CHANNELS.map(channel => (
              <label key={channel.value} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${channels.includes(channel.value) ? "border-[#B9A16B] bg-[#F8F3E7] text-[#664A14]" : "border-[#DCE4EB] bg-white text-[#465D70] hover:bg-[#F4F6F8]"}`}>
                <RoleInput
                  type="checkbox"
                  checked={channels.includes(channel.value)}
                  onChange={() => toggleChannel(channel.value)}
                  className="h-3.5 w-3.5 accent-[#8C6A22]"
                />
                {channel.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      <label className="mt-3 block">
        <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Nota del contacto <span className="font-normal text-slate-400">(opcional)</span></span>
        <RoleTextarea
          value={note}
          onChange={event => { setNote(event.target.value); setMessage(""); }}
          rows={2}
          maxLength={2000}
          placeholder="Resumen de la llamada, correo o mensaje…"
          className="w-full resize-y rounded-lg border border-[#DCE4EB] px-3 py-2 text-xs text-[#102A46] outline-none placeholder:text-slate-400 focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15"
        />
      </label>

      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        {message && <span role="status" className={`text-[11px] ${message === "Contacto registrado" ? "text-emerald-700" : "text-amber-700"}`}>{message}</span>}
        <button type="button" onClick={saveContact} disabled={isSaving} className="rounded-lg bg-[#102A46] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#183B60] disabled:cursor-wait disabled:opacity-60">
          {isSaving ? "Guardando…" : "Guardar Registro"}
        </button>
      </div>

      {contacts.length > 0 && (
        <div className="mt-3 border-t border-[#E6ECF1] pt-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#566A7E]">Registros guardados</p>
          <ul className="claim-record-grid">
            {contacts.map(contact => (
              <li key={contact.id} className="rounded-lg border border-[#E1E8EF] bg-white px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[11px] font-bold text-[#102A46]">{formatAdminDate(contact.contactedAt)}</span>
                    <span className="text-[10px] font-medium text-[#8C6A22]">
                      {HOMEOWNER_CONTACT_CHANNELS.filter(channel => contact.channels.includes(channel.value)).map(channel => channel.label.replace("Mensaje de texto (SMS)", "SMS")).join(" · ")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`¿Eliminar el contacto con Homeowner del ${formatAdminDate(contact.contactedAt)}?`)) return;
                      setDeletingContactId(contact.id);
                      try {
                        const deleted = await onDeleteContact(lead.id, contact.id);
                        setMessage(deleted ? "Contacto eliminado" : "No se pudo eliminar el contacto");
                      } catch (error) {
                        console.error("Error al eliminar el contacto con Homeowner:", error);
                        setMessage("No se pudo eliminar el contacto");
                      } finally {
                        setDeletingContactId("");
                      }
                    }}
                    disabled={Boolean(deletingContactId)}
                    aria-label={`Eliminar contacto con Homeowner del ${formatAdminDate(contact.contactedAt)}`}
                    title="Eliminar registro"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#718096] transition hover:bg-[#FCEDEA] hover:text-[#B5493B] disabled:cursor-wait disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {contact.note && <p className="admin-claim-record-note mt-1">{contact.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function AdminDocumentsSentPanel({
  lead,
  records,
  onSave,
  onDelete,
}: {
  lead: Lead;
  records: AdminClaimRecord[];
  onSave: (leadId: string, record: Omit<AdminClaimRecord, "id" | "createdAt">) => Promise<boolean>;
  onDelete: (leadId: string, recordId: string) => Promise<boolean>;
}) {
  const [lastDocumentsSentAt, setLastDocumentsSentAt] = useState(lead.adminActivity?.lastDocumentsSentAt || "");
  const [sentDocumentTypes, setSentDocumentTypes] = useState<string[]>(lead.adminActivity?.sentDocumentTypes || []);
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    setLastDocumentsSentAt(lead.adminActivity?.lastDocumentsSentAt || "");
    setSentDocumentTypes(lead.adminActivity?.sentDocumentTypes || []);
    setNote("");
    setSaveMessage("");
  }, [lead.id]);

  const toggleDocumentType = (value: string) => {
    setSentDocumentTypes(current => current.includes(value)
      ? current.filter(item => item !== value)
      : [...current, value]);
    setSaveMessage("");
  };

  const saveActivity = async () => {
    setIsSaving(true);
    setSaveMessage("");
    try {
      if (!lastDocumentsSentAt || sentDocumentTypes.length === 0) {
        setSaveMessage("Indica la fecha y al menos un tipo de documento.");
        return;
      }
      const saved = await onSave(lead.id, {
        type: "documents_sent",
        date: lastDocumentsSentAt,
        note: note.trim(),
        documentTypes: sentDocumentTypes,
      });
      setSaveMessage(saved ? "Registro guardado" : "No se pudo guardar el registro");
      if (saved) setNote("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#DCE4EB] bg-[#FBFCFD] p-3.5 sm:p-4" aria-label="Registro de documentos enviados">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <h3 className="claim-record-heading text-sm font-bold text-[#102A46]">Documentos Enviados</h3>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Fecha del envío</span>
          <RoleInput
            type="date"
            value={lastDocumentsSentAt}
            max={localDateInputValue()}
            onChange={event => { setLastDocumentsSentAt(event.target.value); setSaveMessage(""); }}
            className="w-full rounded-lg border border-[#DCE4EB] bg-white px-3 py-2 text-xs text-[#102A46] outline-none focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15"
          />
        </label>
      </div>

      <details className="group relative mt-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg border border-[#DCE4EB] bg-white px-3 py-2.5 text-xs text-[#102A46] hover:border-[#B9A16B] [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 truncate">
            <span className="font-semibold">Tipos incluidos en el último envío</span>
            <span className="ml-2 text-[#718096]">{sentDocumentTypes.length ? `${sentDocumentTypes.length} seleccionados` : "Seleccionar uno o varios"}</span>
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#664A14] transition-transform group-open:rotate-180" />
        </summary>
        <div className="absolute left-0 right-0 z-20 mt-1 grid grid-cols-2 gap-1 rounded-lg border border-[#DCE4EB] bg-white p-2 shadow-lg sm:grid-cols-4">
          {SENT_DOCUMENT_OPTIONS.map(option => (
            <label key={option} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs text-[#33485B] hover:bg-[#F4F6F8]">
              <RoleInput
                type="checkbox"
                checked={sentDocumentTypes.includes(option)}
                onChange={() => toggleDocumentType(option)}
                className="h-3.5 w-3.5 accent-[#8C6A22]"
              />
              {option}
            </label>
          ))}
        </div>
      </details>

      {sentDocumentTypes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Tipos seleccionados">
          {sentDocumentTypes.map(type => <span key={type} className="rounded-full border border-[#E6D8B3] bg-[#F8F3E7] px-2 py-0.5 text-[10px] font-medium text-[#664A14]">{type}</span>)}
        </div>
      )}

      <label className="mt-3 block">
        <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Nota del envío <span className="font-normal text-slate-400">(opcional)</span></span>
        <RoleTextarea value={note} onChange={event => { setNote(event.target.value); setSaveMessage(""); }} rows={2} maxLength={2000} placeholder="Destinatario, confirmación de envío u otros detalles…" className="w-full resize-y rounded-lg border border-[#DCE4EB] px-3 py-2 text-xs text-[#102A46] outline-none placeholder:text-slate-400 focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15" />
      </label>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {saveMessage && <span role="status" className={`text-[11px] ${saveMessage === "Registro guardado" ? "text-emerald-700" : "text-amber-700"}`}>{saveMessage}</span>}
        <button type="button" onClick={saveActivity} disabled={isSaving} className="rounded-lg bg-[#102A46] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#183B60] disabled:cursor-wait disabled:opacity-60">
          {isSaving ? "Guardando…" : "Guardar registro"}
        </button>
      </div>

      <AdminClaimRecordsList leadId={lead.id} records={records} type="documents_sent" onDelete={onDelete} />
    </section>
  );
}

function InsuranceResponsePanel({
  lead,
  records,
  onSave,
  onDelete,
}: {
  lead: Lead;
  records: AdminClaimRecord[];
  onSave: (leadId: string, record: Omit<AdminClaimRecord, "id" | "createdAt">) => Promise<boolean>;
  onDelete: (leadId: string, recordId: string) => Promise<boolean>;
}) {
  const [respondedAt, setRespondedAt] = useState(lead.adminActivity?.lastInsuranceResponseAt || "");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setRespondedAt(lead.adminActivity?.lastInsuranceResponseAt || "");
    setNote("");
    setMessage("");
  }, [lead.id]);

  const saveResponse = async () => {
    if (!respondedAt) {
      setMessage("Indica la fecha de respuesta.");
      return;
    }
    setIsSaving(true);
    setMessage("");
    try {
      const saved = await onSave(lead.id, {
        type: "insurance_response",
        date: respondedAt,
        note: note.trim(),
        documentTypes: [],
      });
      setMessage(saved ? "Registro guardado" : "No se pudo guardar el registro");
      if (saved) setNote("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#DCE4EB] bg-[#FBFCFD] p-3.5 sm:p-4" aria-label="Última Respuesta Aseguranza o Ajustador">
      <h3 className="claim-record-heading mb-3 text-sm font-bold text-[#102A46]">Última Respuesta Aseguranza o Ajustador</h3>
      <label className="block">
        <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Fecha de la respuesta</span>
        <RoleInput type="date" value={respondedAt} max={localDateInputValue()} onChange={event => { setRespondedAt(event.target.value); setMessage(""); }} className="w-full rounded-lg border border-[#DCE4EB] bg-white px-3 py-2 text-xs text-[#102A46] outline-none focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15 sm:max-w-sm" />
      </label>
      <label className="mt-3 block">
        <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Detalle de la respuesta <span className="font-normal text-slate-400">(opcional)</span></span>
        <RoleTextarea value={note} onChange={event => { setNote(event.target.value); setMessage(""); }} rows={3} maxLength={2000} placeholder="Resumen de la respuesta del seguro o ajustador…" className="w-full resize-y rounded-lg border border-[#DCE4EB] px-3 py-2 text-xs text-[#102A46] outline-none placeholder:text-slate-400 focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15" />
      </label>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {message && <span role="status" className={`text-[11px] ${message === "Registro guardado" ? "text-emerald-700" : "text-amber-700"}`}>{message}</span>}
        <button type="button" onClick={saveResponse} disabled={isSaving} className="rounded-lg bg-[#102A46] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#183B60] disabled:cursor-wait disabled:opacity-60">{isSaving ? "Guardando…" : "Guardar registro"}</button>
      </div>
      <AdminClaimRecordsList leadId={lead.id} records={records} type="insurance_response" onDelete={onDelete} />
    </section>
  );
}

function AdminClaimRecordsList({ leadId, records, type, onDelete }: {
  leadId: string;
  records: AdminClaimRecord[];
  type: AdminClaimRecord["type"];
  onDelete: (leadId: string, recordId: string) => Promise<boolean>;
}) {
  const [deletingRecordId, setDeletingRecordId] = useState("");
  const filteredRecords = records.filter(record => record.type === type);
  if (filteredRecords.length === 0) return null;
  return (
    <div className="admin-claim-records-list mt-5 border-t border-[#E6ECF1] pt-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div><h4 className="text-[11px] font-bold tracking-[.02em] text-[#183249]">Registros guardados</h4><p className="mt-0.5 text-[9px] text-[#7A8998]">Historial de actividad del caso</p></div>
        <span className="rounded-full border border-[#DCE4EB] bg-white px-2.5 py-1 text-[9px] font-semibold tabular-nums text-[#536879]">{filteredRecords.length} {filteredRecords.length === 1 ? "registro" : "registros"}</span>
      </div>
      <ul className="admin-claim-record-list claim-record-grid">
        {filteredRecords.map(record => (
          <li key={record.id} className="admin-claim-record-card">
            <div className="admin-claim-record-card-header">
              <div className="admin-claim-record-identity">
                <span className="admin-claim-record-icon">
                  {type === "documents_sent" ? <FileCheck2 aria-hidden="true" className="h-4 w-4" /> : <CalendarDays aria-hidden="true" className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="admin-claim-record-type">{type === "documents_sent" ? "Documentos enviados" : type === "insurance_response" ? "Respuesta del seguro" : "Llamada al seguro"}</p>
                  <time className="admin-claim-record-date" dateTime={record.date}>{formatAdminDate(record.date)}</time>
                </div>
              </div>
              <div className="admin-claim-record-actions">
                <span className="admin-claim-record-saved"><span>Guardado</span><time dateTime={record.createdAt}>{formatAdminDate(record.createdAt.slice(0, 10))}</time></span>
                <button
                  type="button"
                  onClick={async () => {
                    const label = type === "documents_sent" ? "el envío de documentos" : type === "insurance_response" ? "la respuesta del seguro" : "la llamada al seguro";
                    if (!window.confirm(`¿Eliminar ${label} del ${formatAdminDate(record.date)}?`)) return;
                    setDeletingRecordId(record.id);
                    try {
                      await onDelete(leadId, record.id);
                    } catch (error) {
                      console.error("Error al eliminar el registro del caso:", error);
                      alert("No se pudo eliminar el registro. Intenta de nuevo.");
                    } finally {
                      setDeletingRecordId("");
                    }
                  }}
                  disabled={Boolean(deletingRecordId)}
                  aria-label={`Eliminar registro del ${formatAdminDate(record.date)}`}
                  title="Eliminar registro"
                  className="admin-claim-record-delete"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="admin-claim-record-body">
              {record.documentTypes.length > 0 && <div className="admin-claim-record-document-types" aria-label="Tipos de documentos enviados">{record.documentTypes.map(documentType => <span key={documentType}>{documentType}</span>)}</div>}
              {record.note && <p className="admin-claim-record-note">{record.note}</p>}
              {!record.note && record.documentTypes.length === 0 && <p className="admin-claim-record-empty">Sin detalle adicional.</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function InsuranceCallsPanel({
  lead,
  records,
  onSave,
  onDelete,
}: {
  lead: Lead;
  records: AdminClaimRecord[];
  onSave: (leadId: string, record: Omit<AdminClaimRecord, "id" | "createdAt">) => Promise<boolean>;
  onDelete: (leadId: string, recordId: string) => Promise<boolean>;
}) {
  const [calledAt, setCalledAt] = useState(localDateInputValue);
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setCalledAt(localDateInputValue());
    setNote("");
    setMessage("");
  }, [lead.id]);

  const saveCall = async () => {
    if (!calledAt) {
      setMessage("Indica la fecha de la llamada.");
      return;
    }
    setIsSaving(true);
    setMessage("");
    try {
      const saved = await onSave(lead.id, {
        type: "insurance_call",
        date: calledAt,
        note: note.trim(),
        documentTypes: [],
      });
      setMessage(saved ? "Llamada guardada" : "No se pudo guardar la llamada");
      if (saved) setNote("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-[#DCE4EB] bg-[#FBFCFD] p-3.5 sm:p-4" aria-label="Registro de llamadas a la aseguradora">
      <h3 className="claim-record-heading mb-3 text-sm font-bold text-[#102A46]">Llamadas a aseguradoras o ajustadores</h3>
      <label className="block">
        <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Fecha de la llamada</span>
        <RoleInput type="date" value={calledAt} max={localDateInputValue()} onChange={event => { setCalledAt(event.target.value); setMessage(""); }} className="w-full rounded-lg border border-[#DCE4EB] bg-white px-3 py-2 text-xs text-[#102A46] outline-none focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15 sm:max-w-sm" />
      </label>
      <label className="mt-3 block">
        <span className="mb-1.5 block text-[11px] font-semibold text-[#465D70]">Nota de la llamada</span>
        <RoleTextarea value={note} onChange={event => { setNote(event.target.value); setMessage(""); }} rows={3} maxLength={2000} placeholder="Con quién hablaste y qué se conversó…" className="w-full resize-y rounded-lg border border-[#DCE4EB] px-3 py-2 text-xs text-[#102A46] outline-none placeholder:text-slate-400 focus:border-[#8C6A22] focus:ring-2 focus:ring-[#8C6A22]/15" />
      </label>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {message && <span role="status" className={`text-[11px] ${message === "Llamada guardada" ? "text-emerald-700" : "text-amber-700"}`}>{message}</span>}
        <button type="button" onClick={saveCall} disabled={isSaving} className="rounded-lg bg-[#102A46] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#183B60] disabled:cursor-wait disabled:opacity-60">{isSaving ? "Guardando…" : "Guardar llamada"}</button>
      </div>
      <AdminClaimRecordsList leadId={lead.id} records={records} type="insurance_call" onDelete={onDelete} />
    </section>
  );
}

interface LeadsViewProps {
  leads: Lead[];
  caseNotes?: Pick<Lead, "notes" | "insuranceNotes" | "timeline"> | null;
  documentsLoading?: boolean;
  documentsError?: string;
  selectedLeadId: string;
  onSelectLead: (leadId: string) => void;
  onAddTimelineEvent: (leadId: string, event: Omit<TimelineEvent, "id" | "timestamp">) => Promise<void> | void;
  onAddLead: (lead: Omit<Lead, "id" | "timeline" | "documents" | "tasks" | "createdAt">) => void | boolean | Promise<void | boolean>;
  onUploadDocuments?: (leadId: string, files: File[], category?: string) => Promise<boolean>;
  onDeleteDocument?: (leadId: string, docId: string, filePath?: string) => Promise<boolean>;
  onUploadImageForTimeline?: (file: File, claimId: string) => Promise<string | null>;
  onDeleteTimelineEvent?: (leadId: string, eventId: string) => Promise<void> | void;
  viewTitle?: string;
  viewSubtitle?: string;
  addButtonLabel?: string;
  formTitle?: string;
  formSubmitLabel?: string;
  isInsuranceView?: boolean;
  organizations?: { id: string; name: string }[];
  userRole?: "admin" | "contractor";
  teamMembers?: TeamMember[];
  searchTerm?: string;
  onUpdateLead?: (leadId: string, updatedFields: Partial<Lead>) => Promise<void> | void;
  onSaveAdminClaimRecord?: (leadId: string, record: Omit<AdminClaimRecord, "id" | "createdAt">) => Promise<boolean>;
  onDeleteAdminClaimRecord?: (leadId: string, recordId: string) => Promise<boolean>;
  onAddAdminHomeownerContact?: (leadId: string, contact: Omit<AdminHomeownerContact, "id" | "createdAt">) => Promise<boolean>;
  onDeleteAdminHomeownerContact?: (leadId: string, contactId: string) => Promise<boolean>;
  activeOrganizationId?: string;
  openCreateFormOnEnter?: boolean;
  onCreateFormOpened?: () => void;
  onMoveProject: (projectId: string, direction: "next" | "prev") => void;
  insuranceCompanies?: string[];
}

export default function LeadsView({
  leads,
  selectedLeadId,
  caseNotes,
  documentsLoading = false,
  documentsError = "",
  onSelectLead,
  onAddTimelineEvent,
  onAddLead,
  onUploadDocuments,
  onDeleteDocument,
  onUploadImageForTimeline,
  onDeleteTimelineEvent,
  viewTitle,
  viewSubtitle,
  addButtonLabel,
  formTitle,
  formSubmitLabel,
  isInsuranceView,
  organizations = [],
  userRole = "admin",
  teamMembers = [],
  searchTerm = "",
  onUpdateLead,
  onSaveAdminClaimRecord,
  onDeleteAdminClaimRecord,
  onAddAdminHomeownerContact,
  onDeleteAdminHomeownerContact,
  activeOrganizationId,
  openCreateFormOnEnter = false,
  onCreateFormOpened,
  onMoveProject,
  insuranceCompanies
}: LeadsViewProps) {
  const isAdminInsuranceView = userRole === "admin" && Boolean(isInsuranceView);
  const useContractorProfileStyle = userRole === "contractor" || isAdminInsuranceView;
  const dynamicInsuranceCompanies = React.useMemo(() => {
    if (insuranceCompanies && insuranceCompanies.length > 0) {
      return insuranceCompanies;
    }
    return getAllInsuranceCompanyNames(leads);
  }, [insuranceCompanies, leads]);

  const [activeTab, setActiveTab] = useState<"timeline" | "documents" | "finances" | "records">("timeline");
  const [activeRecordTab, setActiveRecordTab] = useState<"nosotros" | "homeowner" | "aseguranza">("nosotros");

  useEffect(() => {
    if (userRole === "admin" && !isAdminInsuranceView && activeTab === "finances") setActiveTab("timeline");
  }, [activeTab, userRole, isAdminInsuranceView]);
  const [newNote, setNewNote] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState(activeOrganizationId || "");
  const lastActiveOrganizationId = useRef(activeOrganizationId || "");

  useEffect(() => {
    const activeOrganizationChanged = activeOrganizationId !== lastActiveOrganizationId.current;
    lastActiveOrganizationId.current = activeOrganizationId || "";
    if (userRole === "admin" && activeOrganizationId && activeOrganizationChanged) {
      setSelectedOrgId(activeOrganizationId);
      return;
    }
    if (organizations.length > 0 && !selectedOrgId) setSelectedOrgId(activeOrganizationId || organizations[0].id);
  }, [activeOrganizationId, organizations, selectedOrgId, userRole]);
  const [isAddingLead, setIsAddingLead] = useState(false);
  const [isCreatingLead, setIsCreatingLead] = useState(false);
  const [createLeadError, setCreateLeadError] = useState("");

  useEffect(() => {
    if (!openCreateFormOnEnter) return;
    setIsAddingLead(true);
    onCreateFormOpened?.();
  }, [openCreateFormOnEnter, onCreateFormOpened]);

  // New Lead Form State
  const [leadName, setLeadName] = useState("");
  const [leadAddress, setLeadAddress] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadSqft, setLeadSqft] = useState(2000);
  const [leadInsurance, setLeadInsurance] = useState("State Farm");
  const [leadAssignedRep, setLeadAssignedRep] = useState("");

  // Extra fields for Insurance View
  const [insurancePolicy, setInsurancePolicy] = useState("");
  const [insuranceDamage, setInsuranceDamage] = useState("Hail Damage");
  const [insuranceLossDate, setInsuranceLossDate] = useState("");
  const [insPhone1, setInsPhone1] = useState("");
  const [insEmail1, setInsEmail1] = useState("");

  // In-place editing state
  const [isEditingLead, setIsEditingLead] = useState(false);
  const [editInsuranceProvider, setEditInsuranceProvider] = useState("");
  const [editClaimNumber, setEditClaimNumber] = useState("");
  const [editPolicyNumber, setEditPolicyNumber] = useState("");
  const [editDamageType, setEditDamageType] = useState("");
  const [editLossDate, setEditLossDate] = useState("");
  const [editAdjusterName, setEditAdjusterName] = useState("");
  const [editInsurancePhone1, setEditInsurancePhone1] = useState("");
  const [editInsurancePhone2, setEditInsurancePhone2] = useState("");
  const [editAssignedRep, setEditAssignedRep] = useState("");
  const [editOrgId, setEditOrgId] = useState("");
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editPhone2, setEditPhone2] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editEmail2, setEditEmail2] = useState("");
  const [editPropertyType, setEditPropertyType] = useState("Residential - Single Family");
  const [editSqft, setEditSqft] = useState("");
  const [editInsuranceEmail1, setEditInsuranceEmail1] = useState("");
  const [editInsuranceEmail2, setEditInsuranceEmail2] = useState("");
  const [editInsuranceNotes, setEditInsuranceNotes] = useState("");
  const [showExpressDirectoryModal, setShowExpressDirectoryModal] = useState<string | null>(null);

  // Smart Known Contacts for New Claim
  const newClaimKnownContacts = React.useMemo(() => {
    return getKnownContactsForInsurance(leadInsurance, leads);
  }, [leadInsurance, leads, insuranceCompanies]);

  const handleAutofillNewClaim = () => {
    if (newClaimKnownContacts.phones[0] && !insPhone1) setInsPhone1(newClaimKnownContacts.phones[0]);
    if (newClaimKnownContacts.emails[0] && !insEmail1) setInsEmail1(newClaimKnownContacts.emails[0]);
  };

  // Smart Known Contacts for Edit Claim
  const editKnownContacts = React.useMemo(() => {
    return getKnownContactsForInsurance(editInsuranceProvider, leads);
  }, [editInsuranceProvider, leads, insuranceCompanies]);

  const handleAutofillEditClaim = () => {
    if (editKnownContacts.phones[0] && !editInsurancePhone1) setEditInsurancePhone1(editKnownContacts.phones[0]);
    if (editKnownContacts.phones[1] && !editInsurancePhone2) setEditInsurancePhone2(editKnownContacts.phones[1]);
    if (editKnownContacts.emails[0] && !editInsuranceEmail1) setEditInsuranceEmail1(editKnownContacts.emails[0]);
    if (editKnownContacts.emails[1] && !editInsuranceEmail2) setEditInsuranceEmail2(editKnownContacts.emails[1]);
  };

  const handleStartEdit = () => {
    if (!selectedLead || caseNotes === null) return;
    setEditInsuranceProvider(selectedLead.insuranceProvider || "");
    setEditClaimNumber(selectedLead.claimNumber || "");
    setEditPolicyNumber(selectedLead.policyNumber || "");
    setEditDamageType(selectedLead.damageType || "");
    setEditLossDate(selectedLead.lossDate || "");
    setEditAdjusterName(selectedLead.adjusterName || "");
    setEditInsurancePhone1(selectedLead.insurancePhone1 || "");
    setEditInsurancePhone2(selectedLead.insurancePhone2 || "");
    setEditAssignedRep(selectedLead.assignedRep || "");
    setEditOrgId(selectedLead.organizationId || "");
    setEditName(selectedLead.name || "");
    setEditAddress(selectedLead.address || "");
    setEditPhone(selectedLead.phone || "");
    setEditPhone2(selectedLead.phone2 || "");
    setEditEmail(selectedLead.email || "");
    setEditEmail2(selectedLead.email2 || "");
    setEditPropertyType(selectedLead.propertyType || "Residential - Single Family");
    setEditSqft(selectedLead.sqft ? selectedLead.sqft.toString() : "");
    setEditInsuranceEmail1(selectedLead.insuranceEmail1 || "");
    setEditInsuranceEmail2(selectedLead.insuranceEmail2 || "");
    setEditInsuranceNotes(selectedLead.insuranceNotes || "");
    setIsEditingLead(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedLead || !onUpdateLead) return;

    await onUpdateLead(selectedLead.id, {
      name: editName,
      address: editAddress,
      phone: editPhone,
      phone2: editPhone2,
      email: editEmail,
      email2: editEmail2,
      propertyType: editPropertyType,
      sqft: editSqft ? parseInt(editSqft) : 2000,
      insuranceEmail1: editInsuranceEmail1,
      insuranceEmail2: editInsuranceEmail2,
      insuranceNotes: editInsuranceNotes,
      insuranceProvider: editInsuranceProvider,
      claimNumber: editClaimNumber,
      policyNumber: editPolicyNumber,
      damageType: editDamageType,
      lossDate: editLossDate,
      adjusterName: editAdjusterName,
      insurancePhone1: editInsurancePhone1,
      insurancePhone2: editInsurancePhone2,
      assignedRep: editAssignedRep,
      organizationId: editOrgId || undefined
    });

    setIsEditingLead(false);
  };
  const [insuranceClaimNumber, setInsuranceClaimNumber] = useState("");
  const [leadAdjusterName, setLeadAdjusterName] = useState("");
  const [homeownerNotes, setHomeownerNotes] = useState("");
  const [insuranceNotes, setInsuranceNotes] = useState("");

  const selectedSummary = selectedLeadId ? leads.find(lead => lead.id === selectedLeadId) : undefined;
  const selectedLead = selectedSummary && caseNotes ? { ...selectedSummary, ...caseNotes } : selectedSummary;

  // Filter allowed team members for assignments and mentions
  const allowedTeamMembers = eligibleCaseMembers(teamMembers, selectedLead?.organizationId || activeOrganizationId);

  // Sync cash inputs text values from lead's database object
  useEffect(() => {
    setIsEditingLead(false);
    if (selectedLead) {
      setEditInsuranceProvider(selectedLead.insuranceProvider || "");
      setEditClaimNumber(selectedLead.claimNumber || "");
      setEditPolicyNumber(selectedLead.policyNumber || "");
      setEditDamageType(selectedLead.damageType || "");
      setEditLossDate(selectedLead.lossDate || "");
      setEditAdjusterName(selectedLead.adjusterName || "");
      setEditInsurancePhone1(selectedLead.insurancePhone1 || "");
      setEditInsurancePhone2(selectedLead.insurancePhone2 || "");
      setEditAssignedRep(selectedLead.assignedRep || "");
      setEditOrgId(selectedLead.organizationId || "");
      setEditName(selectedLead.name || "");
      setEditAddress(selectedLead.address || "");
      setEditPhone(selectedLead.phone || "");
      setEditPhone2(selectedLead.phone2 || "");
      setEditEmail(selectedLead.email || "");
      setEditEmail2(selectedLead.email2 || "");
      setEditPropertyType(selectedLead.propertyType || "Residential - Single Family");
      setEditSqft(selectedLead.sqft ? selectedLead.sqft.toString() : "");
      setEditInsuranceEmail1(selectedLead.insuranceEmail1 || "");
      setEditInsuranceEmail2(selectedLead.insuranceEmail2 || "");
    }

    setActiveTab("timeline");
  }, [selectedLead?.id]);

  const filteredLeadsForSearch = leads.filter(lead => {
    const term = (searchTerm || "").trim().toLowerCase();
    if (!term) return true;
    return (
      (lead.name && lead.name.toLowerCase().includes(term)) ||
      (lead.claimNumber && lead.claimNumber.toLowerCase().includes(term)) ||
      (lead.address && lead.address.toLowerCase().includes(term)) ||
      (lead.phone && lead.phone.toLowerCase().includes(term)) ||
      (lead.policyNumber && lead.policyNumber.toLowerCase().includes(term)) ||
      (lead.adjusterName && lead.adjusterName.toLowerCase().includes(term)) ||
      (lead.assignedRep && lead.assignedRep.toLowerCase().includes(term))
    );
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pastedImages, setPastedImages] = useState<File[]>([]);
  const [isUploadingNote, setIsUploadingNote] = useState(false);

  // Mentions state
  const [cursorPosition, setCursorPosition] = useState(0);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState("");
  const [noteError, setNoteError] = useState('');
  const [mentionedMembers, setMentionedMembers] = useState<TeamMember[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    if (!onUploadDocuments || !selectedLead) return;

    setIsUploading(true);
    try {
      const filesArray = Array.from(e.target.files) as File[];
      await onUploadDocuments(selectedLead.id, filesArray, "Reporte");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleOpenFile = async (doc: DocumentItem) => {
    const preview = window.open("about:blank", "_blank");
    if (preview) preview.opener = null;
    try {
      const url = await caseFileService.url(doc);
      if (preview) preview.location.href = url;
      else window.location.href = url;
    } catch (error) {
      preview?.close();
      alert(error instanceof Error ? error.message : "No se pudo abrir el documento.");
    }
  };

  const handleDownloadFile = async (e: React.MouseEvent, doc: DocumentItem) => {
    e.stopPropagation();
    try {
      const blob = await caseFileService.download(doc);
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = doc.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error("Error downloading file:", err);
      alert(err instanceof Error ? err.message : "No se pudo descargar el archivo.");
    }
  };

  if (!selectedLead && !isAddingLead) {
    if (leads.length === 0) {
      return (
        <div className="h-[calc(100vh-8rem)] flex items-center justify-center p-6 lg:p-8 overflow-y-auto">
          <div className={`flex flex-col items-center justify-center rounded-3xl border p-12 text-center max-w-md shadow-sm ${isInsuranceView ? "bg-white border-[#DCE4EB]" : "bg-slate-800/40 border-slate-700/50"}`}>
            <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mb-6 ${isInsuranceView ? "bg-[#F4EEDB]" : "bg-blue-500/10"}`}>
              <Users className={`w-10 h-10 ${isInsuranceView ? "text-[#664A14]" : "text-blue-400"}`} />
            </div>
            <h2 className={`text-2xl font-bold mb-3 ${isInsuranceView ? "text-[#102A46]" : "text-white"}`}>No hay registros</h2>
            <p className={`mb-8 ${isInsuranceView ? "text-slate-500" : "text-slate-400"}`}>
              No se encontró ningún registro en la base de datos. Haz clic en el botón de abajo para empezar a registrar información real.
            </p>
            <button
              onClick={() => setIsAddingLead(true)}
              className={`flex items-center gap-2 px-6 py-3 text-white rounded-xl font-semibold transition-all shadow-lg ${isInsuranceView ? "bg-[#102A46] hover:bg-[#193856]" : "bg-blue-600 hover:bg-blue-500 shadow-blue-900/20"}`}
            >
              <Plus className="w-5 h-5" />
              {addButtonLabel || "Añadir Nuevo"}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-[#F4F6F8]">
        {/* Header */}
        <div className={`insurance-list-heading flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-5 ${isInsuranceView ? "border-[#DCE4EB]" : "border-[#DCE4EB]/30"}`}>
          <div className="flex items-center gap-4">
            <div>
            <h1 className={`font-sans font-bold tracking-tight ${isInsuranceView ? "text-[28px] text-[#102A46]" : "text-[26px] text-[#102A46]"}`}><RoleSectionIcon name="claim" />
              {viewTitle || "Carpeta de Leads & Clientes"}
            </h1>
            {userRole !== "contractor" && !(isInsuranceView && userRole === "admin") && <p className="font-sans text-xs text-[#53677B] mt-1 font-medium">
              {viewSubtitle || "Cronologías de reclamos de seguros, visitas de peritos y archivos técnicos de propiedad."}
            </p>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isInsuranceView && <span className="hidden md:inline-flex px-3 py-2 rounded-xl bg-white border border-[#DCE4EB] text-xs font-semibold text-slate-500">{filteredLeadsForSearch.length} expedientes</span>}
            <button
              onClick={() => setIsAddingLead(true)}
              className="btn-responsive btn-gold-3d px-4 py-2.5 bg-[#8C6A22] hover:bg-[#664A14] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              {addButtonLabel || "Crear Nuevo Lead"}
            </button>
          </div>
        </div>

        {/* Horizontal Case Cards List */}
        <div className={`space-y-3 mx-auto ${isInsuranceView ? "max-w-[1440px]" : "max-w-7xl"}`}>
          {/* Grid Column Headers for Desktop */}
          {filteredLeadsForSearch.length > 0 && (
            <div className={`hidden lg:grid grid-cols-12 gap-4 px-5 py-3 text-[10px] font-bold text-[#718093] uppercase tracking-[.12em] border-b mb-1 select-none ${isInsuranceView ? "border-[#DCE4EB]" : "border-[#E2E4EA]"}`}>
              {isInsuranceView ? (
                <>
                  <div className="col-span-3">Propietario</div>
                  <div className={isAdminInsuranceView ? "col-span-3" : "col-span-4"}>Propiedad</div>
                  <div className={isAdminInsuranceView ? "col-span-3" : "col-span-4"}>Aseguradora / reclamo</div>
                  {isAdminInsuranceView && <div className="col-span-2">Contratista</div>}
                  <div className="col-span-1 text-right">Actividad</div>
                </>
              ) : (
                <>
                  <div className="col-span-3">Cliente</div>
                  <div className="col-span-3">Dirección</div>
                  <div className="col-span-2">Claim</div>
                  <div className="col-span-2">Empresa</div>
                  <div className="col-span-1 text-center">Etapa</div>
                  <div className="col-span-1 text-right">Días</div>
                </>
              )}
            </div>
          )}

          {filteredLeadsForSearch.length === 0 ? (
            <div className="text-center py-12 bg-white border border-[#DCE4EB] rounded-2xl text-sm text-slate-500 font-semibold shadow-sm">
              No se encontraron casos para la búsqueda actual
            </div>
          ) : (
            filteredLeadsForSearch.map((lead) => {
              const days = getDaysSinceLastUpdate(lead);
              const activityAge = days === 0 ? "Hoy" : `${days} d`;
              const activityTitle = `Sin actualización hace ${days} ${days === 1 ? "día" : "días"}`;
              const closedStatus = CLOSED_CLAIM_STATUS[lead.status];
              const statusBorderClass = ({
                "Inspección": "lead-card-border-inspeccion",
                "En disputa": "lead-card-border-disputa",
                "Esperando Scope": "lead-card-border-scope",
                "Aprobado y Suplementado": "lead-card-border-aprobado",
                "Construcción": "lead-card-border-construccion",
                "Esperando Depreciación": "lead-card-border-depreciacion",
                "Finalizado": "lead-card-border-finalizado",
                "Negados": "lead-card-border-negados",
              } as Record<string, string>)[lead.status] || "lead-card-border-default";

              return (
                <div
                  key={lead.id}
                  onClick={() => onSelectLead(lead.id)}
                  className={`${isInsuranceView ? "insurance-claim-card px-5 py-4 bg-white border border-[#DCE4EB] rounded-2xl" : `p-4 bg-white border border-[#E2E4EA] rounded-xl ${statusBorderClass}`} ambient-shadow-hover cursor-pointer transition-all duration-200 group`}
                >
                  {isInsuranceView ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                      <div className="lg:col-span-3 flex items-center gap-3 min-w-0">
                        <RoleIconTile name="home" className="contractor-row-icon"><div className="w-10 h-10 rounded-xl bg-[#F4EEDB] text-[#664A14] flex items-center justify-center shrink-0">
                          <Home className="w-[18px] h-[18px]" />
                        </div></RoleIconTile>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#102A46] truncate group-hover:text-[#664A14] transition-colors">{lead.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{lead.phone || "Sin teléfono registrado"}</p>
                        </div>
                      </div>

                      <div className={`${isAdminInsuranceView ? "lg:col-span-3" : "lg:col-span-4"} flex items-start gap-2 text-xs text-slate-600 min-w-0`}>
                        <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#735818]" />
                        <span className="leading-5 line-clamp-2">{lead.address || "Dirección pendiente"}</span>
                      </div>

                      <div className={`${isAdminInsuranceView ? "lg:col-span-3" : "lg:col-span-4"} flex items-start gap-2 min-w-0`}>
                        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#735818]" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#33475B] truncate">{lead.insuranceProvider || "Aseguradora pendiente"}</p>
                          <p className="text-[11px] text-slate-400 truncate">Claim · {lead.claimNumber || "Por reclamar"}</p>
                        </div>
                      </div>

                      {isAdminInsuranceView && <div className="lg:col-span-2 min-w-0">
                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[#F3F6F8] px-2.5 py-1.5 text-xs font-semibold text-[#526477] truncate">
                          <Building className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{lead.company || "Xapcon Group"}</span>
                        </span>
                      </div>}

                      <div className="lg:col-span-1 flex lg:justify-end">
                        {closedStatus ? (
                          <span className={`grid size-8 shrink-0 place-items-center rounded-lg bg-current/10 text-base font-bold ${closedStatus.color}`}>
                            <span className="sr-only">{closedStatus.label}</span>
                            <span aria-hidden="true">{closedStatus.initial}</span>
                          </span>
                        ) : (
                          <span
                            title={activityTitle}
                            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 ${days >= 7 ? "text-rose-700" : days >= 3 ? "text-amber-700" : "text-emerald-700"}`}
                          >
                            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
                            <span className="flex flex-col">
                              <span className="text-xs font-bold tabular-nums leading-4 text-[#102A46]">{activityAge}</span>
                              {days >= 7 && <span className="text-[10px] font-semibold leading-3">Atención</span>}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                    {/* Col 1: Icon + Client Name */}
                    <div className="lg:col-span-3 flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-[#FEF3C7]">
                        <Home className="w-4 h-4 text-[#664A14]" />
                      </div>
                      <span className="text-sm font-bold text-[#102A46] tracking-tight group-hover:text-[#664A14] transition-colors truncate">
                        {lead.name}
                      </span>
                    </div>

                    {/* Col 2: Address */}
                    <div className="lg:col-span-3 flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{lead.address || "Sin dirección"}</span>
                    </div>

                    {/* Col 3: Claim Number */}
                    <div className="lg:col-span-2 text-xs text-[#53677B] truncate">
                      <span className="text-slate-400 lg:hidden font-semibold">Claim: </span>
                      <span className="font-mono font-medium text-slate-700">{lead.claimNumber || "N/A"}</span>
                    </div>

                    {/* Col 4: Empresa */}
                    <div className="lg:col-span-2 text-xs text-[#53677B] truncate">
                      <span className="text-slate-400 lg:hidden font-semibold">Empresa: </span>
                      <span className="font-semibold text-[#102A46]">{lead.company || "Xapcon Group"}</span>
                    </div>

                    {/* Col 5: Etapa */}
                    <div className="lg:col-span-1 flex items-center lg:justify-center">
                      <span className="px-2.5 py-1 bg-[#8C6A22] text-[#102A46] text-[9px] rounded-md font-extrabold uppercase tracking-wider whitespace-nowrap shadow-sm">
                        {lead.status}
                      </span>
                    </div>

                    {/* Col 6: Días / 3D Finalizado Checkmark Icon + Chevron */}
                    <div className="lg:col-span-1 flex items-center justify-end gap-2.5 shrink-0">
                      {lead.status === "Finalizado" ? (
                        <div
                          className="w-8 h-8 rounded-full bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-700 text-white flex items-center justify-center shadow-[0_3px_8px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.4)] border border-emerald-400/60 transition-transform hover:scale-105 shrink-0"
                          title="Caso Finalizado"
                        >
                          <CheckCircle2 className="w-4 h-4 text-white fill-emerald-800 shrink-0 drop-shadow-sm" />
                        </div>
                      ) : (
                        <div
                          className="w-8 h-8 rounded-full bg-gradient-to-b from-red-500 to-red-600 text-white font-extrabold text-xs flex items-center justify-center shadow-[0_2px_6px_rgba(239,68,68,0.35)] border border-red-400/40 shrink-0"
                          title={`Sin actualizar hace ${days} ${days === 1 ? 'día' : 'días'}`}
                        >
                          {days}
                        </div>
                      )}
                      <svg className="w-4 h-4 text-[#CBD5E1] group-hover:text-[#664A14] transition-colors hidden sm:block shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
                      </svg>
                    </div>
                  </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const newFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf("image") !== -1) {
        const file = items[i].getAsFile();
        if (file) newFiles.push(file);
      }
    }

    if (newFiles.length > 0) {
      setPastedImages(prev => [...prev, ...newFiles]);
    }
  };

  const removePastedImage = (index: number) => {
    setPastedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const pos = e.target.selectionStart || 0;

    setNewNote(value);
    setMentionedMembers((members) => members.filter((member) => {
      const firstName = member.name ? member.name.split(" ")[0] : "";
      return firstName && value.includes(`@${firstName}`);
    }));
    setCursorPosition(pos);
    const textBeforeCursor = value.substring(0, pos);
    const lastAtSign = textBeforeCursor.lastIndexOf("@");

    const isAtStartOrAfterSpace = lastAtSign === 0 || /\s/.test(textBeforeCursor.charAt(lastAtSign - 1));
    if (
      lastAtSign !== -1 &&
      isAtStartOrAfterSpace &&
      !textBeforeCursor.substring(lastAtSign).includes(" ")
    ) {
      setShowMentions(true);
      setMentionFilter(textBeforeCursor.substring(lastAtSign + 1).toLowerCase());
    } else {
      setShowMentions(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        // Shift + Enter: inserts newline naturally
      } else {
        // Enter without Shift: submits form
        e.preventDefault();
        const form = e.currentTarget.closest("form");
        if (form) {
          form.requestSubmit();
        }
      }
    }
  };

  const insertMention = (member: TeamMember) => {
    const lastAtPos = newNote.lastIndexOf("@", cursorPosition - 1);
    const textBeforeAt = newNote.substring(0, lastAtPos);
    const textAfterCursor = newNote.substring(cursorPosition);

    const firstName = member.name ? member.name.split(" ")[0] : "Usuario";

    const updatedText = `${textBeforeAt}@${firstName} ${textAfterCursor}`;
    setNewNote(updatedText);
    setMentionedMembers((members) => members.some((item) => item.id === member.id) ? members : [...members, member]);
    setShowMentions(false);

    setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
  };

  const handlePostNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() && pastedImages.length === 0) return;

    setIsUploadingNote(true);
    setNoteError('');
    const uploadedUrls: string[] = [];
    try {

      if (pastedImages.length > 0 && onUploadImageForTimeline) {
        for (const file of pastedImages) {
          const url = await onUploadImageForTimeline(file, selectedLead.id);
          if (url) uploadedUrls.push(url);
        }
      }

      await onAddTimelineEvent(selectedLead.id, {
        type: "note",
        author: "", // The authenticated author is set by the server.
        title: "Nueva Nota Registrada",
        content: newNote.trim(),
        mentionedUserIds: mentionedMembers
          .filter((member) => {
            const firstName = member.name ? member.name.split(" ")[0] : "";
            return firstName && newNote.includes(`@${firstName}`);
          })
          .map((member) => member.id),
        photos: uploadedUrls.length > 0 ? uploadedUrls : undefined
      });
      setNewNote("");
      setMentionedMembers([]);
      setPastedImages([]);
    } catch (error) {
      await caseFileService.queueOrphans(selectedLead.id, uploadedUrls.map(url => ({ url })));
      void caseFileService.flushCleanup();
      setNoteError((error as Error).message || 'No se pudo guardar la nota.');
    }
    finally { setIsUploadingNote(false); }

  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || isCreatingLead) return;

    setIsCreatingLead(true);
    setCreateLeadError("");

    try {
      const result = await onAddLead({
        name: leadName.trim(),
        status: "Nuevo",
        address: leadAddress || "No registrada",
        phone: leadPhone || "No registrado",
        email: leadEmail || "No registrado",
        propertyType: "Residential - Single Family",
        sqft: Number(leadSqft) || 1500,
        insuranceProvider: leadInsurance,
        claimNumber: isInsuranceView ? (insuranceClaimNumber || "Por reclamar") : "Por reclamar",
        policyNumber: isInsuranceView ? insurancePolicy : undefined,
        damageType: isInsuranceView ? insuranceDamage : undefined,
        lossDate: isInsuranceView ? insuranceLossDate : undefined,
        insurancePhone1: isInsuranceView ? insPhone1 : undefined,
        insuranceEmail1: isInsuranceView ? insEmail1 : undefined,
        notes: isInsuranceView ? homeownerNotes : undefined,
        insuranceNotes: isInsuranceView ? insuranceNotes : undefined,
        adjusterName: isInsuranceView ? (leadAdjusterName || "Por asignar") : "Por asignar",
        assignedRep: leadAssignedRep.trim() || "Por asignar",
        assignedRepAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuCOMn-jxxsxze-KxE7RjITjibnMpECd9pRZt1yZyyDI5eazYLGRCAFWs9B1gPugfJKxBDA3-yro9u2C0jFV-hNcuCsA2C5HKO4x0IDFsMjuyEEdVA779oxdqiVl1wcSGhBwJAFEY6SMnvjhwRmD-MgiRxcXe5-EEND8x0mJLrnlHXmvXrCH8fuMGbKw-yA8vlL8HA10YP-v5XdlZ1J1tU5QaON6ngK6M9bPDxJzwpKF5OBqDCEKUTYULl2f224zGtFpozg6XEPqYAUC",
        organizationId: userRole === "admin" ? (selectedOrgId || undefined) : undefined
      });
      if (result === false) {
        setCreateLeadError("No se pudo guardar el reclamo. Revisa la empresa asignada e inténtalo de nuevo.");
        return;
      }

      setLeadName("");
      setLeadAddress("");
      setLeadPhone("");
      setLeadEmail("");
      setLeadAssignedRep("");
      setInsurancePolicy("");
      setInsuranceDamage("Hail Damage");
      setInsuranceLossDate("");
      setInsPhone1("");
      setInsEmail1("");
      setInsuranceNotes("");
      setInsuranceClaimNumber("");
      setLeadAdjusterName("");
      setHomeownerNotes("");
      setIsAddingLead(false);
    } catch (error) {
      console.error("Error al crear el reclamo:", error);
      setCreateLeadError(error instanceof Error ? error.message : "No se pudo guardar el reclamo. Inténtalo de nuevo.");
    } finally {
      setIsCreatingLead(false);
    }
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#DCE4EB]/30 pb-4">
        <div>
          <h1 className="font-sans text-[26px] font-bold text-[#102A46] tracking-tight">{viewTitle || "Carpeta de Leads & Clientes"}</h1>
          {userRole !== "contractor" && !(isInsuranceView && userRole === "admin") && <p className="font-sans text-xs text-[#566A7E] mt-1 font-medium">{viewSubtitle || "Cronologías de reclamos de seguros, visitas de peritos y archivos técnicos de propiedad."}</p>}
        </div>
        <button
          onClick={() => setIsAddingLead(!isAddingLead)}
          className="btn-responsive btn-gold-3d px-4 py-2 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          {addButtonLabel || "Crear Nuevo Lead"}
        </button>
      </div>

      {isAddingLead && (
        <form onSubmit={handleCreateLead} className="w-full space-y-6">
          {createLeadError && <p role="alert" className="rounded-xl border border-[#E8C6C1] bg-[#FFF5F3] px-4 py-3 text-sm font-medium text-[#9B3F36]">{createLeadError}</p>}
          {isInsuranceView ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">

              {/* Left Card: Homeowner Details */}
              <div className="bg-white border border-[#DCE4EB]/30 rounded-2xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <h3 className="font-sans text-sm font-bold text-[#102A46] border-b pb-2 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-xs text-[#664A14] font-bold">1</span>
                    <span>Datos del Homeowner (Propietario)</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {userRole === "admin" && organizations && organizations.length > 0 && (
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-[#664A14] mb-1">Empresa / Contratista Asignado</label>
                        <RoleSelect
                          value={activeOrganizationId || selectedOrgId}
                          onChange={(e) => setSelectedOrgId(e.target.value)}
                          disabled={Boolean(activeOrganizationId)}
                          className="w-full bg-white border border-[#DCE4EB]/80 rounded-lg p-2 text-xs text-[#191c1e] font-bold focus:border-[#8C6A22] outline-none cursor-pointer"
                          required
                        >
                          {organizations.map((org) => (
                            <option key={org.id} value={org.id}>{org.name}</option>
                          ))}
                        </RoleSelect>
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nombre Completo</label>
                      <RoleInput
                        type="text"
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        placeholder="Nombre del propietario"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Dirección Física</label>
                      <RoleInput
                        type="text"
                        value={leadAddress}
                        onChange={(e) => setLeadAddress(e.target.value)}
                        placeholder="Ej. 1244 Maplewood Dr, Austin"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Teléfono de Contacto 1</label>
                      <RoleInput
                        type="text"
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                        placeholder="(555) 012-3456"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Correo Electrónico 1</label>
                      <RoleInput
                        type="email"
                        value={leadEmail}
                        onChange={(e) => setLeadEmail(e.target.value)}
                        placeholder="ejemplo@correo.com"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nombre del Vendedor (Rep. Asignado)</label>
                      <RoleInput
                        type="text"
                        value={leadAssignedRep}
                        onChange={(e) => setLeadAssignedRep(e.target.value)}
                        placeholder="Ej. Michael Chen"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nota (Observación Extra)</label>
                      <RoleTextarea
                        value={homeownerNotes}
                        onChange={(e) => setHomeownerNotes(e.target.value)}
                        placeholder="Escribe alguna observación o comentario extra del propietario..."
                        rows={3}
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none resize-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Card: Insurance Details */}
              <div className="bg-white border border-[#DCE4EB]/30 rounded-2xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <h3 className="font-sans text-sm font-bold text-[#102A46] border-b pb-2 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-xs text-[#664A14] font-bold">2</span>
                    <span>Datos de la Aseguradora</span>
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-[#45464d]">Compañía de Seguros</label>
                        {(newClaimKnownContacts.emails.length > 0 || newClaimKnownContacts.phones.length > 0) && (
                          <button
                            type="button"
                            onClick={() => setShowExpressDirectoryModal(leadInsurance)}
                            className="text-[10px] text-zinc-600 hover:text-zinc-900 font-semibold flex items-center gap-1"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>Ver Directorio ({newClaimKnownContacts.emails.length + newClaimKnownContacts.phones.length})</span>
                          </button>
                        )}
                      </div>
                      <RoleSelect
                        value={leadInsurance}
                        onChange={(e) => setLeadInsurance(e.target.value)}
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      >
                        {dynamicInsuranceCompanies.map((company) => (
                          <option key={company} value={company}>{company}</option>
                        ))}
                      </RoleSelect>

                      {(newClaimKnownContacts.emails.length > 0 || newClaimKnownContacts.phones.length > 0) && (
                        <div className="mt-2 p-2.5 bg-zinc-50 border border-zinc-200 rounded-md flex items-center justify-between gap-2">
                          <div className="text-[11px] text-zinc-700 leading-tight min-w-0">
                            <span className="font-semibold flex items-center gap-1 text-zinc-700">
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              Contactos conocidos para {leadInsurance}:
                            </span>
                            <span className="text-[10px] text-zinc-500 block mt-0.5 truncate">
                              {newClaimKnownContacts.emails[0] || ""} {newClaimKnownContacts.phones[0] ? `• ${newClaimKnownContacts.phones[0]}` : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleAutofillNewClaim}
                            className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-white text-[10px] font-semibold rounded-md transition-colors shrink-0 flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Autocompletar</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Número de Claim</label>
                      <RoleInput
                        type="text"
                        value={insuranceClaimNumber}
                        onChange={(e) => setInsuranceClaimNumber(e.target.value)}
                        placeholder="Número de reclamación"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nombre Ajustador</label>
                      <RoleInput
                        type="text"
                        value={leadAdjusterName}
                        onChange={(e) => setLeadAdjusterName(e.target.value)}
                        placeholder="Ej. John Doe"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Número de Póliza</label>
                      <RoleInput
                        type="text"
                        value={insurancePolicy}
                        onChange={(e) => setInsurancePolicy(e.target.value)}
                        placeholder="Número de póliza"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Tipo de Daño</label>
                      <RoleSelect
                        value={insuranceDamage}
                        onChange={(e) => setInsuranceDamage(e.target.value)}
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      >
                        {DAMAGE_TYPES.map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </RoleSelect>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Fecha de Pérdida</label>
                      <RoleInput
                        type="date"
                        value={insuranceLossDate}
                        onChange={(e) => setInsuranceLossDate(e.target.value)}
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Teléfono Seguro 1</label>
                      <RoleInput
                        type="text"
                        value={insPhone1}
                        onChange={(e) => setInsPhone1(e.target.value)}
                        placeholder="Teléfono primario"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Correo Seguro 1</label>
                      <RoleInput
                        type="email"
                        value={insEmail1}
                        onChange={(e) => setInsEmail1(e.target.value)}
                        placeholder="correo1@seguro.com"
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nota (Observación Extra)</label>
                      <RoleTextarea
                        value={insuranceNotes}
                        onChange={(e) => setInsuranceNotes(e.target.value)}
                        placeholder="Escribe una observación o comentario sobre la aseguradora..."
                        rows={3}
                        className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none resize-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

            </div>
          ) : (
            // Leads view - Single card
            <div className="bg-white border border-[#DCE4EB]/30 rounded-2xl p-6 shadow-sm space-y-4 max-w-2xl">
              <h3 className="font-sans text-sm font-bold text-[#102A46] border-b pb-2">{formTitle || "Ficha de Nuevo Prospecto de Cliente"}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {userRole === "admin" && organizations && organizations.length > 0 && (
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-[#664A14] mb-1">Empresa / Contratista Asignado</label>
                    <RoleSelect
                      value={selectedOrgId}
                      onChange={(e) => setSelectedOrgId(e.target.value)}
                      className="w-full bg-white border border-[#DCE4EB]/80 rounded-lg p-2 text-xs text-[#191c1e] font-bold focus:border-[#8C6A22] outline-none cursor-pointer"
                      required
                    >
                      {organizations.map((org) => (
                        <option key={org.id} value={org.id}>{org.name}</option>
                      ))}
                    </RoleSelect>
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nombre Completo</label>
                  <RoleInput
                    type="text"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Nombre del propietario"
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Dirección Física</label>
                  <RoleInput
                    type="text"
                    value={leadAddress}
                    onChange={(e) => setLeadAddress(e.target.value)}
                    placeholder="Ej. 1244 Maplewood Dr, Austin"
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Teléfono de Contacto 1</label>
                  <RoleInput
                    type="text"
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="(555) 012-3456"
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Correo Electrónico 1</label>
                  <RoleInput
                    type="email"
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="ejemplo@correo.com"
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Superficie Estimada (SQFT)</label>
                  <RoleInput
                    type="number"
                    value={leadSqft}
                    onChange={(e) => setLeadSqft(Number(e.target.value))}
                    placeholder="2000"
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Compañía de Seguros</label>
                  <RoleSelect
                    value={leadInsurance}
                    onChange={(e) => setLeadInsurance(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  >
                    {dynamicInsuranceCompanies.map((company) => (
                      <option key={company} value={company}>{company}</option>
                    ))}
                  </RoleSelect>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#45464d] mb-1">Nombre del Vendedor (Rep. Asignado)</label>
                  <RoleInput
                    type="text"
                    value={leadAssignedRep}
                    onChange={(e) => setLeadAssignedRep(e.target.value)}
                    placeholder="Ej. Michael Chen"
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Action buttons (fixed/styled row) */}
          <div className={`flex justify-end gap-2 p-4 bg-white border border-[#DCE4EB]/30 rounded-2xl shadow-sm w-full ${isInsuranceView ? "" : "max-w-2xl"}`}>
            <button
              type="button"
              onClick={() => { if (!isCreatingLead) { setCreateLeadError(""); setIsAddingLead(false); } }}
              disabled={isCreatingLead}
              className="px-4 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isCreatingLead}
              className="btn-responsive btn-gold-3d px-4 py-2 bg-[#8C6A22] text-slate-900 text-xs font-bold rounded-lg shadow-sm hover:bg-[#664A14] transition-colors disabled:cursor-wait disabled:opacity-60"
            >
              {isCreatingLead ? "Guardando…" : formSubmitLabel || "Registrar Prospecto"}
            </button>
          </div>

        </form>
      )}

      {/* Main Content Pane */}
      {selectedLead && (
        <div className={`claim-case-layout grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start ${isAdminInsuranceView ? "admin-insurance-case-layout" : ""}`}>

        {/* Columna 2: Ficha Técnica (Dividida en 2 Cuadros: Homeowner e Información del Seguro) */}
        <div className="claim-case-sidebar flex flex-col gap-4">

          {/* CUADRO 1: Información del Homeowner */}
          <div className={`claim-profile-card bg-white border border-[#DCE4EB]/30 rounded-2xl p-4 shadow-sm flex flex-col space-y-3 ${useContractorProfileStyle ? "contractor-profile-card contractor-homeowner-card" : ""}`}>
            <div className="claim-profile-card-header flex items-center justify-between border-b border-gray-100 pb-2 w-full">
              <div className="flex items-center gap-2">
                <Home className="w-4 h-4 text-[#664A14]" />
                <h2 className="font-sans text-xs font-bold text-[#102A46]">Datos del propietario</h2>
              </div>
              {!isEditingLead && onUpdateLead && (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  disabled={caseNotes === null}
                  title={caseNotes === null ? (documentsError || "Cargando notas del caso…") : undefined}
                  className="text-[#664A14] hover:text-[#664A14] text-[10px] font-bold transition-colors cursor-pointer"
                >
                  Editar
                </button>
              )}
            </div>

            {isEditingLead ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Nombre Propietario</label>
                  <RoleInput
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Dirección Física</label>
                  <RoleInput
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Teléfono Principal</label>
                  <RoleInput
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Correo Electrónico</label>
                  <RoleInput
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Vendedor (Rep. Asignado)</label>
                  <RoleInput
                    type="text"
                    value={editAssignedRep}
                    onChange={(e) => setEditAssignedRep(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
              </div>
            ) : useContractorProfileStyle ? <HomeownerProfile lead={selectedLead} /> : (
              <div className="claim-profile-data space-y-3 text-xs text-center">
                <div className={useContractorProfileStyle ? "contractor-profile-identity" : undefined}>
                  {useContractorProfileStyle && <span className="contractor-profile-mark"><Home aria-hidden="true" /></span>}
                  <span className="text-[#566A7E] font-medium block">Propietario</span>
                  <span className="text-[#102A46] font-bold block">{selectedLead.name}</span>
                </div>
                <div>
                  <span className="text-[#566A7E] font-medium block">Dirección</span>
                  <span className="text-[#102A46] font-bold block">{selectedLead.address || "Sin dirección"}</span>
                </div>
                <div>
                  <span className="text-[#566A7E] font-medium block">Teléfono Principal</span>
                  <span className="text-[#102A46] font-bold block">{selectedLead.phone || "No registrado"}</span>
                </div>
                <div>
                  <span className="text-[#566A7E] font-medium block">Correo Electrónico</span>
                  <span className="text-[#102A46] font-bold block truncate">{selectedLead.email || "No registrado"}</span>
                </div>
                {selectedLead.assignedRep && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Rep. Asignado</span>
                    <span className="text-[#102A46] font-bold block">{selectedLead.assignedRep}</span>
                  </div>
                )}
                {selectedLead.notes && (
                  <div className="claim-profile-note bg-[#f2f4f6]/60 border border-[#DCE4EB]/30 rounded-xl p-3 mt-1">
                    <span className="text-[#566A7E] font-bold block text-[10px] uppercase mb-1">Notas</span>
                    <p className="text-[#191c1e] text-xs leading-relaxed font-medium italic text-center">"{selectedLead.notes}"</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CUADRO 2: Información del Seguro */}
          <div className={`claim-profile-card bg-white border border-[#DCE4EB]/30 rounded-2xl p-4 shadow-sm flex flex-col space-y-3 ${useContractorProfileStyle ? "contractor-profile-card contractor-insurance-card" : ""}`}>
            <div className="claim-profile-card-header flex items-center justify-between border-b border-gray-100 pb-2 w-full">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-blue-600" />
                <h2 className="font-sans text-xs font-bold text-[#102A46]">Información del Seguro</h2>
              </div>
            </div>

            {isEditingLead ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase">Compañía de Seguros</label>
                    {(editKnownContacts.emails.length > 0 || editKnownContacts.phones.length > 0) && (
                      <button
                        type="button"
                        onClick={() => setShowExpressDirectoryModal(editInsuranceProvider)}
                        className="text-[9px] text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                      >
                        <BookOpen className="w-2.5 h-2.5" />
                        <span>Directorio ({editKnownContacts.emails.length + editKnownContacts.phones.length})</span>
                      </button>
                    )}
                  </div>
                  <RoleSelect
                    value={editInsuranceProvider}
                    onChange={(e) => setEditInsuranceProvider(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  >
                    {dynamicInsuranceCompanies.map(company => (
                      <option key={company} value={company}>{company}</option>
                    ))}
                  </RoleSelect>

                  {(editKnownContacts.emails.length > 0 || editKnownContacts.phones.length > 0) && (
                    <div className="mt-2 p-2 bg-blue-50/80 border border-blue-200/80 rounded-xl flex items-center justify-between gap-2">
                      <div className="text-[10px] text-blue-900 leading-tight min-w-0">
                        <span className="font-bold flex items-center gap-1 text-blue-800 text-[10px]">
                          <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                          Datos disponibles:
                        </span>
                        <span className="text-[9px] text-blue-700 block truncate max-w-[130px]">
                          {editKnownContacts.emails[0] || editKnownContacts.phones[0]}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleAutofillEditClaim}
                        className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-bold rounded-lg transition-colors shrink-0 shadow-xs flex items-center gap-1"
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>Rellenar</span>
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Número de Claim</label>
                  <RoleInput
                    type="text"
                    value={editClaimNumber}
                    onChange={(e) => setEditClaimNumber(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Número de Póliza</label>
                  <RoleInput
                    type="text"
                    value={editPolicyNumber}
                    onChange={(e) => setEditPolicyNumber(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Tipo de Daño</label>
                  <RoleSelect
                    value={editDamageType}
                    onChange={(e) => setEditDamageType(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  >
                    {DAMAGE_TYPES.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </RoleSelect>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Fecha de Pérdida</label>
                  <RoleInput
                    type="date"
                    value={editLossDate}
                    onChange={(e) => setEditLossDate(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Perito / Ajustador</label>
                  <RoleInput
                    type="text"
                    value={editAdjusterName}
                    onChange={(e) => setEditAdjusterName(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Teléfono Seguro 1</label>
                  <RoleInput
                    type="text"
                    value={editInsurancePhone1}
                    onChange={(e) => setEditInsurancePhone1(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Correo Seguro 1</label>
                  <RoleInput
                    type="email"
                    value={editInsuranceEmail1}
                    onChange={(e) => setEditInsuranceEmail1(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Nota de la Aseguradora</label>
                  <RoleTextarea
                    value={editInsuranceNotes}
                    onChange={(e) => setEditInsuranceNotes(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none resize-none"
                    rows={3}
                  />
                </div>

                <div className="pt-3 border-t border-[#DCE4EB]/30 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="btn-gold-3d w-full text-center py-2 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                  >
                    Guardar Cambios
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingLead(false)}
                    className="w-full text-center py-2 border border-gray-300 text-gray-700 font-bold text-xs rounded-lg transition-colors cursor-pointer hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : useContractorProfileStyle ? (
              <>
                <InsuranceProfile lead={selectedLead} />
                {isAdminInsuranceView && (
                  <div className="case-profile-admin-actions">
                    <button type="button" className="case-profile-admin-action">Escribir Correo a Ajustador</button>
                    <button type="button" className="case-profile-admin-action">Escribir Correo al HO</button>
                  </div>
                )}
              </>
            ) : (
              <div className="claim-profile-data space-y-3 text-xs text-center">
                <div className={useContractorProfileStyle ? "contractor-profile-identity" : undefined}>
                  {useContractorProfileStyle && <span className="contractor-profile-mark"><ShieldCheck aria-hidden="true" /></span>}
                  <span className="text-[#566A7E] font-medium block">Aseguradora</span>
                  <span className="text-[#102A46] font-bold block">{selectedLead.insuranceProvider || "No especificada"}</span>
                </div>
                <div>
                  <span className="text-[#566A7E] font-medium block">Número de Claim</span>
                  <span className="text-[#102A46] font-bold block">{selectedLead.claimNumber || "Sin claim"}</span>
                </div>
                {selectedLead.policyNumber && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Número de Póliza</span>
                    <span className="text-[#102A46] font-bold block">{selectedLead.policyNumber}</span>
                  </div>
                )}
                {selectedLead.damageType && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Tipo de Daño</span>
                    <span className="text-[#102A46] font-bold block">{selectedLead.damageType}</span>
                  </div>
                )}
                {selectedLead.lossDate && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Fecha de Pérdida</span>
                    <span className="text-[#102A46] font-bold block">{selectedLead.lossDate}</span>
                  </div>
                )}
                {selectedLead.adjusterName && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Perito / Ajustador</span>
                    <span className="text-[#102A46] font-bold block">{selectedLead.adjusterName}</span>
                  </div>
                )}
                {selectedLead.insurancePhone1 && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Teléfono Seguro 1</span>
                    <span className="text-[#102A46] font-bold block">{selectedLead.insurancePhone1}</span>
                  </div>
                )}
                {selectedLead.insuranceEmail1 && (
                  <div>
                    <span className="text-[#566A7E] font-medium block">Correo Seguro 1</span>
                    <span className="text-[#102A46] font-bold block truncate">{selectedLead.insuranceEmail1}</span>
                  </div>
                )}
                {selectedLead.insuranceNotes && (
                  <div className="claim-profile-note">
                    <span className="text-[#566A7E] font-bold block text-[10px] uppercase mb-1">Nota de la Aseguradora</span>
                    <p className="text-[#191c1e] text-xs leading-relaxed font-medium italic">"{selectedLead.insuranceNotes}"</p>
                  </div>
                )}

                <div className="pt-3 border-t border-[#DCE4EB]/30 flex flex-col gap-2">
                  <button className="btn-gold-3d w-full text-center py-2 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs rounded-lg transition-colors cursor-pointer">
                    Escribir Correo a Ajustador
                  </button>
                  <button className="btn-gold-3d w-full text-center py-2 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs rounded-lg transition-colors cursor-pointer">
                    Escribir Correo al HO
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Columna 3: Expediente Completo */}
        <div className={`claim-workspace bg-white border border-[#DCE4EB]/30 rounded-2xl p-6 shadow-sm flex flex-col space-y-6 ${isAdminInsuranceView ? "admin-insurance-case-workspace" : ""}`}>

          {/* Header Metadata of Selected Lead */}
          <div className="claim-case-header flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#E6ECF1] pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectLead("")}
                className="claim-case-back mr-2 p-2 border border-[#DCE4EB]/30 rounded-xl hover:bg-slate-50 text-gray-500 hover:text-gray-700 transition-all flex items-center gap-1.5 text-xs font-bold shadow-sm"
                title="Volver al listado"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver</span>
              </button>
              <div className="claim-case-icon w-12 h-12 rounded-2xl bg-gradient-to-br from-[#8C6A22] to-[#664A14] shadow-lg shadow-[#8C6A22]/30 border border-white/20 flex items-center justify-center shrink-0">
                <Home className="w-6 h-6 text-white drop-shadow-md" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="font-sans text-xl font-bold text-[#102A46] leading-tight flex items-center flex-wrap gap-2">
                  <span>{selectedLead.name}</span>
                  {selectedLead.claimNumber && selectedLead.claimNumber !== "Por reclamar" && selectedLead.claimNumber !== "Pending" && (
                    <span className="claim-number-badge px-2.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded font-bold border border-blue-200 shadow-sm">
                      Claim: {selectedLead.claimNumber}
                    </span>
                  )}
                </h2>
                <div className="mt-2">
                  <span className={`claim-status-badge inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-bold shadow-sm ${
                    selectedLead.status === "Negados"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : selectedLead.status === "Inspección"
                      ? "bg-sky-50 text-sky-700 border-sky-200"
                      : selectedLead.status === "En disputa"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : selectedLead.status === "Esperando Scope"
                      ? "bg-violet-50 text-violet-700 border-violet-200"
                      : selectedLead.status === "Aprobado y Suplementado"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : selectedLead.status === "Construcción"
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : selectedLead.status === "Esperando Depreciación"
                      ? "bg-teal-50 text-teal-700 border-teal-200"
                      : selectedLead.status === "Finalizado"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-50 text-slate-700 border-slate-300"
                  }`}>
                    {selectedLead.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              {/* Botones de Retroceder y Avanzar para cambiar el estado automáticamente */}
              <div className="claim-stage-controls flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => onMoveProject(selectedLead.id, "prev")}
                  disabled={selectedLead.status === "Negados"}
                  className="claim-stage-back px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border border-slate-200 shadow-sm active:scale-95 cursor-pointer"
                  title="Retroceder a la etapa anterior en el Kanban"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Retroceder</span>
                </button>

                <button
                  type="button"
                  onClick={() => onMoveProject(selectedLead.id, "next")}
                  disabled={selectedLead.status === "Cancelado" || selectedLead.status === "Negados"}
                  className="claim-stage-next px-3 py-1.5 bg-[#8C6A22] hover:bg-[#664A14] disabled:opacity-40 disabled:cursor-not-allowed text-slate-900 rounded-xl text-xs font-bold transition-all flex items-center gap-1 shadow-sm active:scale-95 cursor-pointer"
                  title="Avanzar a la siguiente etapa en el Kanban"
                >
                  <span>Avanzar</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Tab Control */}
          <div className={`claim-tabs flex border-b border-[#E6ECF1] pb-1.5 gap-4 ${isAdminInsuranceView ? "claim-admin-tabs" : ""}`} role="tablist" aria-label="Secciones del expediente">
            {["timeline", "documents", ...(isAdminInsuranceView ? ["records", "finances"] : []), ...(userRole === "contractor" ? ["finances"] : [])].map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                onClick={() => setActiveTab(tab as any)}
                aria-selected={activeTab === tab}
                className={`font-sans text-xs font-semibold pb-1 border-b-2 transition-all ${activeTab === tab ? "border-[#8C6A22] text-[#102A46] font-bold" : "border-transparent text-[#566A7E] hover:text-[#102A46]"}`}
              >
                <RoleTabIcon tab={tab} />{tab === "timeline" ? "Línea de Tiempo" : tab === "documents" ? "Documentos" : tab === "records" ? "Registros" : "Finanzas"}
              </button>
            ))}
          </div>

          {/* Tab content panel */}
          <div className="claim-tab-content w-full space-y-4">
              {activeTab === "records" && isAdminInsuranceView && selectedLead && (
                <div className="claim-records-view space-y-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h3 className="text-sm font-bold tracking-tight text-[#102A46]">Seguimiento del caso</h3>
                      <p className="mt-1 text-[11px] text-[#718096]">Elige el área para consultar o guardar una actividad.</p>
                    </div>
                    <span className="hidden rounded-full border border-[#E5E7E8] bg-[#F7F8F9] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#74818A] sm:inline-flex">3 áreas</span>
                  </div>
                  <div className="claim-record-tabs grid grid-cols-1 gap-2 sm:grid-cols-3" role="tablist" aria-label="Categorías de registros">
                    {([
                      { tab: "homeowner", label: "Homeowner", description: "Llamadas, correos y SMS", Icon: Home },
                      { tab: "aseguranza", label: "Aseguranza", description: "Llamadas de seguimiento", Icon: ShieldCheck },
                      { tab: "nosotros", label: "Nosotros", description: "Envíos y respuestas", Icon: FileText },
                    ] as const).map(({ tab, label, description, Icon }) => {
                      const active = activeRecordTab === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveRecordTab(tab)}
                          className={`group flex min-h-[62px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6A22] sm:min-h-[70px] ${active ? "border-[#D6C89F] bg-[#FFFEFA] shadow-[0_3px_10px_rgba(83,66,29,0.07)]" : "border-[#E3E8E9] bg-white hover:border-[#C9D2D4] hover:bg-[#FAFBFC]"}`}
                        >
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${active ? "border-[#E7DAB8] bg-[#F6F1E4] text-[#755613]" : "border-[#E8EAEC] bg-[#F5F6F7] text-[#667984] group-hover:text-[#2F5270]"}`}><Icon className="h-4 w-4" /></span>
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-xs font-bold ${active ? "text-[#102A46]" : "text-[#42586A]"}`}>{label}</span>
                            <span className="mt-1 line-clamp-2 text-[9px] font-medium leading-3 text-[#77858C]">{description}</span>
                          </span>
                          {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#8C6A22]" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                  {activeRecordTab === "nosotros" && onSaveAdminClaimRecord && onDeleteAdminClaimRecord && (
                    <div className="claim-record-grid">
                      <AdminDocumentsSentPanel
                        lead={selectedLead}
                        records={selectedLead.adminClaimRecords || []}
                        onSave={onSaveAdminClaimRecord}
                        onDelete={onDeleteAdminClaimRecord}
                      />
                      <InsuranceResponsePanel
                        lead={selectedLead}
                        records={selectedLead.adminClaimRecords || []}
                        onSave={onSaveAdminClaimRecord}
                        onDelete={onDeleteAdminClaimRecord}
                      />
                    </div>
                  )}
                  {activeRecordTab === "homeowner" && onAddAdminHomeownerContact && onDeleteAdminHomeownerContact && (
                    <HomeownerServicePanel
                      lead={selectedLead}
                      onAddContact={onAddAdminHomeownerContact}
                      onDeleteContact={onDeleteAdminHomeownerContact}
                    />
                  )}
                  {activeRecordTab === "aseguranza" && onSaveAdminClaimRecord && onDeleteAdminClaimRecord && (
                    <InsuranceCallsPanel
                      lead={selectedLead}
                      records={selectedLead.adminClaimRecords || []}
                      onSave={onSaveAdminClaimRecord}
                      onDelete={onDeleteAdminClaimRecord}
                    />
                  )}
                </div>
              )}

              {activeTab === "timeline" && (
                <div className="space-y-4">

                  {/* Enter note editor form */}
                  <form onSubmit={handlePostNote} className="claim-note-composer bg-[#F4F6F8] border border-[#DCE4EB]/30 rounded-xl p-3 flex flex-col gap-2 relative">

                    {/* Mentions Dropdown */}
                    {noteError && <p role="alert" className="text-xs text-red-600">{noteError}</p>}
                    {showMentions && allowedTeamMembers && allowedTeamMembers.filter(m => {
                      const searchStr = mentionFilter.toLowerCase();
                      return m.name.toLowerCase().includes(searchStr) ||
                             (m.email && m.email.toLowerCase().includes(searchStr));
                    }).length > 0 && (
                      <div className="absolute bottom-full mb-2 w-64 bg-slate-900 border border-slate-700 rounded-lg shadow-xl max-h-48 overflow-y-auto z-50">
                        <div className="px-3 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-800">
                          Miembros del Equipo
                        </div>
                        {allowedTeamMembers.filter(m => {
                          const searchStr = mentionFilter.toLowerCase();
                          return m.name.toLowerCase().includes(searchStr) ||
                                 (m.email && m.email.toLowerCase().includes(searchStr));
                        }).map((member) => (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => insertMention(member)}
                            className="w-full text-left px-3 py-2 text-xs text-white hover:bg-blue-600 transition-colors flex items-center gap-2"
                          >
                            <span className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center font-bold text-[9px]">
                              {member.name?.substring(0, 2).toUpperCase()}
                            </span>
                            {member.name} ({member.role})
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2 items-center">
                      <RoleTextarea
                        ref={inputRef}
                        value={newNote}
                        onChange={handleNoteChange}
                        onPaste={handlePaste}
                        onKeyDown={handleKeyDown}
                        placeholder="Escribir nota o bitácora... (Ctrl+V para imágenes, Shift+Enter para nueva línea)"
                        className="flex-1 bg-white border border-[#DCE4EB]/50 rounded-lg py-2 px-3 text-xs text-[#191c1e] outline-none focus:ring-1 focus:ring-[#8C6A22] resize-none h-16 scrollbar-thin"
                        disabled={isUploadingNote}
                      />
                      <button
                        type="submit"
                        disabled={(!newNote.trim() && pastedImages.length === 0) || isUploadingNote}
                        className="btn-gold-3d p-2 bg-[#8C6A22] text-white rounded-lg hover:bg-[#664A14] transition-colors disabled:opacity-50 shrink-0"
                      >
                        <Send className={`w-3.5 h-3.5 ${isUploadingNote ? 'animate-pulse' : ''}`} />
                      </button>
                    </div>
                    {pastedImages.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DCE4EB]/20">
                        {pastedImages.map((file, idx) => (
                          <div key={idx} className="relative group w-14 h-14 rounded-lg border border-[#DCE4EB]/50 bg-white overflow-hidden">
                            <img
                              src={URL.createObjectURL(file)}
                              alt={`Pasted ${idx}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removePastedImage(idx)}
                              className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </form>

                  {/* Chronological Timeline feed */}
                  <div className={`space-y-4 max-h-[380px] overflow-y-auto pr-1 ${isAdminInsuranceView ? "admin-insurance-timeline-feed" : ""}`}>
                    {caseNotes === null ? (
                      <p role={documentsError ? "alert" : "status"}>{documentsError || "Cargando historial del caso…"}</p>
                    ) : selectedLead.timeline.length === 0 ? (
                      <p className="text-xs text-[#566A7E] text-center py-6 font-medium">No hay eventos ni notas registradas.</p>
                    ) : (
                      selectedLead.timeline.map((ev) => (
                        <div key={ev.id} className={`claim-timeline-entry p-3.5 bg-[#F4F6F8] border border-[#DCE4EB]/20 rounded-xl flex items-start gap-3 ${isAdminInsuranceView ? "admin-insurance-timeline-entry" : ""}`}>
                          <div className="w-6 h-6 rounded-full bg-slate-200 text-[#102A46] font-bold text-[9px] flex items-center justify-center shrink-0 border mt-0.5">
                            {(ev.author || ev.title || "?").charAt(0).toUpperCase()}
                          </div>
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center justify-between">
                              <span className="font-sans text-xs font-bold text-[#102A46]">{ev.type === "note" ? (ev.author || ev.title) : ev.title}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-[9px] text-[#566A7E]">{formatTimelineDate(ev)}</span>
                                {onDeleteTimelineEvent && ev.type !== "status_change" && (ev.type === "note" || ev.id.startsWith("timeline-")) && (
                                  <button
                                    onClick={() => {
                                      if (confirm("¿Seguro que deseas eliminar este comentario?")) {
                                        onDeleteTimelineEvent(selectedLead.id, ev.id);
                                      }
                                    }}
                                    className="text-red-500 hover:text-red-700 transition-colors p-0.5 rounded"
                                    title="Eliminar comentario"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            {ev.author && ev.type !== "note" && <p className="text-[11px] font-medium text-[#566A7E]">{ev.author}</p>}
                            <p className="font-sans text-xs text-[#45464d] leading-relaxed whitespace-pre-wrap">{ev.content}</p>

                            {ev.duration && (
                              <span className="inline-block px-1.5 py-0.5 bg-white text-[#566A7E] text-[9px] rounded font-medium border border-[#DCE4EB]/20">Duración: {ev.duration}</span>
                            )}

                            {ev.photos && ev.photos.length > 0 && (
                              <div className="flex gap-2 mt-2">
                                {ev.photos.map((ph, idx) => (
                                  <div key={idx} className="relative group overflow-hidden rounded-lg w-16 h-16 border border-[#DCE4EB]/30 bg-slate-100">
                                    <CasePhoto reference={ph} alt={`Foto de inspección ${idx + 1}`} />
                                  </div>
                                ))}
                                <div className="w-16 h-16 rounded-lg bg-[#E6ECF1] border border-dashed border-[#DCE4EB] flex items-center justify-center text-[#566A7E] text-xs font-bold shrink-0 cursor-pointer hover:bg-slate-100 transition-colors">
                                  +1
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                </div>
              )}



              {activeTab === "documents" && (
                <div className="claim-document-panel space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`claim-document-upload flex items-center justify-between p-3.5 bg-[#E6ECF1]/50 border border-[#DCE4EB]/30 border-dashed rounded-xl cursor-pointer transition-all text-center ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-100'}`}
                  >
                    <RoleInput
                      type="file"
                      multiple
                      className="hidden"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      disabled={isUploading}
                    />
                    <div className="claim-document-upload-copy mx-auto flex flex-col items-center">
                      <span className="claim-document-upload-icon"><Upload className={`w-5 h-5 text-[#664A14] ${isUploading ? 'animate-bounce' : ''}`} /></span>
                      <span className="text-xs text-[#191c1e] font-semibold">
                        {isUploading ? "Subiendo archivo(s)..." : "Subir Archivo o Reporte Aéreo (EagleView)"}
                      </span>
                      <span className="text-[10px] text-[#566A7E]">Arrastra aquí o haz clic para examinar</span>
                    </div>
                  </div>

                  <div className="claim-document-list space-y-2">
                    {documentsLoading ? <p role="status" className="p-4 text-sm text-slate-500">Cargando documentos del caso…</p> : documentsError ? <p role="alert" className="p-4 text-sm text-red-700">{documentsError}</p> : selectedLead.documents.length === 0 ? (
                      <div className="claim-document-empty"><FileText className="w-5 h-5" /><p>No hay documentos cargados en el expediente.</p></div>
                    ) : (
                      selectedLead.documents.map((doc) => (
                        <div key={doc.id} onClick={() => void handleOpenFile(doc)} className="claim-document-item p-3 bg-white border border-[#DCE4EB]/30 rounded-xl flex items-center justify-between hover:bg-[#F4F6F8] transition-all cursor-pointer">
                          <div className="claim-document-details flex items-center gap-2.5">
                            <div className="claim-document-icon w-8 h-8 rounded bg-[#f2f4f6] text-[#664A14] flex items-center justify-center font-bold text-xs shrink-0 border">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="claim-document-name space-y-0.5">
                              <button type="button" onClick={e => { e.stopPropagation(); void handleOpenFile(doc); }} className="text-left text-xs font-bold text-[#191c1e] block truncate max-w-[200px] hover:text-[#664A14] transition-colors">{doc.name}</button>
                              <span className="text-[10px] text-[#566A7E] font-medium block">{doc.size} • {doc.category}</span>
                            </div>
                          </div>
                          <div className="claim-document-actions flex items-center gap-3">
                            <button onClick={(e) => handleDownloadFile(e, doc)} className="claim-document-download text-xs text-[#664A14] font-bold hover:underline">Descargar</button>
                            {onDeleteDocument && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (confirm("¿Seguro que deseas eliminar este archivo de forma permanente?")) {
                                    onDeleteDocument(selectedLead.id, doc.id, doc.filePath);
                                  }
                                }}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                title="Eliminar archivo"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {isAdminInsuranceView && activeTab === "finances" && selectedLead && (
                <AdminCaseFinanceValues key={selectedLead.id} claim={selectedLead} />
              )}

              {userRole === "contractor" && activeTab === "finances" && selectedLead && (
                <ClaimFinancialModule key={`${selectedLead.id}:${selectedLead.organizationId || activeOrganizationId}`} claimId={selectedLead.id} organizationId={selectedLead.organizationId || activeOrganizationId} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Express Directory Modal for fast copy / insert */}
      {showExpressDirectoryModal && (
        <RoleModal title={showExpressDirectoryModal || "Directorio de aseguradoras"} onClose={() => setShowExpressDirectoryModal(null)} busy={false} wide={false} outerProps={{"className": "fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in select-none"}} contentProps={{"className": "bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200"}}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#102A46] text-[#8C6A22] flex items-center justify-center font-bold text-xs">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#102A46]">{showExpressDirectoryModal}</h3>
                  <p className="text-[10px] text-slate-400">Directorio rápido de contactos conocidos</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExpressDirectoryModal(null)}
                aria-label="Cerrar directorio"
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                <RoleCloseIcon />
              </button>
            </div>

            {(() => {
              const info = getKnownContactsForInsurance(showExpressDirectoryModal, leads);
              return (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Correos de Reclamos Disponibles:
                    </span>
                    {info.emails.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No hay correos registrados para esta aseguradora.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {info.emails.map(email => (
                          <div key={email} className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-slate-800 truncate">{email}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingLead) setEditInsuranceEmail1(email);
                                  else setInsEmail1(email);
                                  setShowExpressDirectoryModal(null);
                                }}
                                className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold rounded-lg transition-colors"
                              >
                                Usar como Correo 1
                              </button>
                              {isEditingLead && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditInsuranceEmail2(email);
                                    setShowExpressDirectoryModal(null);
                                  }}
                                  className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold rounded-lg transition-colors"
                                >
                                  Correo 2
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                      Teléfonos Disponibles:
                    </span>
                    {info.phones.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No hay teléfonos registrados para esta aseguradora.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {info.phones.map(phone => (
                          <div key={phone} className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                            <span className="font-mono text-xs text-slate-800">{phone}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingLead) setEditInsurancePhone1(phone);
                                  else setInsPhone1(phone);
                                  setShowExpressDirectoryModal(null);
                                }}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded-lg transition-colors"
                              >
                                Usar Teléfono 1
                              </button>
                              {isEditingLead && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditInsurancePhone2(phone);
                                    setShowExpressDirectoryModal(null);
                                  }}
                                  className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold rounded-lg transition-colors"
                                >
                                  Teléfono 2
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowExpressDirectoryModal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                Cerrar
              </button>
            </div>
          </RoleModal>
      )}
    </div>
  );
}
