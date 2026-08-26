-- CleanTrack — indexes supporting the three queries this application actually runs.

-- 1. The primary cleaning-record list: newest first, for one equipment.
--    Ordering the index DESC matches the ORDER BY exactly, so pagination is an
--    index scan with an offset rather than a sort of the whole partition.
--    (id is the tiebreaker: created_at alone is not unique enough to guarantee a
--    stable page boundary when several records are written in the same instant.)
CREATE INDEX idx_cleaning_records_equipment_created
    ON cleaning_records (equipment_id, created_at DESC, id DESC);

-- 2. The same list narrowed by status (?status=VERIFIED).
CREATE INDEX idx_cleaning_records_equipment_status_created
    ON cleaning_records (equipment_id, status, created_at DESC, id DESC);

-- 3. Audit history for one record, newest first.
CREATE INDEX idx_audit_logs_record_changed
    ON audit_logs (cleaning_record_id, changed_at DESC, id DESC);

-- Equipment list filtered by status. Small table, but the filter is on every
-- page load and the index keeps the plan stable as the plant grows.
CREATE INDEX idx_equipment_status ON equipment (status);
