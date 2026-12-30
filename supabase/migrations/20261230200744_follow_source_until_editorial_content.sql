-- Changing the work status of a fiche never edited creates an empty editorial
-- record. It used to stop the automatic source updates, like real editorial work.
-- A fiche now follows its source until it has content, metadata, an online status,
-- an active AI rewrite or someone editing it. Its editorial record moves along with
-- the source. When a newer version was left pending, its verdict is the one
-- inherited (RI-1745).

CREATE OR REPLACE FUNCTION public.handle_new_ingestion_record()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    new_origin_id text;
    target_workflow_id uuid;
    target_editorial_record_id uuid;
    target_has_editorial_work boolean;
    previous_ingestion_record_id uuid;
    pending_ingestion_record_id uuid;
BEGIN
    IF NEW.service_id IS NULL THEN
        INSERT INTO public.workflows (ingestion_record_id, latest_ingestion_record_id)
        VALUES (NEW.id, NEW.id);
        RETURN NEW;
    END IF;

    SELECT s.origin_id INTO new_origin_id
    FROM public.services s
    WHERE s.id = NEW.service_id;

    IF NEW.version = 1 THEN
        INSERT INTO public.workflows (ingestion_record_id, latest_ingestion_record_id)
        VALUES (NEW.id, NEW.id);
    ELSE
        SELECT w.id, w.editorial_record_id, w.ingestion_record_id, w.latest_ingestion_record_id
        INTO target_workflow_id, target_editorial_record_id, previous_ingestion_record_id, pending_ingestion_record_id
        FROM public.workflows w
        JOIN public.ingestion_records linked_ir
          ON w.latest_ingestion_record_id = linked_ir.id
          OR (w.latest_ingestion_record_id IS NULL AND w.ingestion_record_id = linked_ir.id)
        JOIN public.services linked_s ON linked_s.id = linked_ir.service_id
        WHERE linked_s.origin_id = new_origin_id
        ORDER BY (w.editorial_record_id IS NOT NULL) DESC, w.updated_at DESC
        LIMIT 1;

        SELECT EXISTS (
            SELECT 1
            FROM public.editorial_records er
            WHERE er.id = target_editorial_record_id
              AND (
                COALESCE(er.markdown, '') <> ''
                OR COALESCE(er.metadata, '{}'::jsonb) <> '{}'::jsonb
                OR er.online_status IS NOT NULL
                OR er.active_run_id IS NOT NULL
                OR er.current_editor_id IS NOT NULL
              )
        ) INTO target_has_editorial_work;

        IF target_workflow_id IS NULL THEN
            INSERT INTO public.workflows (ingestion_record_id, latest_ingestion_record_id)
            VALUES (NEW.id, NEW.id);
        ELSIF target_has_editorial_work THEN
            UPDATE public.workflows
            SET latest_ingestion_record_id = NEW.id
            WHERE id = target_workflow_id;
        ELSE
            SELECT pending_ir.id INTO pending_ingestion_record_id
            FROM public.ingestion_records pending_ir
            WHERE pending_ir.id = pending_ingestion_record_id
              AND pending_ir.compliance_status IN ('compliant', 'non_compliant');

            UPDATE public.ingestion_records ir
            SET compliance_status = previous_ir.compliance_status,
                ingestion_report_id = previous_ir.ingestion_report_id,
                metadata_report_id = previous_ir.metadata_report_id
            FROM public.ingestion_records previous_ir
            WHERE ir.id = NEW.id
              AND previous_ir.id = COALESCE(pending_ingestion_record_id, previous_ingestion_record_id);

            UPDATE public.workflows
            SET ingestion_record_id = NEW.id,
                latest_ingestion_record_id = NEW.id
            WHERE id = target_workflow_id;

            UPDATE public.editorial_records
            SET ingestion_record_id = NEW.id
            WHERE id = target_editorial_record_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
