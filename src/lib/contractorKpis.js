export function deductibleTotals(projects) {
  let yes = 0;
  let no = 0;
  for (const project of projects) {
    if (!project) continue;
    if (project.receivedDeductible != null) yes += project.receivedDeductible;
    else if (project.deductible > 0 && project.rcv > 0) no -= Math.max(0, project.rcv - project.deductible);
  }
  return { yes, no };
}

export function costGroup(category) {
  const text = (category || "").trim().toLowerCase();
  if (/\bmaterial(?:es|s)?\b/.test(text)) return "materials";
  if (/\b(?:mano\s+de\s+obra|labou?r)\b/.test(text)) return "labor";
}

export function netPayments(payments, totals) {
  const remaining = new Map();
  const date = row => row.received_date || row.created_at || "";
  return payments
    .filter(row => row.status === "received" || row.status === "deposited")
    .sort((a, b) => date(a).localeCompare(date(b)))
    .map(row => {
      const id = row.claim_id;
      const balance = remaining.get(id) ?? Math.round((totals[id]?.depreciation || 0) * 100);
      const gross = Math.round(Number(row.amount) * 100);
      const discount = Math.min(balance, gross);
      remaining.set(id, balance - discount);
      return { claimId: id, date: date(row), gross: gross / 100, net: (gross - discount) / 100 };
    });
}
