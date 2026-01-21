-- Migration: Student Lifecycle Management (Transfer, Graduation, Promotion, Opening Balance)

-- 1. Add opening_balance column for students migrating from old system
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(10, 2) DEFAULT 0;

-- 2. Add student status tracking columns
ALTER TABLE students 
ADD COLUMN IF NOT EXISTS active BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS transfer_date DATE,
ADD COLUMN IF NOT EXISTS graduated BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS graduation_year INTEGER,
ADD COLUMN IF NOT EXISTS last_promotion_year INTEGER;

-- 3. Update student_balances view to include opening_balance
CREATE OR REPLACE VIEW student_balances AS
SELECT 
  s.id AS student_id,
  s.full_name,
  s.grade_class,
  s.opening_balance,
  COALESCE(fees.total_fees, 0) AS total_fees,
  COALESCE(pays.total_paid, 0) AS total_paid,
  (s.opening_balance + COALESCE(fees.total_fees, 0) - COALESCE(pays.total_paid, 0)) AS current_balance
FROM students s
LEFT JOIN (
  SELECT student_id, SUM(amount) as total_fees
  FROM fee_assignments
  GROUP BY student_id
) fees ON s.id = fees.student_id
LEFT JOIN (
  SELECT student_id, SUM(amount) as total_paid
  FROM payments
  GROUP BY student_id
) pays ON s.id = pays.student_id;

-- 4. Update student_balances_by_term view to include opening_balance
CREATE OR REPLACE VIEW student_balances_by_term AS
SELECT 
  s.id AS student_id,
  s.full_name,
  s.grade_class,
  s.opening_balance,
  t.id AS term_id,
  t.name AS term_name,
  t.year AS term_year,
  COALESCE(fees.total_fees, 0) AS total_fees,
  COALESCE(pays.total_paid, 0) AS total_paid,
  (s.opening_balance + COALESCE(fees.total_fees, 0) - COALESCE(pays.total_paid, 0)) AS current_balance
FROM students s
CROSS JOIN academic_terms t
LEFT JOIN (
  SELECT student_id, term_id, SUM(amount) as total_fees
  FROM fee_assignments
  WHERE term_id IS NOT NULL
  GROUP BY student_id, term_id
) fees ON s.id = fees.student_id AND t.id = fees.term_id
LEFT JOIN (
  SELECT student_id, term_id, SUM(amount) as total_paid
  FROM payments
  WHERE term_id IS NOT NULL
  GROUP BY student_id, term_id
) pays ON s.id = pays.student_id AND t.id = pays.term_id;

-- 5. Create function to automatically promote students at start of new year
CREATE OR REPLACE FUNCTION auto_promote_students_if_new_year()
RETURNS TABLE(promoted_count INTEGER, graduated_count INTEGER) AS $$
DECLARE
  current_year INTEGER;
  current_month INTEGER;
  promoted INTEGER := 0;
  graduated INTEGER := 0;
BEGIN
  current_year := EXTRACT(YEAR FROM CURRENT_DATE);
  current_month := EXTRACT(MONTH FROM CURRENT_DATE);
  
  -- Only promote in February or later (Term 1 starts in February)
  IF current_month < 2 THEN
    RETURN QUERY SELECT 0, 0;
    RETURN;
  END IF;
  
  -- Promote P.1 → P.2, P.2 → P.3, ... P.6 → P.7
  UPDATE students
  SET 
    grade_class = CASE 
      WHEN grade_class = 'P.1' THEN 'P.2'
      WHEN grade_class = 'P.2' THEN 'P.3'
      WHEN grade_class = 'P.3' THEN 'P.4'
      WHEN grade_class = 'P.4' THEN 'P.5'
      WHEN grade_class = 'P.5' THEN 'P.6'
      WHEN grade_class = 'P.6' THEN 'P.7'
      ELSE grade_class
    END,
    last_promotion_year = current_year
  WHERE 
    active = true 
    AND graduated = false
    AND grade_class IN ('P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6')
    AND (last_promotion_year IS NULL OR last_promotion_year < current_year);
  
  GET DIAGNOSTICS promoted = ROW_COUNT;
  
  -- Graduate P.7 students
  UPDATE students
  SET 
    graduated = true,
    graduation_year = current_year,
    last_promotion_year = current_year
  WHERE 
    active = true 
    AND graduated = false
    AND grade_class = 'P.7'
    AND (last_promotion_year IS NULL OR last_promotion_year < current_year);
  
  GET DIAGNOSTICS graduated = ROW_COUNT;
  
  RETURN QUERY SELECT promoted, graduated;
END;
$$ LANGUAGE plpgsql;

-- 6. Create function to get current academic year
CREATE OR REPLACE FUNCTION get_current_academic_year()
RETURNS INTEGER AS $$
BEGIN
  RETURN EXTRACT(YEAR FROM CURRENT_DATE);
END;
$$ LANGUAGE plpgsql;

-- 7. Create function to auto-ensure current year terms exist
CREATE OR REPLACE FUNCTION auto_ensure_current_year_terms()
RETURNS INTEGER AS $$
DECLARE
  current_year INTEGER;
  term_count INTEGER;
BEGIN
  current_year := get_current_academic_year();
  
  -- Check if terms exist for current year
  SELECT COUNT(*) INTO term_count
  FROM academic_terms
  WHERE year = current_year;
  
  -- If no terms exist, create them with Ugandan dates
  IF term_count = 0 THEN
    INSERT INTO academic_terms (name, year, start_date, end_date, is_active) VALUES
      ('Term 1', current_year, 
       (current_year || '-02-02')::DATE, 
       (current_year || '-05-02')::DATE, 
       false),
      ('Term 2', current_year, 
       (current_year || '-05-25')::DATE, 
       (current_year || '-08-21')::DATE, 
       false),
      ('Term 3', current_year, 
       (current_year || '-09-21')::DATE, 
       (current_year || '-12-11')::DATE, 
       false);
    
    RETURN 3;
  END IF;
  
  RETURN 0;
END;
$$ LANGUAGE plpgsql;

-- 8. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_students_active ON students(active);
CREATE INDEX IF NOT EXISTS idx_students_graduated ON students(graduated);
CREATE INDEX IF NOT EXISTS idx_students_grade_class ON students(grade_class);

COMMENT ON COLUMN students.opening_balance IS 'Starting balance when student joins (positive = debt, negative = credit)';
COMMENT ON COLUMN students.active IS 'False if student transferred/left school';
COMMENT ON COLUMN students.transfer_date IS 'Date when student left/transferred';
COMMENT ON COLUMN students.graduated IS 'True if student completed P.7';
COMMENT ON COLUMN students.graduation_year IS 'Year student graduated';
COMMENT ON COLUMN students.last_promotion_year IS 'Last year student was promoted (prevents double promotion)';
