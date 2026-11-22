import type { EstimateStatus } from "../types";

const statusLabels: Record<EstimateStatus, string> = {
  Draft: "Borrador",
  Sent: "Enviado",
  Approved: "Aprobado",
  Cancelled: "Cancelado",
  NotAccepted: "No Aceptado",
};

const statusStyles: Record<EstimateStatus, string> = {
  Draft: "border-slate-200 bg-slate-50 text-slate-700",
  Sent: "border-sky-200 bg-sky-50 text-sky-700",
  Approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Cancelled: "border-rose-200 bg-rose-50 text-rose-700",
  NotAccepted: "border-amber-200 bg-amber-50 text-amber-800",
};

const statusAliases: Record<string, EstimateStatus> = {
  draft: "Draft",
  borrador: "Draft",
  sent: "Sent",
  enviado: "Sent",
  approved: "Approved",
  aprobado: "Approved",
  cancelled: "Cancelled",
  canceled: "Cancelled",
  cancelado: "Cancelled",
  notaccepted: "NotAccepted",
  noaceptado: "NotAccepted",
};

export function normalizeEstimateStatus(status?: string | null): EstimateStatus {
  const key = (status || "Draft").toLowerCase().replace(/[\s_-]/g, "");
  return statusAliases[key] || "Draft";
}

export function estimateStatusPresentation(status?: string | null) {
  const normalized = normalizeEstimateStatus(status);
  return {
    value: normalized,
    label: statusLabels[normalized],
    className: statusStyles[normalized],
  };
}
