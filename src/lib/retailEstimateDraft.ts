import type { Estimate, EstimateItem, EstimateStatus, EstimateTrade } from "../types";
import { calculateRetailPricing, roundMoney } from "./retailPricing.js";
import { normalizeEstimateStatus } from "./estimateStatus";

type Template = readonly [description: string, unit: string];

const templates: Record<EstimateTrade, readonly Template[]> = {
  framing: [["Trazado y replanteo", "LS"], ["Placas inferiores y superiores", "LF"], ["Montantes de muro", "EA"], ["Dinteles y refuerzos de vanos", "EA"], ["Vigas y viguetas", "LF"], ["Cerchas o cabios", "EA"], ["Panel estructural", "SF"], ["Anclajes y conectores", "EA"], ["Retiro y limpieza", "LS"]],
  roofing: [["Retiro de cubierta existente", "SQ"], ["Reemplazo de entablado o panel dañado", "SF"], ["Membrana base", "SQ"], ["Membrana impermeable para aleros y valles", "SF"], ["Goterón perimetral", "LF"], ["Tira de arranque", "LF"], ["Tejas o cubierta principal", "SQ"], ["Remates de cumbrera y limatesa", "LF"], ["Tapajuntas de muros y valles", "LF"], ["Botas y sellos de penetraciones", "EA"], ["Ventilación del techo", "EA"], ["Retiro de residuos y limpieza", "LS"]],
  siding: [["Retiro de revestimiento existente", "SF"], ["Reparación del sustrato", "SF"], ["Barrera contra agua y aire", "SF"], ["Revestimiento exterior", "SF"], ["Perfiles de arranque y terminación", "LF"], ["Esquinas y remates de vanos", "LF"], ["Sellado de juntas", "LF"], ["Pintura o acabado", "SF"], ["Retiro de residuos", "LS"]],
  soffit: [["Retiro de soffit existente", "SF"], ["Listones y estructura de apoyo", "LF"], ["Paneles sólidos", "SF"], ["Paneles ventilados", "SF"], ["Canales de soporte y remate", "LF"], ["Fijaciones y acabado", "LS"]],
  fascia: [["Retiro de fascia existente", "LF"], ["Reparación del soporte", "LF"], ["Tabla de fascia", "LF"], ["Cubierta metálica de fascia", "LF"], ["Esquinas y empalmes", "EA"], ["Sellado o pintura", "LF"]],
  gutters: [["Retiro de canaletas existentes", "LF"], ["Canaletas", "LF"], ["Soportes y fijaciones", "EA"], ["Esquinas, tapas y salidas", "EA"], ["Bajantes", "LF"], ["Codos y extensiones", "EA"], ["Protectores de canaleta", "LF"], ["Sellado y prueba de drenaje", "LS"]],
  kitchen: [["Protección y demolición", "LS"], ["Preparación de muros y piso", "SF"], ["Gabinetes y herrajes", "LF"], ["Encimera", "SF"], ["Salpicadero", "SF"], ["Fregadero y grifería", "EA"], ["Conexiones de plomería", "LS"], ["Instalación eléctrica e iluminación", "LS"], ["Instalación de electrodomésticos", "EA"], ["Piso y zócalos", "SF"], ["Pintura y limpieza", "LS"]],
  bathroom: [["Protección y demolición", "LS"], ["Preparación de muros y piso", "SF"], ["Plomería y desagües", "LS"], ["Impermeabilización de ducha", "SF"], ["Revestimiento de muros", "SF"], ["Piso", "SF"], ["Ducha o bañera", "EA"], ["Inodoro", "EA"], ["Lavamanos, mueble y grifería", "EA"], ["Iluminación y extractor", "EA"], ["Mampara, accesorios y sellado", "LS"]],
  fencing: [["Retiro de cerca existente", "LF"], ["Trazado y excavación", "LS"], ["Postes y concreto", "EA"], ["Travesaños", "LF"], ["Tablas o paneles de cerca", "LF"], ["Portón y herrajes", "EA"], ["Protección o acabado", "LF"], ["Retiro de residuos", "LS"]],
  deck: [["Demolición de deck existente", "SF"], ["Zapatas y bases", "EA"], ["Postes y vigas", "LF"], ["Viguetas y conectores", "LF"], ["Tablero y tapajuntas de unión", "LF"], ["Superficie del deck", "SF"], ["Escaleras", "EA"], ["Barandales y pasamanos", "LF"], ["Acabado y limpieza", "LS"]],
};

export type DraftLine = {
  id: string;
  description: string;
  unit: string;
  qty: string;
  material: string;
  labor: string;
  included: boolean;
  fee?: boolean;
  trade?: EstimateTrade;
};
export type ScopeGroup = EstimateTrade | "legacy";
export type RetailDetails = Pick<Estimate, "clientName" | "address" | "clientPhone" | "clientEmail" | "termsAndCommitment">;
export type ProjectAdjustments = {
  permitAmount?: string;
  taxPercent?: string;
  overheadPercent?: string;
  materialCommissionPercent?: string;
  laborCommissionPercent?: string;
};
export type RetailEstimateDraft = {
  trades: EstimateTrade[];
  rows: Partial<Record<ScopeGroup, DraftLine[]>>;
  warranty: string;
  status?: EstimateStatus;
  adjustments?: ProjectAdjustments;
  details?: Partial<RetailDetails>;
};

export type PendingRetailDraft = { draft: RetailEstimateDraft; baseRevision: string | null; revision?: string };

export const decimalInput = (value: string) => /^\d*[.,]?\d*$/.test(value);
export const amount = (value: string) => Number(value.replace(",", "."));

export function calculateProjectPricing(items: EstimateItem[], estimate: Estimate, adjustments: ProjectAdjustments = {}) {
  const value = (raw: string | undefined, defaultValue = 0) => {
    if (raw === undefined) return defaultValue;
    const parsed = amount(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const pricing = calculateRetailPricing(items, {
    ...estimate,
    baseFee: adjustments.permitAmount === undefined ? estimate.baseFee : roundMoney(value(adjustments.permitAmount)),
    taxRate: adjustments.taxPercent === undefined ? estimate.taxRate : value(adjustments.taxPercent) / 100,
  });
  const overhead = roundMoney((pricing.subtotalMaterials + pricing.subtotalLabor) * value(adjustments.overheadPercent) / 100);
  const materialCommission = roundMoney(pricing.subtotalMaterials * value(adjustments.materialCommissionPercent) / 100);
  const laborCommission = roundMoney(pricing.subtotalLabor * value(adjustments.laborCommissionPercent) / 100);
  const projectCharges = roundMoney(overhead + materialCommission + laborCommission);
  const subtotalGross = roundMoney(pricing.subtotalGross + projectCharges);
  const taxAmount = roundMoney(subtotalGross * pricing.taxRate);
  return {
    ...pricing, overhead, materialCommission, laborCommission, projectCharges,
    subtotalGross, taxAmount, total: roundMoney(subtotalGross + taxAmount),
  };
}

export function templateRows(trade: EstimateTrade): DraftLine[] {
  return templates[trade].map(([description, unit], index) => ({
    id: `${trade}-${index}`, description, unit, qty: "", material: "", labor: "", included: false, trade,
  }));
}

export function initialRetailDraft(estimate: Estimate): RetailEstimateDraft {
  const savedDraft = estimate.retailDraft;
  if (savedDraft && (estimate.items.length === 0 || priceRetailDraft(savedDraft).items.length > 0)) return savedDraft;
  const legacy = estimate.items.map(item => ({
    id: item.id,
    description: item.description,
    unit: item.unit,
    qty: String(item.qty),
    material: item.category !== "labor" ? String(item.unitPrice) : "",
    labor: item.category === "labor" ? String(item.unitPrice) : "",
    included: true,
    fee: item.category === "fee",
    trade: item.trade,
  }));
  const codes = estimate.warrantyTypes ?? (estimate.warrantyType ? [estimate.warrantyType] : []);
  const warranty = codes.filter(code => code !== "none").map(code => {
    const match = /^(labor|material)_(\d+)$/.exec(code);
    return match ? `Garantía de ${match[2]} años en ${match[1] === "labor" ? "mano de obra" : "materiales"}.` : code;
  }).join("\n");
  return {
    ...savedDraft,
    trades: [...new Set([...(savedDraft?.trades ?? estimate.trades ?? []), ...legacy.flatMap(line => line.trade ? [line.trade] : [])])],
    rows: { ...savedDraft?.rows, legacy: [...(savedDraft?.rows.legacy ?? []), ...legacy] },
    warranty: savedDraft?.warranty ?? warranty,
  };
}

export function isCompleteLine(line: DraftLine) {
  const prices = [line.material, line.labor].filter(Boolean);
  return Boolean(line.description.trim() && line.unit.trim() && amount(line.qty) > 0
    && Number.isFinite(amount(line.qty)) && prices.length && prices.every(price =>
      Number.isFinite(amount(price)) && amount(price) >= 0 && Number.isFinite(amount(line.qty) * amount(price))));
}

export function priceRetailDraft(draft: RetailEstimateDraft) {
  const lines = [draft.rows.legacy ?? [], ...draft.trades.map(trade => draft.rows[trade] ?? [])].flat()
    .filter(line => line.included);
  const items: EstimateItem[] = [];
  let incomplete = 0;
  for (const line of lines) {
    if (!isCompleteLine(line)) {
      incomplete++;
      continue;
    }
    const qty = amount(line.qty);
    const append = (category: EstimateItem["category"], price: string) => {
      if (!price) return;
      const unitPrice = amount(price);
      items.push({
        id: `${line.id}-${category}`, description: line.description.trim(), trade: line.trade,
        qty, unit: line.unit.trim(), category, unitPrice, total: qty * unitPrice,
      });
    };
    append(line.fee ? "fee" : "material", line.material);
    if (!line.fee) append("labor", line.labor);
  }
  return { items, incomplete };
}

export const retailDraftKey = (accountId: string, organizationId: string, leadId: string) =>
  `xapcon:retail-estimate:v1:${accountId}:${organizationId}:${leadId}`;

export function readRetailDraft(key: string): PendingRetailDraft | undefined {
  if (!key) return;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const stored = JSON.parse(raw) as (Partial<PendingRetailDraft> & Partial<RetailEstimateDraft>) | null;
      const draft = stored?.draft ?? stored;
      if (draft && Array.isArray(draft.trades) && draft.rows && typeof draft.warranty === "string") {
        return { draft: draft as RetailEstimateDraft, baseRevision: stored?.baseRevision ?? null, revision: stored?.revision };
      }
    }
  } catch {
    // Keep the editor usable if storage is blocked or unreadable.
  }
}

export function buildRetailEstimate(estimate: Estimate, draft: RetailEstimateDraft): Estimate & ReturnType<typeof calculateProjectPricing> {
  const { items } = priceRetailDraft(draft);
  const { clientName, address, clientPhone, clientEmail, termsAndCommitment } = { ...estimate, ...draft.details };
  return {
    ...estimate,
    clientName: clientName.trim(),
    address: address.trim(),
    clientPhone: clientPhone?.trim(),
    clientEmail: clientEmail?.trim(),
    termsAndCommitment,
    ...calculateProjectPricing(items, estimate, draft.adjustments),
    items,
    status: normalizeEstimateStatus(draft.status ?? estimate.status),
    trades: draft.trades,
    retailDraft: draft,
  };
}
