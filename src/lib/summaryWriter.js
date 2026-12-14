export function createSummaryWriter(db, claimId, organizationId) {
  return async function write(fields) {
    const { data, error } = await db.from("contractor_claim_financials")
      .upsert({ ...fields, claim_id: claimId, organization_id: organizationId },
        { onConflict: "claim_id,organization_id" })
      .select("claim_id,organization_id," + Object.keys(fields).join(",")).single();
    if (error) throw new Error(error.message);
    if (data?.claim_id !== claimId || data.organization_id !== organizationId ||
        Object.entries(fields).some(([key, value]) => data[key] !== value)) {
      throw new Error("Verifica los valores guardados y usa hasta dos decimales.");
    }
  };
}
