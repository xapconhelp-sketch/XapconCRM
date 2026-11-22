import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import { RoleSectionIcon } from "./contractor/DesignSystem";
import { RoleModal } from "./contractor/DesignSystem";
import { RoleInput, RoleSelect, RoleTextarea } from "./contractor/DesignSystem";
import React, { useState, useEffect, useRef } from "react";
import { Estimate, EstimateStatus, EstimateTrade, Lead } from "../types";
import { useAuth } from "../contexts/AuthContext";
import logoXapcon from "../assets/optimized/logo-xapcon.webp";
import RetailScopeEditor from "./contractor/RetailScopeEditor";
import { estimateTradeLabels, estimateTrades } from "../lib/estimateTrades";
import { amount, buildRetailEstimate, decimalInput, initialRetailDraft, priceRetailDraft, readRetailDraft, retailDraftKey,
  type PendingRetailDraft, type ProjectAdjustments, type RetailEstimateDraft } from "../lib/retailEstimateDraft";
import { retailDefaults } from '../lib/retailPricing.js';
import {
  FileSignature,
  Trash2,
  Plus,
  CheckCircle2,
  FileText,
  Users,
  Download,
  Mail,
  ShieldCheck,
  X,
  FileCheck2
} from "lucide-react";

const DEFAULT_TERMS_TEXT = "ALL WORK WILL BE COMPLETED IN FULL IN ACCORDANCE WITH THE QUOTE APPROVED BY THE CLIENT. The materials specified in the client’s approved estimate will be used, employing installation methods that comply with current Arkansas building codes, IRC and IBC standards, the manufacturer’s installation guidelines, and industry best practices.";
const newEstimatePricing = retailDefaults({ retail_tax_rate: 0 });
const screenMoney = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface EstimatorViewProps {
  leads: Lead[];
  editLeadId?: string;
  onReturnToProfile?: () => void;
  onUpdateLeadEstimate: (leadId: string, expectedRevision: string | null, estimate: Estimate) => Promise<Estimate>;
  onAddLead: (lead: Omit<Lead, "id" | "timeline" | "documents" | "tasks" | "createdAt">) => Promise<{ id: string; revision?: string }>;
  onDeleteLead?: (leadId: string) => Promise<void>;
}

function TradePicker({ value, onChange, disabled }: {
  value: EstimateTrade[];
  onChange: (trades: EstimateTrade[]) => void;
  disabled?: boolean;
}) {
  return <fieldset disabled={disabled}>
    <legend className="text-sm font-semibold text-slate-900">Tipos de trabajo</legend>
    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {estimateTrades.map(trade => {
        const checked = value.includes(trade);
        return <label key={trade} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ${checked ? "border-[#102A46] bg-[#102A46] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
          <input type="checkbox" checked={checked} className="size-4 shrink-0 accent-[#8C6A22]"
            onChange={() => onChange(checked ? value.filter(item => item !== trade) : [...value, trade])} />
          {estimateTradeLabels[trade]}
        </label>;
      })}
    </div>
  </fieldset>;
}

export default function EstimatorView({
  leads,
  editLeadId,
  onReturnToProfile,
  onUpdateLeadEstimate,
  onAddLead,
  onDeleteLead
}: EstimatorViewProps) {
  const { profile, activeOrganization, user } = useAuth();
  const userRole = profile?.role === 'super_admin' ? 'admin' : 'contractor';
  const pdfPrimaryColor = activeOrganization?.brand_primary_color || "#102A46";
  const pdfAccentColor = activeOrganization?.brand_accent_color || "#8C6A22";
  const pdfUsesOrganizationBranding = userRole === "contractor" || Boolean(activeOrganization);
  const pdfCompanyLogo = activeOrganization?.logo_url || (userRole === "contractor" ? profile?.avatar_url : undefined);
  const pdfCompanyName = activeOrganization?.company_name || activeOrganization?.name || (userRole === "contractor" ? profile?.full_name : "Xapcon Group") || "Roofing Contractor";

  // Master-Detail State
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [isAddingLead, setIsAddingLead] = useState(false);

  // New Lead Form State
  const [newLeadName, setNewLeadName] = useState("");
  const [newLeadAddress, setNewLeadAddress] = useState("");
  const [newLeadPhone, setNewLeadPhone] = useState("");
  const [newLeadEmail, setNewLeadEmail] = useState("");
  const [newTrades, setNewTrades] = useState<EstimateTrade[]>([]);
  const [creatingEstimate, setCreatingEstimate] = useState(false);
  const [createError, setCreateError] = useState("");
  const [scopeDraft, setScopeDraft] = useState<EstimateTrade[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, PendingRetailDraft | null>>({});
  const [localDraftPreview, setLocalDraftPreview] = useState<string>();
  const [saveFeedback, setSaveFeedback] = useState<{ key: string; error?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [storageWarning, setStorageWarning] = useState(false);

  // Feedback for estimate actions.
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Sync selected lead when leads list changes
  useEffect(() => {
    if (leads.length > 0 && !selectedLeadId) {
      setSelectedLeadId(leads[0].id);
    }
  }, [leads, selectedLeadId]);

  const selectedLead = editLeadId
    ? leads.find(lead => lead.id === editLeadId)
    : leads.find(lead => lead.id === selectedLeadId) ?? leads[0];

  // Initialize a default estimate if selected lead doesn't have one
  const savedEstimate: Estimate = selectedLead?.estimate || {
    id: `EST-${selectedLead?.id.slice(0, 5).toUpperCase() || "NEW"}`,
    leadId: selectedLead?.id || "",
    clientName: selectedLead?.name || "",
    address: selectedLead?.address || "",
    clientPhone: selectedLead?.phone || "",
    clientEmail: selectedLead?.email || "",
    status: "Draft",
    items: [],
    subtotalMaterials: 0,
    subtotalLabor: 0,
    ...newEstimatePricing,
    profitMargin: 0
  };
  const accountId = user?.id ?? "";
  const organizationId = activeOrganization?.id ?? selectedLead?.organizationId ?? "";
  const draftKey = accountId && selectedLead ? retailDraftKey(accountId, organizationId, selectedLead.id) : "";
  const pending = Object.hasOwn(drafts, draftKey) ? drafts[draftKey] : readRetailDraft(draftKey);
  const savedRevision = savedEstimate.retailRevision ?? null;
  const conflictingDraft = Boolean(pending && pending.baseRevision !== savedRevision && pending.revision !== savedRevision);
  const viewingSavedVersion = Boolean(editLeadId && conflictingDraft && localDraftPreview !== draftKey);
  const draft = (!viewingSavedVersion && pending?.draft) || initialRetailDraft(savedEstimate);
  const { incomplete } = priceRetailDraft(draft);
  const activeEstimate = { ...buildRetailEstimate(savedEstimate, draft), ...draft.details };
  const activeTrades = draft.trades;
  const feedback = saveFeedback?.key === draftKey ? saveFeedback : null;

  const storeDraft = (entry: PendingRetailDraft, key = draftKey) => {
    if (!key) return;
    setDrafts(current => ({ ...current, [key]: entry }));
    try {
      localStorage.setItem(key, JSON.stringify(entry));
      setStorageWarning(false);
    } catch {
      setStorageWarning(true);
    }
  };
  const saveDraft = (next: RetailEstimateDraft) => {
    setSaveFeedback(null);
    storeDraft({ draft: next, baseRevision: pending ? pending.baseRevision : savedRevision, revision: crypto.randomUUID() });
  };

  const persistDraft = async (status?: EstimateStatus, replace = false) => {
    if (!draftKey || !selectedLead || saveLock.current) return false;
    if (conflictingDraft && !replace) return false;
    const next = status === undefined ? draft : { ...draft, status };
    if ((next.status ?? savedEstimate.status) === "Approved" && incomplete > 0) {
      setSaveFeedback({ key: draftKey, error: "Completa las partidas o cambia el estado a Borrador antes de guardar." });
      return false;
    }
    const sameDraft = status === undefined || status === draft.status;
    const alreadySaved = Boolean(pending?.revision && pending.revision === savedRevision);
    const entry = {
      draft: next,
      baseRevision: replace || alreadySaved ? savedRevision : pending ? pending.baseRevision : savedRevision,
      revision: sameDraft && !replace && pending?.revision ? pending.revision : crypto.randomUUID(),
    };
    saveLock.current = true;
    setSaving(true);
    setSaveFeedback(null);
    storeDraft(entry);
    try {
      await onUpdateLeadEstimate(selectedLead.id, entry.baseRevision, {
        ...buildRetailEstimate({ ...savedEstimate, leadId: selectedLead.id }, next),
        retailRevision: entry.revision,
      });
      setDrafts(current => current[draftKey]?.revision === entry.revision ? { ...current, [draftKey]: null } : current);
      try {
        if (readRetailDraft(draftKey)?.revision === entry.revision) localStorage.removeItem(draftKey);
      } catch { /* The database copy has already been confirmed. */ }
      setSaveFeedback({ key: draftKey });
      onReturnToProfile?.();
      return true;
    } catch (error) {
      setSaveFeedback({ key: draftKey, error: error instanceof Error ? error.message : "No se pudo guardar la cotización." });
      return false;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const saveScope = () => {
    if (!scopeDraft?.length) return;
    saveDraft({ ...draft, trades: scopeDraft });
    setScopeDraft(null);
  };

  const updateAdjustment = (key: keyof ProjectAdjustments, raw: string) => {
    if (!decimalInput(raw)) return;
    const value = amount(raw);
    if (raw !== "." && raw !== "," && (!Number.isFinite(value) || value > (key === "permitAmount" ? Number.MAX_SAFE_INTEGER / 100 : 100))) return;
    saveDraft({ ...draft, adjustments: { ...draft.adjustments, [key]: raw } });
  };

  const adjustmentRow = (key: keyof ProjectAdjustments, label: string, value: string, subtotal: number) => (
    <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_minmax(4.5rem,auto)] items-center gap-2">
      <label htmlFor={`estimate-${key}`} className="text-zinc-700">
        {label}<span className="sr-only">{key === "permitAmount" ? ", monto fijo" : ", porcentaje"}</span>
      </label>
      <div className="flex items-center gap-1.5">
        <RoleInput id={`estimate-${key}`} value={value} inputMode="decimal"
          onChange={event => updateAdjustment(key, event.target.value)}
          className="w-full min-w-0 rounded-md border border-zinc-300 px-2 py-1.5 text-right text-xs tabular-nums" />
        <span aria-hidden="true">{key === "permitAmount" ? "$" : "%"}</span>
      </div>
      <span className="text-right font-semibold tabular-nums">${screenMoney.format(subtotal)}</span>
    </div>
  );

  const handleUpdateHomeownerDetails = (field: "clientName" | "address" | "clientPhone" | "clientEmail", value: string) => {
    saveDraft({ ...draft, details: { ...draft.details, [field]: value } });
  };

  const handleUpdateStatus = (status: EstimateStatus) => {
    if (status === "Approved" && incomplete > 0) return;
    saveDraft({ ...draft, status });
  };

  const handleUpdateTermsText = (value: string) => {
    saveDraft({ ...draft, details: { ...draft.details, termsAndCommitment: value } });
  };

  // Submit new lead
  const handleCreateLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim() || !newTrades.length || creatingEstimate) return;

    setCreatingEstimate(true);
    setCreateError("");
    try {
      const initialDraft: RetailEstimateDraft = { trades: newTrades, rows: {}, warranty: "", status: "Draft" };
      const revision = crypto.randomUUID();
      const result = await onAddLead({
        name: newLeadName.trim(),
        status: "Nuevo",
        address: newLeadAddress.trim(),
        phone: newLeadPhone.trim(),
        email: newLeadEmail.trim(),
        propertyType: "Residential - Single Family",
        sqft: 2000,
        insuranceProvider: "",
        claimNumber: "",
        adjusterName: "N/A",
        assignedRep: profile?.full_name || "Por asignar",
        estimate: {
          id: "",
          leadId: "",
          clientName: newLeadName.trim(),
          address: newLeadAddress.trim(),
          clientPhone: newLeadPhone.trim(),
          clientEmail: newLeadEmail.trim(),
          status: "Draft",
          trades: newTrades,
          retailDraft: initialDraft,
          retailRevision: revision,
          items: [],
          subtotalMaterials: 0,
          subtotalLabor: 0,
          ...newEstimatePricing,
        },
        assignedRepAvatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuCOMn-jxxsxze-KxE7RjITjibnMpECd9pRZt1yZyyDI5eazYLGRCAFWs9B1gPugfJKxBDA-yro9u2C0jFV-hNcuCsA2C5HKO4x0IDFsMjuyEEdVA779oxdqiVl1wcSGhBwJAFEY6SMnvjhwRmD-MgiRxcXe5-EEND8x0mJLrnlHXmvXrCH8fuMGbKw-yA8vlL8HA10YP-v5XdlZ1J1tU5QaON6ngK6M9bPDxJzwpKF5OBqDCEKUTYULl2f224zGtFpozg6XEPqYAUC"
      });
      if (result.revision !== revision && accountId) {
        storeDraft({ draft: initialDraft, baseRevision: result.revision ?? null, revision },
          retailDraftKey(accountId, organizationId, result.id));
      }
      setSelectedLeadId(result.id);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "No se pudo guardar la cotización.");
      return;
    } finally {
      setCreatingEstimate(false);
    }

    setNewLeadName("");
    setNewLeadAddress("");
    setNewLeadPhone("");
    setNewLeadEmail("");
    setNewTrades([]);
    setScopeDraft(null);
    setIsAddingLead(false);

    setToastMessage("¡Nueva cotización retail creada!");
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // Print PDF Trigger
  const handlePrint = () => {
    if (!pending && incomplete === 0) window.print();
  };

  return (
    <div className="retail-estimator flex min-w-0 flex-col">

      <style>{`


        @media print {
          /* Reset screen-only styles */
          body * {
            visibility: hidden;
          }
          #print-area, #print-area * {
            visibility: visible;
          }

          /* Reset parent structures to prevent shifts, margins, and cut-off content on print */
          body,
          #root,
          main,
          .min-h-screen,
          .crm-content,
          .retail-estimator,
          .estimator-workbench,
          .estimator-editor {
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            position: static !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: none !important;
            background: transparent !important;
          }

          #print-area {
            position: relative !important;
            width: 100% !important;
            padding: 0px !important;
            margin: 0px !important;
            background: white !important;
            color: #1e293b !important;
            font-family: 'Inter Variable', system-ui, -apple-system, sans-serif !important;
            font-size: 11px !important;
            line-height: 1.6 !important;
          }

          /* Page setup - Letters size */
          @page {
            size: letter;
            margin: 1.8cm 1.5cm;
          }

          .no-print {
            display: none !important;
          }

          /* Clean typography */
          h1, h2, h3, h4 {
            font-family: 'Plus Jakarta Sans Variable', system-ui, -apple-system, sans-serif !important;
            color: #102A46 !important;
          }

          /* Homeowner card columns layout (4 columns on print) */
          #print-area .lg\:grid-cols-4 {
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            gap: 16px !important;
          }

          #print-area label {
            color: #53677B !important;
            font-weight: 700 !important;
            text-transform: uppercase !important;
            font-size: 8px !important;
            letter-spacing: 0.05em !important;
            margin-bottom: 4px !important;
            display: block !important;
            font-family: 'Plus Jakarta Sans Variable', sans-serif !important;
          }

          #print-area input {
            background: transparent !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            color: #102A46 !important;
            font-weight: 600 !important;
            font-size: 11px !important;
            width: 100% !important;
          }

          /* Table styling - modern, borderless rows with bottom borders */
          #print-area table {
            width: 100% !important;
            border-collapse: collapse !important;
            margin-top: 24px !important;
            margin-bottom: 24px !important;
            font-size: 10px !important;
          }

          #print-area th, #print-area td {
            border: none !important;
            border-bottom: 1px solid #E2E8F0 !important;
            padding: 10px 12px !important;
            text-align: left !important;
          }

          #print-area th {
            background-color: #102A46 !important;
            color: #FFFFFF !important;
            font-weight: 700 !important;
            text-transform: uppercase !important;
            font-size: 8px !important;
            letter-spacing: 0.08em !important;
            font-family: 'Plus Jakarta Sans Variable', sans-serif !important;
            border-bottom: none !important;
            padding: 10px 12px !important;
          }

          #print-area th:first-child {
            border-top-left-radius: 8px !important;
            border-bottom-left-radius: 8px !important;
          }

          #print-area th:last-child {
            border-top-right-radius: 8px !important;
            border-bottom-right-radius: 8px !important;
          }

          #print-area tr:last-child td {
            border-bottom: none !important;
          }

          /* Table row break management */
          #print-area tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          #print-area thead {
            display: table-header-group !important;
          }

          #print-area .border-t {
            border-color: #E2E8F0 !important;
          }

          #print-area .text-right {
            text-align: right !important;
          }

          /* Signature blocks (2 columns, avoid breaking) */
          #print-area .print\:grid {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 40px !important;
            margin-top: 40px !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          #print-area .border-b {
            border-bottom: 1px solid #CBD5E1 !important;
          }

          @page {
            size: letter;
            margin: 14mm 15mm 16mm;
          }

          #print-area > :not(.pdf-document) {
            display: none !important;
          }

          #print-area .pdf-document {
            display: block !important;
            color: #25364a !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 9pt !important;
            line-height: 1.45 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .pdf-document * {
            box-sizing: border-box;
          }

          #print-area .pdf-header {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 22px;
            padding: 19px 20px;
            background: #ffffff !important;
            color: #102A46 !important;
            border: 1px solid #e0e7ec;
            border-top: 3px solid var(--pdf-primary, #102A46);
            border-bottom: 2px solid var(--pdf-accent, #8C6A22);
            border-radius: 9px;
            page-break-inside: avoid;
          }

          .pdf-brand { display: flex; flex: 1 1 auto; align-items: center; gap: 14px; min-width: 0; }
          .pdf-logo-frame { display: flex; width: 164px; height: 77px; flex: 0 0 164px; align-items: center; justify-content: center; overflow: hidden; border: 1px solid #e5eaee; border-radius: 9px; background: #ffffff !important; }
          .pdf-logo { display: block; width: 100%; height: 100%; max-width: none; max-height: none; object-fit: contain; padding: 0; border: 0; border-radius: 0; background: transparent !important; }
          #print-area .pdf-logo-placeholder { width: 72px; height: 64px; flex: 0 0 72px; color: var(--pdf-primary, #102A46) !important; background: #f7f9fa !important; font-weight: 700; }
          #print-area .pdf-brand-name { margin: 0; color: var(--pdf-primary, #102A46) !important; font-size: 17pt; line-height: 1.15; font-weight: 750; letter-spacing: -.02em; }
          #print-area .pdf-brand-meta { max-width: 330px; margin-top: 6px; color: #657583 !important; font-size: 7.5pt; line-height: 1.5; }
          #print-area .pdf-doc-label { display: inline-flex; align-items: center; gap: 6px; color: var(--pdf-primary, #102A46) !important; font-size: 6.5pt; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; }
          #print-area .pdf-doc-label::before { content: ""; display: inline-block; width: 14px; height: 2px; border-radius: 2px; background: var(--pdf-accent, #8C6A22); }
          #print-area .pdf-doc-title { margin: 5px 0 0; color: var(--pdf-primary, #102A46) !important; font-size: 19pt; line-height: 1.1; font-weight: 750; letter-spacing: -.02em; }
          .pdf-doc-meta { min-width: 190px; flex-shrink: 0; padding: 10px 13px; border-left: 2px solid var(--pdf-accent, #8C6A22); border-radius: 0 7px 7px 0; background: #F4F6F8 !important; background: color-mix(in srgb, var(--pdf-primary, #102A46) 5%, #ffffff) !important; text-align: left; }
          .pdf-ref-label { margin-top: 9px; color: #71808c !important; font-size: 6.5pt; text-transform: uppercase; letter-spacing: .12em; }
          .pdf-ref-value { color: var(--pdf-primary, #102A46) !important; font-family: Consolas, monospace; font-size: 9.5pt; font-weight: 700; }
          .pdf-status { display: inline-block; margin-top: 7px; border: 1px solid #d6dfe5; border-radius: 999px; padding: 3px 8px; color: var(--pdf-primary, #102A46) !important; background: #fff !important; font-size: 6.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; }
          .pdf-section { margin-top: 22px; page-break-inside: avoid; }
          .pdf-section-title { display: flex; align-items: center; gap: 9px; margin: 0 0 10px; color: var(--pdf-primary, #102A46) !important; font-size: 9pt; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
          .pdf-section-title::before { content: ""; display: inline-block; width: 3px; height: 14px; background: var(--pdf-accent, #8C6A22); }
          .pdf-client-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(58px, auto); gap: 8px; min-width: 0; border: 0; }
          .pdf-client-cell { display: flex; min-width: 0; min-height: 58px; flex-direction: column; justify-content: center; padding: 10px 12px; border: 1px solid #e0e7ec; border-left: 2px solid var(--pdf-accent, #8C6A22); border-radius: 7px; background: #f8fafb !important; }
          .pdf-field-label { display: block; min-width: 0; margin-bottom: 5px; color: #53677B !important; font-size: 6.5pt; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
          .pdf-field-value { display: block; min-width: 0; max-width: 100%; color: #102A46 !important; font-size: 9pt; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; word-break: break-word; white-space: normal !important; }
          #print-area .pdf-table { width: 100% !important; margin: 0 !important; border-collapse: collapse; table-layout: fixed; }
          #print-area .pdf-table th { padding: 9px 8px !important; background: #e9eef1 !important; color: #405367 !important; border-bottom: 1px solid #cbd5dc !important; font-size: 6.5pt !important; letter-spacing: .08em; text-transform: uppercase; }
          #print-area .pdf-table td { padding: 9px 8px !important; border-bottom: 1px solid #e3e8eb !important; color: #25364a !important; font-size: 8pt; vertical-align: top; }
          #print-area .pdf-table tr { page-break-inside: avoid !important; break-inside: avoid !important; }
          .pdf-table .pdf-col-desc { width: 48%; }
          .pdf-table .pdf-col-type { width: 14%; }
          .pdf-table .pdf-col-qty { width: 10%; }
          .pdf-table .pdf-col-unit { width: 9%; }
          .pdf-table .pdf-col-price { width: 10%; }
          .pdf-table .pdf-col-total { width: 9%; }
          .pdf-table .pdf-right { text-align: right !important; }
          .pdf-table .pdf-center { text-align: center !important; }
          .pdf-category { color: #53677B !important; font-size: 7pt !important; text-transform: capitalize; }
          .pdf-empty { padding: 20px !important; color: #596D80 !important; text-align: center !important; font-style: italic; }
          .pdf-bottom-grid { display: grid; grid-template-columns: 1.15fr .85fr; gap: 24px; align-items: start; }
          .pdf-note { padding: 12px 14px; border-left: 2px solid #8C6A22; background: #F4F6F8 !important; color: #465D70 !important; font-size: 8pt; }
          .pdf-totals { border: 1px solid #d7e0e6; }
          .pdf-total-row { display: flex; justify-content: space-between; gap: 16px; padding: 8px 11px; border-bottom: 1px solid #e3e8eb; color: #465D70 !important; font-size: 8pt; }
          .pdf-total-row strong { color: #102A46 !important; font-family: Consolas, monospace; font-size: 8pt; }
          .pdf-grand-total { padding: 12px 11px; background: var(--pdf-primary, #102A46) !important; color: white !important; }
          .pdf-grand-total span, .pdf-grand-total strong { color: white !important; }
          .pdf-grand-total strong { font-size: 14pt; }
          .pdf-subsection-label { margin: 12px 0 5px; color: #53677B !important; font-size: 6.5pt; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
          .pdf-terms { color: #465D70 !important; font-size: 8pt; white-space: pre-wrap; }
          .pdf-signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 44px; margin-top: 36px; page-break-inside: avoid; }
          .pdf-signature-line { height: 34px; border-bottom: 1px solid #82909b; }
          .pdf-signature-label { margin-top: 7px; color: #465D70 !important; font-size: 7pt; }
          .pdf-footer { margin-top: 24px; padding-top: 8px; border-top: 1px solid #d7e0e6; color: #82909b !important; font-size: 6.5pt; display: flex; justify-content: space-between; }
        }
      `}</style>

      <div className="estimator-workbench flex min-w-0 flex-1 flex-col">
        {!selectedLead ? (
          <div className="no-print flex-1 flex flex-col items-center justify-center p-8 text-center select-none">
            <div className="w-16 h-16 rounded-full bg-yellow-50 flex items-center justify-center text-[#664A14] mb-4">
              <FileSignature className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-bold text-[#102A46]">{editLeadId ? "Cotización no disponible" : "Sin Estimados Retail"}</h2>
            {!editLeadId && <p className="text-xs text-[#566A7E] mt-1 max-w-sm font-medium">Comienza registrando tu primera cotización de venta directa en el sistema.</p>}
            <button
              onClick={editLeadId ? onReturnToProfile : () => setIsAddingLead(true)}
              className="mt-4 px-4 py-2 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs rounded-xl shadow-sm transition-transform active:scale-95 btn-gold-3d"
            >
              {editLeadId ? "Volver al perfil" : "Crear Cotización Retail"}
            </button>
          </div>
        ) : (
          <div className="estimator-editor flex-1 space-y-6 p-4 sm:p-6">

            {/* Header / Actions */}
            <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE4EB]/30 pb-4">
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <h1 className="font-sans text-[26px] font-bold text-[#102A46] tracking-tight"><RoleSectionIcon name="estimate" />Estimado</h1>
                {!editLeadId && leads.length > 1 && (
                  <RoleSelect aria-label="Cambiar cotización" value={selectedLead.id}
                    disabled={saving}
                    onChange={event => {
                      setSelectedLeadId(event.target.value);
                      setScopeDraft(null);
                    }}
                    className="w-full max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm sm:w-60">
                    {leads.map(lead => <option key={lead.id} value={lead.id}>
                      {lead.name}{lead.address ? ` · ${lead.address}` : ""}
                    </option>)}
                  </RoleSelect>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={saving} onClick={editLeadId ? onReturnToProfile : () => setIsAddingLead(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-[#DCE4EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#45464d] shadow-sm hover:bg-slate-100">
                  {editLeadId ? "Volver al perfil" : <><Plus className="size-4" /> Nueva cotización</>}
                </button>
                <button type="button" onClick={() => void persistDraft()}
                  disabled={saving || conflictingDraft || (!pending && Boolean(savedRevision))}
                  className="rounded-lg border border-[#DCE4EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#45464d] shadow-sm hover:bg-slate-100 disabled:opacity-50">
                  {saving ? "Guardando…" : "Guardar cotización"}
                </button>
                <button
                  onClick={handlePrint}
                  disabled={saving || Boolean(pending) || incomplete > 0}
                  className="px-3 py-1.5 bg-white border border-[#DCE4EB] hover:bg-slate-100 text-[#45464d] text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                  title={incomplete > 0 ? "Completa las partidas incluidas para guardar el PDF" : pending ? "Guarda los cambios antes de descargar el PDF" : "Descargar versión PDF"}
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar PDF
                </button>
                <button
                  disabled
                  className="px-3 py-1.5 bg-white border border-[#DCE4EB] hover:bg-slate-100 text-[#45464d] text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                  title="El envío automático requiere configurar un proveedor de correo. Descarga el PDF para compartirlo."
                >
                  <Mail className="w-3.5 h-3.5" />
                  Correo sin configurar
                </button>
                <button
                  onClick={() => void persistDraft("Approved")}
                  disabled={saving || conflictingDraft || incomplete > 0}
                  className={`px-3 py-1.5 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs rounded-lg transition-colors flex items-center gap-1 shadow-sm btn-gold-3d`}
                >
                  Aprobar Estimado
                </button>
                {!editLeadId && onDeleteLead && <button type="button" aria-label="Eliminar cotización" title="Eliminar cotización"
                  disabled={creatingEstimate || saving}
                  onClick={() => {
                    if (confirm(`¿Estás seguro de que deseas eliminar la cotización de ${selectedLead.name}?`)) {
                      setScopeDraft(null);
                      void onDeleteLead(selectedLead.id).catch((error: unknown) => {
                        alert(error instanceof Error ? error.message : "No se pudo eliminar la cotización.");
                      });
                    }
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-50">
                  <Trash2 className="size-4" />
                </button>}
              </div>
            </div>

            {(pending || feedback || saving) && <div className="no-print flex flex-wrap items-center gap-3 text-sm" role="status">
              <p className={feedback?.error || conflictingDraft ? "text-amber-800" : "text-zinc-600"}>
                {saving ? "Guardando en Supabase…" : conflictingDraft
                  ? "Hay una versión más reciente en Supabase. Tus cambios siguen en este navegador."
                  : feedback?.error || (pending ? "Cambios pendientes de guardar." : "Cotización guardada.")}
              </p>
              {conflictingDraft && !saving && <>
                {editLeadId && <button type="button" className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold"
                  onClick={() => setLocalDraftPreview(viewingSavedVersion ? draftKey : undefined)}>
                  {viewingSavedVersion ? "Ver borrador local" : "Ver cotización guardada"}
                </button>}
                {viewingSavedVersion && <button type="button" className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold"
                  onClick={() => {
                    if (!confirm("¿Descartar el borrador de este navegador y editar la cotización guardada?")) return;
                    try { localStorage.removeItem(draftKey); }
                    catch {
                      setSaveFeedback({ key: draftKey, error: "No se pudo quitar el borrador de este navegador." });
                      return;
                    }
                    setDrafts(current => ({ ...current, [draftKey]: null }));
                    setSaveFeedback(null);
                  }}>
                  Editar versión guardada
                </button>}
                {!viewingSavedVersion && <button type="button" className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold"
                  onClick={() => {
                    if (confirm("¿Quieres sustituir la versión guardada por los cambios de este navegador?")) void persistDraft(undefined, true);
                  }}>
                  Guardar mi versión
                </button>}
              </>}
            </div>}

            {/* Print Section (Wraps details inside a printable preview) */}
            <fieldset id="print-area" disabled={saving || viewingSavedVersion} className="min-w-0 space-y-6">

              <article className="pdf-document hidden print:block" style={{ "--pdf-primary": pdfPrimaryColor, "--pdf-accent": pdfAccentColor } as React.CSSProperties}>
                <header className="pdf-header">
                  <div className="pdf-brand">
                    {pdfUsesOrganizationBranding ? (
                      pdfCompanyLogo ? <div className="pdf-logo-frame"><img src={pdfCompanyLogo} alt={`${pdfCompanyName} logo`} className="pdf-logo" referrerPolicy="no-referrer" /></div> :
                        <div className="pdf-logo-frame pdf-logo-placeholder flex items-center justify-center">{pdfCompanyName.substring(0, 2).toUpperCase()}</div>
                    ) : <div className="pdf-logo-frame"><img src={logoXapcon} alt="Xapcon Group" className="pdf-logo" /></div>}
                    <div>
                      <p className="pdf-brand-name">{pdfUsesOrganizationBranding ? pdfCompanyName : "Xapcon Group"}</p>
                      <p className="pdf-brand-meta">
                        {pdfUsesOrganizationBranding ? (
                          <>
                            {activeOrganization?.license_number && <>License #{activeOrganization.license_number}</>}
                            {activeOrganization?.registration_number && <>{activeOrganization?.license_number ? " · " : ""}Reg. #{activeOrganization.registration_number}</>}
                            {(activeOrganization?.license_number || activeOrganization?.registration_number) && <br />}
                            {[activeOrganization?.company_email, activeOrganization?.company_phone, activeOrganization?.company_website].filter(Boolean).join(" · ") || "Residential Roofing Services"}
                            {activeOrganization?.company_address && <><br />{activeOrganization.company_address}</>}
                          </>
                        ) : <>License #98240-TX · Roofing & Restoration</>}
                      </p>
                    </div>
                  </div>
                  <div className="pdf-doc-meta">
                    <div className="pdf-doc-label">Prepared for your property</div>
                    <h1 className="pdf-doc-title">Retail Estimate</h1>
                    <div className="pdf-ref-label">Estimate reference</div>
                    <div className="pdf-ref-value">{activeEstimate.id}</div>
                    <span className="pdf-status">{activeEstimate.status}</span>
                  </div>
                </header>

                <section className="pdf-section">
                  <h2 className="pdf-section-title">Project and customer information</h2>
                  <div className="pdf-client-grid">
                    <div className="pdf-client-cell"><span className="pdf-field-label">Homeowner</span><span className="pdf-field-value">{activeEstimate.clientName || selectedLead.name || "—"}</span></div>
                    <div className="pdf-client-cell"><span className="pdf-field-label">Project address</span><span className="pdf-field-value">{activeEstimate.address || "—"}</span></div>
                    <div className="pdf-client-cell"><span className="pdf-field-label">Phone</span><span className="pdf-field-value">{activeEstimate.clientPhone || "—"}</span></div>
                    <div className="pdf-client-cell"><span className="pdf-field-label">Estimate date</span><span className="pdf-field-value">{new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</span></div>
                  </div>
                  {activeEstimate.clientEmail && <div className="pdf-client-grid" style={{ gridTemplateColumns: "1fr", borderTop: 0 }}><div className="pdf-client-cell" style={{ minHeight: 0 }}><span className="pdf-field-label">Email</span><span className="pdf-field-value">{activeEstimate.clientEmail}</span></div></div>}
                </section>

                <section className="pdf-section">
                  <h2 className="pdf-section-title">Scope of work and pricing schedule</h2>
                  {activeTrades.length > 0 && <p className="mb-2">{activeTrades.map(trade => estimateTradeLabels[trade]).join(" · ")}</p>}
                  <table className="pdf-table">
                    <thead><tr>
                      <th className="pdf-col-desc">Description</th><th className="pdf-col-type">Classification</th>
                      <th className="pdf-col-qty pdf-right">Quantity</th><th className="pdf-col-unit pdf-center">Unit</th>
                      <th className="pdf-col-price pdf-right">Unit price</th><th className="pdf-col-total pdf-right">Line total</th>
                    </tr></thead>
                    <tbody>
                      {activeEstimate.items.length ? activeEstimate.items.map(item => (
                        <tr key={item.id}>
                          <td>{item.description}</td><td className="pdf-category">{item.category === "material" ? "Material" : item.category === "labor" ? "Labor" : "Permit / fee"}</td>
                          <td className="pdf-right">{item.qty.toLocaleString("en-US", { maximumFractionDigits: 2 })}</td><td className="pdf-center">{item.unit}</td>
                          <td className="pdf-right">${item.unitPrice.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="pdf-right"><strong>${item.total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                        </tr>
                      )) : <tr><td colSpan={6} className="pdf-empty">No work items have been added to this estimate.</td></tr>}
                    </tbody>
                  </table>
                </section>

                <section className="pdf-section pdf-bottom-grid">
                  <div>
                    <h2 className="pdf-section-title">Work terms and commitment</h2>
                    <div className="pdf-note"><p className="pdf-terms">{activeEstimate.termsAndCommitment ?? DEFAULT_TERMS_TEXT}</p></div>
                    {draft.warranty.trim() && <>
                      <p className="pdf-subsection-label">Garantías</p>
                      <div className="pdf-note"><p className="pdf-terms">{draft.warranty}</p></div>
                    </>}
                  </div>
                  <div>
                    <h2 className="pdf-section-title">Investment summary <span style={{ marginLeft: "auto", fontSize: "6.5pt", letterSpacing: ".08em", color: "#53677B" }}>USD</span></h2>
                    <div className="pdf-totals">
                      <div className="pdf-total-row"><span>Materials</span><strong>${activeEstimate.subtotalMaterials.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                      <div className="pdf-total-row"><span>Labor</span><strong>${activeEstimate.subtotalLabor.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                      <div className="pdf-total-row"><span>Permits</span><strong>${activeEstimate.subtotalFees.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                      {activeEstimate.projectCharges !== 0 && <div className="pdf-total-row"><span>Project charges</span><strong>${activeEstimate.projectCharges.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>}
                      <div className="pdf-total-row"><span>Subtotal</span><strong>${activeEstimate.subtotalGross.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                      <div className="pdf-total-row"><span>Tax ({(activeEstimate.taxRate * 100).toFixed(2)}%)</span><strong>${activeEstimate.taxAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                      <div className="pdf-total-row pdf-grand-total"><span>Total estimate</span><strong>${activeEstimate.total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
                    </div>
                  </div>
                </section>

                <section className="pdf-signatures">
                  <div><div className="pdf-signature-line" /><p className="pdf-signature-label">Homeowner approval · Signature and date</p></div>
                  <div><div className="pdf-signature-line" /><p className="pdf-signature-label">Authorized representative · Signature and date</p></div>
                </section>
                <footer className="pdf-footer"><span>{pdfUsesOrganizationBranding ? pdfCompanyName : "Xapcon Group"} · Retail estimate</span><span>Reference {activeEstimate.id}</span></footer>
              </article>

              {/* PDF Header Branding (Only visible on print/PDF) */}
              <div className="hidden print:flex justify-between items-start border-b border-gray-200/80 pb-6 mb-6">
                <div className="flex items-start gap-4">
                  {userRole === "contractor" ? (
                    <>
                      {profile?.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt="Logo Empresa"
                          referrerPolicy="no-referrer"
                          className="h-16 w-auto object-contain shrink-0 rounded-lg border border-slate-100"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-yellow-50 border border-yellow-200 flex items-center justify-center text-[#664A14] font-extrabold text-lg shrink-0 uppercase">
                          {(activeOrganization?.name || "CO").substring(0, 2)}
                        </div>
                      )}
                      <div className="space-y-1 text-left">
                        <h1 className="text-xl font-extrabold text-[#102A46] tracking-tight uppercase font-sans">
                          {activeOrganization?.name || "CONSTRUCTION ESTIMATE"}
                        </h1>
                        <div className="border-l-2 border-[#8C6A22] pl-3 text-[10px] text-slate-500 font-mono space-y-0.5">
                          <div className="font-bold text-slate-700">Lic. #{profile?.license_number || "N/A"} · Reg. #{profile?.registration_number || "N/A"}</div>
                          {(profile?.company_email || profile?.company_website) && (
                            <div>
                              {profile?.company_email && <span>Email: {profile.company_email}</span>}
                              {profile?.company_email && profile?.company_website && <span> · </span>}
                              {profile?.company_website && <span>Web: {profile.company_website}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <img
                        src={logoXapcon}
                        alt="Xapcon Group Logo"
                        className="h-16 w-auto object-contain shrink-0"
                      />
                      <div className="space-y-1 text-left">
                        <h1 className="text-xl font-extrabold text-[#102A46] tracking-tight uppercase font-sans">
                          RETAIL ESTIMATE
                        </h1>
                        <div className="border-l-2 border-[#8C6A22] pl-3 text-[10px] text-slate-500 font-mono">
                          <span className="font-bold text-slate-700 block">Xapcon Group</span>
                          <span>Lic. #98240-TX</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Modern metadata box */}
                <div className="bg-[#f8fafc] border border-slate-200 rounded-xl p-3.5 text-right min-w-[190px] shadow-sm">
                  <div className="text-[9px] font-extrabold uppercase tracking-widest text-[#53677B] font-sans">Estimate Details</div>
                  <div className="text-sm font-black text-[#102A46] mt-0.5 tracking-tight font-mono">{activeEstimate.id}</div>
                  <div className="text-[10px] text-slate-500 font-mono mt-1 pt-1 border-t border-slate-200/60">
                    Date: {selectedLead.createdAt ? new Date(selectedLead.createdAt).toLocaleDateString("en-US", { year: 'numeric', month: 'short', day: 'numeric' }) : new Date().toLocaleDateString("en-US", { year: 'numeric', month: 'short', day: 'numeric' })}
                  </div>
                </div>
              </div>

              {/* Homeowner Details Card */}
              <div className="space-y-2 rounded-2xl border border-[#DCE4EB]/30 bg-white px-4 py-2.5 shadow-sm sm:px-5 print:space-y-3 print:rounded-xl print:border-[#e2e8f0] print:bg-[#f8fafc] print:p-4 print:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-yellow-50 flex items-center justify-center text-[#664A14] shrink-0 print:hidden">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-sans text-xs font-bold text-[#102A46]">
                        <span className="print:hidden">Datos del Homeowner</span>
                        <span className="hidden print:inline">Homeowner Information</span>
                      </h2>
                      <p className="text-[10px] text-[#566A7E] font-medium print:hidden">Información de contacto y dirección de la obra</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <span className="font-sans text-xs text-[#566A7E] font-medium">Estado:</span>
                    <RoleSelect
                      value={activeEstimate.status}
                      onChange={(e) => handleUpdateStatus(e.target.value as EstimateStatus)}
                      className="bg-gray-50 border border-gray-300 rounded-lg py-1 px-2 text-[10px] font-bold text-[#102A46] outline-none cursor-pointer"
                    >
                      <option value="Draft">Borrador</option>
                      <option value="Sent">Enviado</option>
                      <option value="Approved" disabled={incomplete > 0}>Aprobado</option>
                      <option value="Cancelled">Cancelado</option>
                      <option value="NotAccepted">No Aceptado</option>
                    </RoleSelect>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Inputs render as editable inside UI, but static text in print mode */}
                  <div>
                    <label className="block text-[10px] font-bold text-[#566A7E] mb-1">
                      <span className="print:hidden">Nombre</span>
                      <span className="hidden print:inline">Name</span>
                    </label>
                    <RoleInput
                      type="text"
                      value={activeEstimate.clientName}
                      onChange={(e) => handleUpdateHomeownerDetails("clientName", e.target.value)}
                      className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/40 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none transition-all font-medium print:bg-transparent print:border-none print:p-0 print:text-black print:font-bold"
                      placeholder="Nombre del Homeowner"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#566A7E] mb-1">
                      <span className="print:hidden">Dirección de la Obra</span>
                      <span className="hidden print:inline">Job Address</span>
                    </label>
                    <RoleInput
                      type="text"
                      value={activeEstimate.address}
                      onChange={(e) => handleUpdateHomeownerDetails("address", e.target.value)}
                      className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/40 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none transition-all font-medium print:bg-transparent print:border-none print:p-0 print:text-black print:font-bold"
                      placeholder="Dirección completa"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#566A7E] mb-1">
                      <span className="print:hidden">Teléfono</span>
                      <span className="hidden print:inline">Phone</span>
                    </label>
                    <RoleInput
                      type="text"
                      value={activeEstimate.clientPhone || ""}
                      onChange={(e) => handleUpdateHomeownerDetails("clientPhone", e.target.value)}
                      className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/40 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none transition-all font-medium print:bg-transparent print:border-none print:p-0 print:text-black print:font-bold"
                      placeholder="Teléfono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#566A7E] mb-1">
                      <span className="print:hidden">Correo Electrónico</span>
                      <span className="hidden print:inline">Email</span>
                    </label>
                    <RoleInput
                      type="email"
                      value={activeEstimate.clientEmail || ""}
                      onChange={(e) => handleUpdateHomeownerDetails("clientEmail", e.target.value)}
                      className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/40 rounded-lg p-2 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none transition-all font-medium print:bg-transparent print:border-none print:p-0 print:text-black print:font-bold"
                      placeholder="Correo electrónico"
                    />
                  </div>
                </div>
              </div>

              <section aria-label="Alcance de la cotización" className="no-print rounded-xl border border-zinc-200 bg-white px-4 py-2 sm:px-5">
                {scopeDraft !== null ? <div className="py-1">
                  <TradePicker value={scopeDraft} onChange={setScopeDraft} />
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => setScopeDraft(null)} className="rounded-md border border-zinc-300 px-3 py-2 text-xs font-semibold">Cancelar</button>
                    <button type="button" disabled={!scopeDraft.length} onClick={saveScope}
                      className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Aplicar</button>
                  </div>
                </div> : <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
                  {activeTrades.length > 0 && <p className="mr-auto min-w-0 text-sm font-medium text-zinc-800">
                    {activeTrades.map(trade => estimateTradeLabels[trade]).join(" · ")}
                  </p>}
                  <button type="button" onClick={() => setScopeDraft(activeTrades)}
                    className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-800">
                    {activeTrades.length ? "Editar tipos de trabajo" : "Seleccionar tipos de trabajo"}
                  </button>
                </div>}
                {storageWarning && <p role="alert" className="mt-2 text-sm text-amber-800">El navegador no pudo guardar el borrador. Conserva esta pestaña abierta para mantener los cambios.</p>}
              </section>

              <RetailScopeEditor key={`${draftKey}:${viewingSavedVersion}`} draft={draft} onChange={saveDraft} showIncludedFirst={Boolean(editLeadId)} />
              {incomplete > 0 && <p role="status" className="no-print rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {incomplete === 1 ? "Una partida incluida está incompleta" : `${incomplete} partidas incluidas están incompletas`}. Completa sus datos para incluirlas en el total y generar el PDF.
              </p>}

              {/* Financial Summary panel + Warranty Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">

                {/* Warranty Digital Contract terms */}
                <div className="bg-white print:bg-[#f8fafc] border border-[#DCE4EB]/30 print:border-[#e2e8f0] rounded-2xl print:rounded-xl p-5 print:p-4 shadow-sm print:shadow-none space-y-4 print:space-y-3">
                  <div className="flex items-center gap-2 border-b pb-2 text-[#102A46] font-bold text-xs">
                    <FileText className="w-4 h-4 text-[#664A14] print:hidden" />
                    <span>
                      <span className="print:hidden">Terminos y compromiso del Servicio</span>
                      <span className="hidden print:inline">Terms and Service Commitment</span>
                    </span>
                  </div>

                  {/* Screen Mode: Editable Textarea */}
                  <div className="print:hidden">
                    <RoleTextarea
                      value={activeEstimate.termsAndCommitment ?? DEFAULT_TERMS_TEXT}
                      onChange={(e) => handleUpdateTermsText(e.target.value)}
                      className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/40 rounded-lg p-2.5 text-xs text-[#191c1e] focus:bg-white focus:border-[#8C6A22] outline-none transition-all font-medium h-36 resize-y"
                      placeholder="Escribe los términos y compromiso del servicio aquí..."
                    />
                  </div>

                  {/* Print Mode: Plain Text */}
                  <p className="hidden print:block text-[11px] text-[#566A7E] leading-relaxed whitespace-pre-wrap">
                    {activeEstimate.termsAndCommitment ?? DEFAULT_TERMS_TEXT}
                  </p>

                  <label className="print:hidden block space-y-2 text-sm font-semibold text-zinc-900">
                    <span className="flex items-center gap-2 border-b pb-2 text-xs font-bold text-[#102A46]">
                      <ShieldCheck aria-hidden="true" className="size-4 text-[#664A14]" /> Garantías
                    </span>
                    <RoleTextarea value={draft.warranty} onChange={event => saveDraft({ ...draft, warranty: event.target.value })}
                      className="min-h-28 w-full resize-y rounded-lg border border-zinc-300 bg-white p-3 text-sm font-normal"
                      placeholder="Describe la cobertura, su duración y las condiciones que ofreces." />
                  </label>
                </div>

                {/* Totals and Profit Margin widget */}
                <div className="bg-white print:bg-[#f8fafc] border border-[#DCE4EB]/30 print:border-[#e2e8f0] rounded-2xl print:rounded-xl p-5 print:p-4 shadow-sm print:shadow-none space-y-4 print:space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <h3 className="font-sans text-xs font-bold text-[#102A46]">
                      <span className="print:hidden">Resumen de Cierre de Cotización</span>
                      <span className="hidden print:inline">Estimate Summary</span>
                    </h3>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between gap-3"><span>Subtotal de materiales</span><span className="font-semibold tabular-nums">${screenMoney.format(activeEstimate.subtotalMaterials)}</span></div>
                    <div className="flex justify-between gap-3"><span>Subtotal de mano de obra</span><span className="font-semibold tabular-nums">${screenMoney.format(activeEstimate.subtotalLabor)}</span></div>
                    <div className="no-print space-y-2 border-t border-zinc-200 pt-2">
                      {adjustmentRow("permitAmount", "Permisos", draft.adjustments?.permitAmount ?? String(activeEstimate.baseFee).replace(".", ","), activeEstimate.subtotalFees)}
                      {activeEstimate.subtotalFees !== activeEstimate.baseFee &&
                        <p className="text-xs text-zinc-600">El total de Permisos suma el monto fijo y los permisos incluidos en las partidas.</p>}
                      {adjustmentRow("overheadPercent", "Overhead", draft.adjustments?.overheadPercent ?? "0", activeEstimate.overhead)}
                      {adjustmentRow("materialCommissionPercent", "Com. Material", draft.adjustments?.materialCommissionPercent ?? "0", activeEstimate.materialCommission)}
                      {adjustmentRow("laborCommissionPercent", "Com. Mano de obra", draft.adjustments?.laborCommissionPercent ?? "0", activeEstimate.laborCommission)}
                      <p className="text-xs leading-relaxed text-zinc-600">Overhead se aplica a materiales y mano de obra. Cada comisión se calcula sobre su propio subtotal.</p>
                    </div>
                    <div className="flex justify-between gap-3 border-t pt-2 font-bold text-[#102A46]">
                      <span>Subtotal antes de impuestos</span><span className="tabular-nums">${screenMoney.format(activeEstimate.subtotalGross)}</span>
                    </div>
                    <div className="no-print">
                      {adjustmentRow("taxPercent", "Impuestos", draft.adjustments?.taxPercent ?? String(Number((activeEstimate.taxRate * 100).toFixed(4))).replace(".", ","), activeEstimate.taxAmount)}
                    </div>
                    <div className="flex justify-between gap-3 border-t pt-2 text-lg font-bold text-[#102A46]">
                      <span>Total estimado</span><span className="tabular-nums">${screenMoney.format(activeEstimate.total)}</span>
                    </div>
                  </div>

                </div>
              </div>

              {/* PDF Print Signature lines (Only visible on print/PDF) */}
              <div className="hidden print:grid grid-cols-2 gap-8 mt-16 pt-8 border-t border-gray-300">
                <div className="space-y-8">
                  <p className="text-xs text-gray-500 font-medium">Approved by Customer (Homeowner):</p>
                  <div className="border-b border-gray-400 h-8 w-2/3"></div>
                  <p className="text-[10px] text-slate-500">Signature / Date</p>
                </div>
                <div className="space-y-8 text-right flex flex-col items-end">
                  <p className="text-xs text-gray-500 font-medium">Authorized Representative ({userRole === "contractor" ? (activeOrganization?.name || "Contractor") : "Xapcon Group"}):</p>
                  <div className="border-b border-gray-400 h-8 w-2/3"></div>
                  <p className="text-[10px] text-slate-500">Signature / Date</p>
                </div>
              </div>

            </fieldset>

          </div>
        )}
      </div>

      {/* Modal: New Estimate Lead Registration */}
      {isAddingLead && (
        <RoleModal title="Nueva cotización retail" onClose={() => setIsAddingLead(false)} busy={creatingEstimate} wide outerProps={{"className": "no-print fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"}} contentProps={{"className": "bg-white border border-[#DCE4EB]/30 rounded-2xl p-6 shadow-2xl max-w-2xl max-h-[90dvh] overflow-y-auto w-full"}}>
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#664A14]" />
                <h3 className="font-bold text-sm text-[#102A46]">Nueva Cotización Retail</h3>
              </div>
              <button
                onClick={() => setIsAddingLead(false)}
                disabled={creatingEstimate}
                aria-label="Cerrar nueva cotización"
                className="text-[#566A7E] hover:text-red-500 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLeadSubmit} className="space-y-4">
              <TradePicker value={newTrades} onChange={setNewTrades} disabled={creatingEstimate} />
              <p className="text-xs text-slate-600">Selecciona uno o varios tipos de trabajo para esta cotización.</p>
              <div>
                <label className="block text-[10px] font-bold text-[#566A7E] uppercase tracking-wider mb-1">Nombre Completo *</label>
                <RoleInput
                  type="text"
                  value={newLeadName}
                  onChange={(e) => setNewLeadName(e.target.value)}
                  className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg py-2 px-3 text-xs outline-none focus:bg-white focus:border-[#8C6A22] font-medium"
                  placeholder="Ej. Juan Pérez"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#566A7E] uppercase tracking-wider mb-1">Dirección de la Propiedad</label>
                <RoleInput
                  type="text"
                  value={newLeadAddress}
                  onChange={(e) => setNewLeadAddress(e.target.value)}
                  className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg py-2 px-3 text-xs outline-none focus:bg-white focus:border-[#8C6A22] font-medium"
                  placeholder="Calle, Ciudad, Estado, Zip"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-[#566A7E] uppercase tracking-wider mb-1">Teléfono</label>
                  <RoleInput
                    type="text"
                    value={newLeadPhone}
                    onChange={(e) => setNewLeadPhone(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg py-2 px-3 text-xs outline-none focus:bg-white focus:border-[#8C6A22] font-medium"
                    placeholder="(555) 000-0000"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#566A7E] uppercase tracking-wider mb-1">Correo Electrónico</label>
                  <RoleInput
                    type="email"
                    value={newLeadEmail}
                    onChange={(e) => setNewLeadEmail(e.target.value)}
                    className="w-full bg-[#F4F6F8] border border-[#DCE4EB]/60 rounded-lg py-2 px-3 text-xs outline-none focus:bg-white focus:border-[#8C6A22] font-medium"
                    placeholder="correo@ejemplo.com"
                  />
                </div>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingLead(false)}
                  disabled={creatingEstimate}
                  className="px-4 py-2 border border-gray-300 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newTrades.length || creatingEstimate}
                  className="px-4 py-2 bg-[#8C6A22] hover:bg-[#664A14] text-slate-900 font-bold text-xs rounded-lg transition-colors shadow-sm btn-gold-3d disabled:opacity-50"
                >
                  {creatingEstimate ? "Creando…" : "Crear cotización"}
                </button>
              </div>
              {createError && <p role="alert" className="text-sm text-red-700">{createError}</p>}
            </form>
          </RoleModal>
      )}

      {/* Floating Success Toast */}
      {showToast && (
        <div className="no-print fixed bottom-6 right-6 bg-[#102A46] border border-emerald-500 text-white rounded-xl p-4 shadow-2xl flex items-center gap-3 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-100">{toastMessage}</p>
          </div>
        </div>
      )}

    </div>
  );
}
