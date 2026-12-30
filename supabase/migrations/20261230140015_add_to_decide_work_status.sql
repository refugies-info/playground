-- Add 'to_decide' (À statuer) to the editorial_records work_status check constraint (RI-1745).
ALTER TABLE editorial_records
  DROP CONSTRAINT IF EXISTS editorial_records_work_status_check;

ALTER TABLE editorial_records
  ADD CONSTRAINT editorial_records_work_status_check
    CHECK (work_status IS NULL OR work_status IN ('to_process', 'to_decide', 'draft', 'to_review'));
