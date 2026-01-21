-- Migration: Connect Everything to Academic Terms

-- 1. Add term_id foreign key to fee_categories
ALTER TABLE fee_categories 
ADD COLUMN term_id UUID REFERENCES academic_terms(id) ON DELETE SET NULL;

-- 2. Add term_id foreign key to payments
ALTER TABLE payments 
ADD COLUMN term_id UUID REFERENCES academic_terms(id) ON DELETE SET NULL;

-- 3. Add term_id to fee_assignments (so we know which term each fee belongs to)
ALTER TABLE fee_assignments 
ADD COLUMN term_id UUID REFERENCES academic_terms(id) ON DELETE SET NULL;

-- 4. Create a function to get the current active term
CREATE OR REPLACE FUNCTION get_active_term()
RETURNS UUID AS $$
DECLARE
  active_term_id UUID;
BEGIN
  SELECT id INTO active_term_id
  FROM academic_terms
  WHERE CURRENT_DATE BETWEEN start_date AND end_date
  LIMIT 1;
  
  RETURN active_term_id;
END;
$$ LANGUAGE plpgsql;

-- 5. Enhanced student balances view - now term-aware
CREATE OR REPLACE VIEW student_balances_by_term AS
SELECT 
  s.id AS student_id,
  s.full_name,
  s.grade_class,
  t.id AS term_id,
  t.name AS term_name,
  t.year AS term_year,
  COALESCE(fees.total_fees, 0) AS total_fees,
  COALESCE(pays.total_paid, 0) AS total_paid,
  (COALESCE(fees.total_fees, 0) - COALESCE(pays.total_paid, 0)) AS current_balance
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

-- 6. Overall balance view (all terms combined)
CREATE OR REPLACE VIEW student_balances AS
SELECT 
  s.id AS student_id,
  s.full_name,
  s.grade_class,
  COALESCE(fees.total_fees, 0) AS total_fees,
  COALESCE(pays.total_paid, 0) AS total_paid,
  (COALESCE(fees.total_fees, 0) - COALESCE(pays.total_paid, 0)) AS current_balance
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

-- 7. Create index for better performance
CREATE INDEX idx_fee_assignments_term ON fee_assignments(term_id);
CREATE INDEX idx_payments_term ON payments(term_id);
CREATE INDEX idx_fee_categories_term ON fee_categories(term_id);
CREATE INDEX idx_academic_terms_dates ON academic_terms(start_date, end_date);
