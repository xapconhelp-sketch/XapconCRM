-- Apply as one script in Supabase after schema_crm_audit_fixes.sql.
BEGIN;

CREATE OR REPLACE FUNCTION public.public_xapcon_estimate(p_estimate JSONB)
RETURNS JSONB LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN jsonb_typeof(p_estimate) = 'object' THEN coalesce((
    SELECT jsonb_object_agg(key, value) FROM jsonb_each(p_estimate)
    WHERE key = ANY(ARRAY['id','leadId','clientName','address','clientPhone','clientEmail','status',
      'items','trades','subtotalMaterials','subtotalLabor','subtotalFees','baseFee','subtotalGross','taxRate',
      'taxAmount','total','termsAndCommitment','warrantyType','warrantyTypes','retailDraft','retailRevision','projectCharges'])
  ), '{}'::jsonb) ELSE NULL END;
$$;

CREATE OR REPLACE FUNCTION public.save_xapcon_retail_estimate(
  p_lead_id UUID, p_organization_id UUID, p_expected_revision UUID, p_estimate JSONB
) RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  current_estimate JSONB;
  next_estimate JSONB;
  saved_estimate JSONB;
BEGIN
  IF auth.uid() IS NULL OR public.can_access_xapcon_org(p_organization_id) IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'No tienes acceso a esta cotización.';
  END IF;

  SELECT estimate INTO current_estimate FROM public.leads
  WHERE id = p_lead_id AND organization_id = p_organization_id AND is_insurance_claim IS NOT TRUE
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'La cotización no está disponible en esta empresa.';
  END IF;

  -- A retry after a lost response can safely receive the already saved version.
  IF current_estimate ->> 'retailRevision' = p_estimate ->> 'retailRevision' THEN
    RETURN public.public_xapcon_estimate(current_estimate);
  END IF;
  IF (current_estimate ->> 'retailRevision') IS DISTINCT FROM p_expected_revision::text THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'Hay una versión más reciente de la cotización.';
  END IF;

  next_estimate := public.public_xapcon_estimate(p_estimate);
  IF jsonb_typeof(next_estimate -> 'retailDraft') IS DISTINCT FROM 'object'
    OR jsonb_typeof(next_estimate #> '{retailDraft,trades}') IS DISTINCT FROM 'array'
    OR jsonb_typeof(next_estimate #> '{retailDraft,rows}') IS DISTINCT FROM 'object'
    OR jsonb_typeof(next_estimate #> '{retailDraft,warranty}') IS DISTINCT FROM 'string'
    OR jsonb_typeof(next_estimate -> 'items') IS DISTINCT FROM 'array'
    OR jsonb_typeof(next_estimate -> 'total') IS DISTINCT FROM 'number'
    OR nullif(btrim(next_estimate ->> 'clientName'), '') IS NULL
    OR coalesce(next_estimate ->> 'status', '') NOT IN ('Draft','Sent','Approved','Cancelled','NotAccepted')
    OR next_estimate ->> 'retailRevision' IS NULL
    OR next_estimate ->> 'leadId' IS DISTINCT FROM p_lead_id::text
  THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Los datos de la cotización no son válidos.';
  END IF;

  UPDATE public.leads SET
    estimate = next_estimate,
    name = btrim(next_estimate ->> 'clientName'),
    address = coalesce(next_estimate ->> 'address', ''),
    phone = coalesce(next_estimate ->> 'clientPhone', ''),
    email = coalesce(next_estimate ->> 'clientEmail', '')
  WHERE id = p_lead_id AND organization_id = p_organization_id AND is_insurance_claim IS NOT TRUE
  RETURNING estimate INTO saved_estimate;

  IF saved_estimate ->> 'retailRevision' IS DISTINCT FROM next_estimate ->> 'retailRevision' THEN
    RAISE EXCEPTION 'La base de datos no conservó la versión de la cotización.';
  END IF;
  RETURN public.public_xapcon_estimate(saved_estimate);
END;
$$;

REVOKE ALL ON FUNCTION public.save_xapcon_retail_estimate(UUID, UUID, UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_xapcon_retail_estimate(UUID, UUID, UUID, JSONB) TO authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
