-- Apply after schema_crm_audit_fixes.sql in the Supabase SQL Editor.
-- Allow the existing estimate protection trigger to persist the selected trades.
CREATE OR REPLACE FUNCTION public.public_xapcon_estimate(p_estimate JSONB)
RETURNS JSONB LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN jsonb_typeof(p_estimate) = 'object' THEN coalesce((
    SELECT jsonb_object_agg(key, value) FROM jsonb_each(p_estimate)
    WHERE key = ANY(ARRAY['id','leadId','clientName','address','clientPhone','clientEmail','status',
      'items','trades','subtotalMaterials','subtotalLabor','subtotalFees','baseFee','subtotalGross','taxRate',
      'taxAmount','total','termsAndCommitment','warrantyType','warrantyTypes','retailDraft','retailRevision','projectCharges'])
  ), '{}'::jsonb) ELSE NULL END;
$$;
