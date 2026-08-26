-- Order the cleaning log by when the cleaning happened, not when the row was
-- written.
--
-- V1004 indexed (equipment_id, created_at DESC) because that is the row's
-- insertion order. In practice that is the wrong thing to sort a cleaning log
-- by: the table's leading column is "Cleaned at", and a record logged today for
-- a cleaning performed last week belongs in last week's position. Sorting by
-- created_at made the visible dates look unsorted.
--
-- created_at is still stored — it is what the audit trail's CREATED entry is
-- anchored to — but nothing sorts by it any more, so those two indexes are
-- replaced rather than kept alongside. A dead index still costs write
-- amplification on every insert.

DROP INDEX IF EXISTS idx_cleaning_records_equipment_created;
DROP INDEX IF EXISTS idx_cleaning_records_equipment_status_created;

-- The primary list query: one equipment's records, most recently cleaned first.
-- id is the tiebreaker so records sharing a cleaned_at cannot be ordered
-- differently between the query for page 1 and the query for page 2 — which is
-- how a row ends up appearing twice, or not at all, while paging.
CREATE INDEX idx_cleaning_records_equipment_cleaned
    ON cleaning_records (equipment_id, cleaned_at DESC, id DESC);

-- The same list narrowed by status (?status=VERIFIED).
CREATE INDEX idx_cleaning_records_equipment_status_cleaned
    ON cleaning_records (equipment_id, status, cleaned_at DESC, id DESC);
