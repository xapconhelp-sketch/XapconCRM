import { supabase } from "./supabase";
import { latestSowAmount } from "./sowRcv.js";

export async function readSowRcv(claimId: string, organizationId: string) {
  const { data, error } = await supabase.from("admin_insurance_values")
    .select("record_type,entry_number,amount")
    .eq("lead_id", claimId).eq("organization_id", organizationId).eq("record_type", "sow");
  return { amount: error ? null : latestSowAmount(data), error };
}

export async function syncSowRcv(claimId: string, organizationId: string, hadAmount: boolean) {
  const { amount, error } = await readSowRcv(claimId, organizationId);
  if (error) throw error;
  // A date-only SOW must not clear an independent manual RCV.
  if (amount === null && !hadAmount) return undefined;
  const row = { claim_id: claimId, organization_id: organizationId, rcv: amount ?? 0 };
  const table = () => supabase.from("contractor_claim_financials");
  const updated = await table().update({ rcv: row.rcv })
    .eq("claim_id", claimId).eq("organization_id", organizationId).select("claim_id").maybeSingle();
  if (updated.error) throw updated.error;
  if (!updated.data) {
    const inserted = await table().insert(row);
    if (inserted.error) throw inserted.error;
  }
  return amount;
}
