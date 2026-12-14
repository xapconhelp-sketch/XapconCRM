CREATE OR REPLACE FUNCTION public.lead_timeline_summary(lead public.leads)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', event -> 'id', 'type', event -> 'type',
    'date', event -> 'date', 'timestamp', event -> 'timestamp',
    'toStatus', event -> 'toStatus',
    'content', CASE WHEN event ->> 'type' = 'status_change' AND coalesce(event ->> 'toStatus', '') = ''
      THEN event -> 'content' END
  )) ORDER BY position), '[]'::jsonb)
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(lead.timeline::jsonb) = 'array'
    THEN lead.timeline::jsonb ELSE '[]'::jsonb END) WITH ORDINALITY AS events(event, position);
$$;

CREATE OR REPLACE FUNCTION public.lead_timeline_report(lead public.leads)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', event -> 'id', 'type', event -> 'type',
    'date', event -> 'date', 'timestamp', event -> 'timestamp',
    'toStatus', event -> 'toStatus',
    'content', CASE WHEN event ->> 'type' = 'note' THEN coalesce(event ->> 'content', '')
      WHEN event ->> 'type' = 'status_change' AND coalesce(event ->> 'toStatus', '') = ''
      THEN event ->> 'content' END
  )) ORDER BY position), '[]'::jsonb)
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(lead.timeline::jsonb) = 'array'
    THEN lead.timeline::jsonb ELSE '[]'::jsonb END) WITH ORDINALITY AS events(event, position);
$$;

REVOKE EXECUTE ON FUNCTION public.lead_timeline_summary(public.leads), public.lead_timeline_report(public.leads) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lead_timeline_summary(public.leads), public.lead_timeline_report(public.leads) TO authenticated;
NOTIFY pgrst, 'reload schema';
