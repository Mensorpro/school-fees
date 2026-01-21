-- Update the existing terms to match Uganda 2026 School Calendar

-- Term 1
UPDATE academic_terms 
SET start_date = '2026-02-02', end_date = '2026-05-02'
WHERE name = 'Term 1' AND year = 2026;

-- Term 2
UPDATE academic_terms 
SET start_date = '2026-05-25', end_date = '2026-08-21'
WHERE name = 'Term 2' AND year = 2026;

-- Term 3
UPDATE academic_terms 
SET start_date = '2026-09-21', end_date = '2026-12-11'
WHERE name = 'Term 3' AND year = 2026;
