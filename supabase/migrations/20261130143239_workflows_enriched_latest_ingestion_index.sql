-- RI-1717: /workflow timed out on prod (36 s) when filtering on computed
-- columns. Under RLS (security_invoker) only leakproof clauses can become index
-- conditions, and COALESCE is not one: the latest_ir join scanned every
-- ingestion_records row per workflow (100M rows). CASE is leakproof, so the
-- same lookup becomes a primary-key probe.

CREATE OR REPLACE VIEW workflows_enriched
            WITH (security_invoker = on)
AS
SELECT
    w.id,
    ir.compliance_status,
    w.updated_at,
    s_service.origin,
    w.editorial_record_id,
    w.ingestion_record_id,
    w.created_at,
    ir.version AS active_ingestion_version,
    latest_ir.version AS latest_ingestion_version,
    CASE
        WHEN w.latest_ingestion_record_id IS NULL THEN false
        ELSE w.ingestion_record_id IS DISTINCT FROM w.latest_ingestion_record_id
            AND COALESCE(latest_ir.version, 0) > COALESCE(ir.version, 0)
    END AS has_pending_ingestion_update,
    CASE
        WHEN er.work_status IS NOT NULL THEN er.work_status
        WHEN er.online_status IN ('published', 'archived') THEN NULL
        WHEN ir.compliance_status = 'compliant' THEN 'to_process'::text
    END AS computed_work_status,
    CASE
        WHEN er.online_status IS NOT NULL THEN er.online_status
        WHEN ir.compliance_status = 'non_compliant' THEN 'archived'::text
    END AS computed_online_status,
    archive_date.archived_at,
    archive_date.archived_at_is_approximate,
    er.markdown AS editorial_markdown,
    er.metadata AS editorial_metadata,
    ir.markdown AS ingestion_markdown,
    ir.metadata AS ingestion_metadata,
    ir.created_at AS ingestion_created_at,
    (SELECT MAX(lr.created_at) FROM letta_reports lr WHERE lr.id = ir.ingestion_report_id) AS report_created_at,
    (
        SELECT jsonb_build_object(
            'remote_id', pr.remote_id,
            'status', pr.status,
            'updated_at', pr.updated_at,
            'created_at', pr.created_at
        )
        FROM publication_records pr
        WHERE pr.workflow_id = w.id
        AND pr.status = 'published'
        ORDER BY pr.updated_at DESC NULLS LAST, pr.created_at DESC NULLS LAST
        LIMIT 1
    ) AS latest_publication,
    p.email AS assignee_email,
    CASE
        WHEN p.id IS NOT NULL THEN jsonb_build_object('email', p.email, 'role', p.role, 'avatar_url', p.avatar_url)
    END AS assignee_profile,
    public.workflow_commune(s_service.origin::text, er.metadata, ir.metadata) AS commune,
    public.workflow_modalites_entrees_sorties(s_service.origin::text, er.metadata, ir.metadata) AS modalites_entrees_sorties,
    COALESCE(
        er.metadata->>'title',
        er.metadata->>'intitule-formation',
        er.metadata->>'nom',
        ir.metadata->>'title',
        ir.metadata->>'intitule-formation',
        ir.metadata->>'nom',
        'Untitled'
    ) AS title,
    COALESCE(s_struct.data->>'nom', 'Structure inconnue') AS structure_name,
    session_period.session_start_date,
    session_period.session_end_date,
    ir.metadata->>'id' AS external_id,
    public.markdown_word_count(ir.markdown) AS ingestion_word_count,
    public.workflow_source_migrated_at(s_service.origin_id, s_service.origin, s_service.version) AS source_migrated_at
FROM workflows w
LEFT JOIN editorial_records er ON er.id = w.editorial_record_id
LEFT JOIN ingestion_records ir ON ir.id = w.ingestion_record_id
LEFT JOIN ingestion_records latest_ir ON latest_ir.id = CASE
    WHEN w.latest_ingestion_record_id IS NULL THEN w.ingestion_record_id
    ELSE w.latest_ingestion_record_id
END
LEFT JOIN profiles p ON p.id = w.assignee_id
LEFT JOIN structures s_struct ON s_struct.id = ir.structure_id
LEFT JOIN services s_service ON s_service.id = ir.service_id
LEFT JOIN LATERAL public.workflow_archive_date(
    w.id, er.online_status, ir.compliance_status, er.archived_at, er.updated_at, ir.ingestion_report_id
) archive_date ON true
LEFT JOIN LATERAL public.workflow_session_period(s_service.origin::text, ir.metadata) session_period ON true;
