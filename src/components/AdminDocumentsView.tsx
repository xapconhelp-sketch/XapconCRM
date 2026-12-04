import "./admin-document-pdf.css";
import { useMemo, useRef, useState } from "react";
import { ReceiptText, ShieldCheck, Printer, Plus, Trash2, Phone, Mail, Globe } from "lucide-react";
import type { Lead } from "../types";
import type { Organization } from "../contexts/AuthContext";

type DocumentKind = "invoice" | "payment" | "completion";
type Payment = { id: string; description: string; date: string; amount: string };
const newPayment = (): Payment => ({ id: crypto.randomUUID(), description: "", date: "", amount: "" });
const kinds = [
  { id: "payment", label: "Invoice", Icon: ReceiptText },
  { id: "invoice", label: "Invoice Final", Icon: ReceiptText },
  { id: "completion", label: "Certificado", Icon: ShieldCheck },
] as const;
const paymentField = "block w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 py-2 text-sm text-zinc-900";
type InvoiceAmounts = { deductible: string; acv: string; depreciation: string; nonRecoverableDepreciation: string; supplement: string; rcv: string };

const today = () => new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
const money = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "$0.00";
};

export default function AdminDocumentsView({ organizations, claims }: { organizations: Organization[]; claims: Lead[] }) {
  const contractors = useMemo(() => organizations.filter(o => !o.is_internal && o.name.toLowerCase() !== "xapcon group"), [organizations]);
  const [kind, setKind] = useState<DocumentKind>("invoice");
  const [organizationId, setOrganizationId] = useState("");
  const [claimId, setClaimId] = useState("");
  const [payments, setPayments] = useState<Payment[]>(() => [newPayment()]);
  const [pendingAmount, setPendingAmount] = useState("");
  const pendingValue = Number(pendingAmount);
  const pendingValid = Number.isFinite(pendingValue) && pendingValue >= 0;
  const showPending = pendingAmount.trim() !== "" && pendingValid;
  const resetPaymentDraft = () => {
    setPayments([newPayment()]);
    setPendingAmount("");
  };
  const validPayment = ({ amount }: Payment) => amount.trim() !== "" && Number.isFinite(Number(amount)) && Number(amount) > 0;
  const received = payments.filter(validPayment);
  const totalCents = received.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0);
  const updatePayment = (id: string, change: Partial<Payment>) =>
    setPayments(rows => rows.map(row => row.id === id ? { ...row, ...change } : row));
  const [amounts, setAmounts] = useState<InvoiceAmounts>({ deductible: "", acv: "", depreciation: "", nonRecoverableDepreciation: "", supplement: "", rcv: "" });
  const contractor = contractors.find(o => o.id === organizationId);
  const contractorClaims = claims.filter(c => c.organizationId === organizationId);
  const claim = contractorClaims.find(c => c.id === claimId);
  const generatedDate = today();
  const setAmount = (key: keyof InvoiceAmounts, value: string) => setAmounts(previous => ({ ...previous, [key]: value }));
  const sheetRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const download = async () => {
    if (!sheetRef.current || !contractor || !claim || exporting) return;
    setExporting(true);
    setExportError("");
    try {
      const { downloadAdminDocument } = await import("./downloadAdminDocument");
      if (sheetRef.current) await downloadAdminDocument(sheetRef.current, contractor.company_name || contractor.name);
    } catch {
      setExportError("No se pudo descargar el PDF. Inténtalo de nuevo.");
    } finally {
      setExporting(false);
    }
  };

  return <main className="admin-documents-page min-h-full overflow-y-auto p-4 md:p-7">
    <section className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Documentos</h1><p className="mt-1 text-sm text-zinc-500">Prepara PDFs con la información de cada empresa y expediente.</p></div>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <section className="no-print space-y-4 rounded-lg border border-zinc-200 bg-white p-4 md:p-5">
          <div className="flex flex-wrap gap-2" aria-label="Tipo de documento" role="group">
            {kinds.map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => setKind(id)} aria-pressed={kind === id} className={`flex min-h-11 flex-auto items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium ${kind === id ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-700"}`}>
                <Icon size={16} aria-hidden="true" />{label}
              </button>
            ))}
          </div>
          <label className="block space-y-1.5 text-sm font-medium text-zinc-700">Contratista
            <select value={organizationId} onChange={e => { setOrganizationId(e.target.value); setClaimId(""); resetPaymentDraft(); }} className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 font-normal"><option value="">Seleccionar empresa</option>{contractors.map(o => <option key={o.id} value={o.id}>{o.company_name || o.name}</option>)}</select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-zinc-700">Homeowner / expediente
            <select value={claimId} onChange={e => { setClaimId(e.target.value); resetPaymentDraft(); }} disabled={!organizationId} className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 font-normal disabled:bg-zinc-100"><option value="">Seleccionar cliente</option>{contractorClaims.map(c => <option key={c.id} value={c.id}>{c.name}{c.claimNumber ? ` · ${c.claimNumber}` : ""}</option>)}</select>
          </label>
          {kind === "invoice" && <div className="grid grid-cols-2 gap-3">{([
            ["deductible", "Deducible"], ["acv", "Actual Cash Value"], ["depreciation", "Depreciation"], ["nonRecoverableDepreciation", "Non-Recoverable Depreciation"], ["supplement", "Supplement"], ["rcv", "Replacement Cost Value · Total del proyecto"],
          ] as [keyof InvoiceAmounts, string][]).map(([key, label]) => <label key={key} className="space-y-1 text-xs font-medium text-zinc-600">{label}<div className="flex h-10 items-center rounded-md border border-zinc-300 px-3"><span className="mr-2 text-zinc-400">$</span><input type="number" min="0" step="0.01" value={amounts[key]} onChange={e => setAmount(key, e.target.value)} className="w-full border-0 p-0 text-sm text-zinc-900 outline-none"/></div></label>)}</div>}
          {kind === "payment" && (
            <section className="space-y-3 border-t border-zinc-200 pt-4" aria-label="Pagos recibidos">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-900">Pagos recibidos</h2>
                <button type="button" disabled={!claim} onClick={() => setPayments(rows => [...rows, newPayment()])} className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-3 py-2 text-sm disabled:opacity-50"><Plus size={15} aria-hidden="true" />Agregar pago</button>
              </div>
              <p className="text-sm text-zinc-600">Ingresa los pagos manualmente para preparar este documento.</p>
              {claim && payments.map((row, index) => (
                <fieldset key={row.id} className="grid grid-cols-2 gap-2 rounded-md border border-zinc-200 p-3">
                  <legend className="px-1 text-xs font-semibold text-zinc-700">Pago {index + 1}</legend>
                  <label className="col-span-2 space-y-1 text-xs text-zinc-700">Concepto en inglés
                    <input className={paymentField} placeholder="Initial payment" value={row.description} onChange={event => updatePayment(row.id, { description: event.target.value })} />
                  </label>
                  <label className="space-y-1 text-xs text-zinc-700">Fecha recibida
                    <input className={paymentField} type="date" value={row.date} onChange={event => updatePayment(row.id, { date: event.target.value })} />
                  </label>
                  <label className="space-y-1 text-xs text-zinc-700">Monto (USD)
                    <input className={paymentField} type="number" min="0.01" step="0.01" value={row.amount} onChange={event => updatePayment(row.id, { amount: event.target.value })} />
                  </label>
                  {payments.length > 1 && <button type="button" aria-label={`Quitar pago ${index + 1}`} onClick={() => setPayments(rows => rows.filter(payment => payment.id !== row.id))} className="col-span-2 inline-flex w-fit items-center gap-2 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100"><Trash2 size={14} aria-hidden="true" />Quitar</button>}
                </fieldset>
              ))}
              {claim && (
                <label className="block space-y-1 border-t border-zinc-200 pt-3 text-sm font-medium text-zinc-700">
                  Pagos pendientes (USD) · Opcional
                  <input className={paymentField} type="number" min="0" step="0.01" value={pendingAmount} onChange={event => setPendingAmount(event.target.value)} aria-invalid={!pendingValid} />
                  {!pendingValid && <span className="block text-xs text-red-700">Ingresa un monto mayor o igual a cero.</span>}
                </label>
              )}
            </section>
          )}
          <p className="rounded-md bg-zinc-50 p-3 text-xs leading-5 text-zinc-600">{kind === "payment" ? "Selecciona una empresa y un cliente, e ingresa un monto positivo para cada pago antes de generar el PDF." : "El PDF incorpora logo, datos y color corporativo disponibles para la empresa, junto con la fecha de generación. Revisa los datos antes de descargar el PDF."}</p>
          <button type="button" disabled={exporting || !contractor || !claim || (kind === "payment" && (!pendingValid || received.length !== payments.length))} onClick={() => void download()} className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"><Printer size={16}/>{exporting ? "Preparando PDF…" : "Descargar PDF"}</button>
          {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}
        </section>

        <article
          className="document-pdf-preview"
          style={{
            "--document-brand": contractor?.brand_primary_color || "#142a3b",
            "--document-accent": contractor?.brand_accent_color || contractor?.brand_primary_color || "#957548",
            "--invoice-rule": contractor && /\bprolific\b/i.test(`${contractor.name} ${contractor.company_name || ""}`)
              ? "#b49a52"
              : "var(--document-accent)",
          } as React.CSSProperties}
        >
          <div ref={sheetRef} className={`document-pdf-sheet document-pdf-sheet--${kind}`}>
            <header className="pdf-letterhead">
              <div className="pdf-issuer">
                {contractor?.logo_url ? (
                  <img src={contractor.logo_url} alt={contractor.company_name || contractor.name} />
                ) : (
                  <strong>{contractor?.company_name || contractor?.name || "Nombre de la empresa"}</strong>
                )}
              </div>
              {kind !== "payment" && <div className="pdf-contact">
                <p>{contractor?.company_address}</p>
                <p>{[contractor?.company_phone, contractor?.company_email].filter(Boolean).join(" · ")}</p>
              </div>}
            </header>

            <div className="pdf-title">
              <h2>{kind === "payment" ? "Invoice" : kind === "invoice" ? "Invoice Final" : "Certificate of Satisfaction / Completion"}</h2>
            </div>

            {kind === "payment" && contractor && (
              <div className="pdf-contact">
                {contractor.company_address && <p>{contractor.company_address}</p>}
                {contractor.company_phone && <p>{contractor.company_phone}</p>}
                {contractor.company_email && <p>{contractor.company_email}</p>}
              </div>
            )}

            <dl className="pdf-project">
              <div>
                <dt className="pdf-label">Homeowner / Property</dt>
                <dd><strong>{claim?.name || "Nombre del propietario"}</strong></dd>
                <dd>{claim?.address || "Dirección del proyecto"}</dd>
              </div>
              <div>
                <dt className="pdf-label">Insurance Claim</dt>
                <dd><strong>{claim?.claimNumber || "—"}</strong></dd>
                <dd>{claim?.insuranceProvider}</dd>
              </div>
              <div>
                <dt className="pdf-label">Date Issued</dt>
                <dd>{generatedDate}</dd>
              </div>
            </dl>

            {kind === "payment" ? (
              <section className="pdf-received" aria-label="Payments received">
                <h3>Payments received</h3>
                <table>
                  <colgroup><col className="pdf-received-description" /><col className="pdf-received-date" /><col className="pdf-received-amount" /></colgroup>
                  <thead><tr><th scope="col">Description</th><th scope="col">Date received</th><th scope="col">Amount</th></tr></thead>
                  <tbody>
                    {received.length ? received.map(row => (
                      <tr key={row.id}>
                        <th scope="row">{row.description.trim() || "Payment received"}</th>
                        <td>{row.date ? new Date(`${row.date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
                        <td>{money(row.amount)}</td>
                      </tr>
                    )) : <tr><td colSpan={3}>No payments entered</td></tr>}
                  </tbody>
                  <tfoot>
                    <tr><th scope="row" colSpan={2}>Total received <small>USD</small></th><td>{money(String(totalCents / 100))}</td></tr>
                    {showPending && <tr className="pdf-pending-balance"><th scope="row" colSpan={2}>Pending balance <small>USD</small></th><td>{money(pendingAmount)}</td></tr>}
                  </tfoot>
                </table>
                <p>This invoice acknowledges the payments listed above.</p>
              </section>
            ) : kind === "invoice" ? (
              <>
                <table className="pdf-amounts">
                  <thead><tr><th scope="col">Description</th><th scope="col">Amount (USD)</th></tr></thead>
                  <tbody>
                    {([
                      ["Actual Cash Value", amounts.acv],
                      ["Depreciation", amounts.depreciation],
                      ["Non-Recoverable Depreciation", amounts.nonRecoverableDepreciation],
                      ["Deductible", amounts.deductible],
                      ["Supplement", amounts.supplement],
                    ]).map(([label, value]) => (
                      <tr key={label}><th scope="row">{label}</th><td>{money(value)}</td></tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr><th scope="row">Replacement Cost Value</th><td>{money(amounts.rcv)}</td></tr>
                  </tfoot>
                </table>
                <section className="pdf-payment">
                  <p className="pdf-label">Please make payments to</p>
                  <strong>{contractor?.company_name || contractor?.name || "Nombre de la empresa"}</strong>
                  <p>{contractor?.company_address}</p>
                  <p>{[contractor?.company_phone, contractor?.company_email].filter(Boolean).join(" · ")}</p>
                </section>
              </>
            ) : (
              <section className="pdf-attestation">
                <div className="pdf-attestation-intro">
                  <ShieldCheck aria-hidden="true" />
                  <p>All work has been completed in full, in accordance with the approved estimate and signed roof replacement contract.</p>
                </div>
                <div className="pdf-scope">
                  <p>This document certifies that all work was performed in accordance with the scope established by the insurer.</p>
                </div>
                <p className="pdf-label">Completion Standards</p>
                <ul>
                  <li>Materials specified in the approved insurance estimate.</li>
                  <li>Installation methods that comply with current building codes.</li>
                  <li>Manufacturer installation guidelines.</li>
                  <li>Industry best practices.</li>
                </ul>
              </section>
            )}

            <footer className="pdf-colophon">
              <strong>{contractor?.company_name || contractor?.name || "Contratista"}</strong>
              {contractor?.license_number && <span className="pdf-license">License No. {contractor.license_number}</span>}
            </footer>
            {kind === "payment" && contractor && (
              <div className="pdf-invoice-contact" aria-label="Company contact">
                {([
                  [Phone, contractor.company_phone],
                  [Mail, contractor.company_email],
                  [Globe, contractor.company_website],
                ] as const).map(([Icon, value]) => value?.trim() && (
                  <span key={String(Icon.displayName ?? value)}>
                    <Icon size={14} aria-hidden="true" />{value.trim()}
                  </span>
                ))}
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  </main>;
}
