-- RI-1733: the nightly import moves a fiche without editorial work to its new
-- ingestion version. That version inherits the previous arbitration (verdict,
-- report, metadata) instead of showing the fiche as never arbitrated: the team
-- does not re-arbitrate source updates. Fiches with editorial work are
-- unchanged: the new version stays pending in latest_ingestion_record_id.

CREATE OR REPLACE FUNCTION public.handle_new_ingestion_record()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    new_origin_id text;
    target_workflow_id uuid;
    target_has_editorial boolean;
    previous_ingestion_record_id uuid;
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
        SELECT w.id, (w.editorial_record_id IS NOT NULL), w.ingestion_record_id
        INTO target_workflow_id, target_has_editorial, previous_ingestion_record_id
        FROM public.workflows w
        JOIN public.ingestion_records linked_ir
          ON linked_ir.id = COALESCE(w.latest_ingestion_record_id, w.ingestion_record_id)
        JOIN public.services linked_s ON linked_s.id = linked_ir.service_id
        WHERE linked_s.origin_id = new_origin_id
        ORDER BY (w.editorial_record_id IS NOT NULL) DESC, w.updated_at DESC
        LIMIT 1;

        IF target_workflow_id IS NULL THEN
            INSERT INTO public.workflows (ingestion_record_id, latest_ingestion_record_id)
            VALUES (NEW.id, NEW.id);
        ELSIF target_has_editorial THEN
            UPDATE public.workflows
            SET latest_ingestion_record_id = NEW.id
            WHERE id = target_workflow_id;
        ELSE
            UPDATE public.ingestion_records ir
            SET compliance_status = previous_ir.compliance_status,
                ingestion_report_id = previous_ir.ingestion_report_id,
                metadata_report_id = previous_ir.metadata_report_id
            FROM public.ingestion_records previous_ir
            WHERE ir.id = NEW.id
              AND previous_ir.id = previous_ingestion_record_id;

            UPDATE public.workflows
            SET ingestion_record_id = NEW.id,
                latest_ingestion_record_id = NEW.id
            WHERE id = target_workflow_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
