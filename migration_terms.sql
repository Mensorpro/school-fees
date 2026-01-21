-- 1. Create Academic Terms Table
CREATE TABLE academic_terms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL, -- e.g. "Term 1"
  year INTEGER NOT NULL, -- e.g. 2026
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Ensure only one term is active at a time (Optional partial index, or handle in app logic)
CREATE UNIQUE INDEX only_one_active_term ON academic_terms (is_active) WHERE is_active = true;

-- 3. Add Foreign Keys (Optional: link payments to terms strictly)
-- ALTER TABLE payments ADD COLUMN term_id UUID REFERENCES academic_terms(id);
-- ALTER TABLE fee_assignments ADD COLUMN term_id UUID REFERENCES academic_terms(id);

-- 4. Insert default terms for the current year
INSERT INTO academic_terms (name, year, start_date, end_date, is_active) VALUES
('Term 1', 2026, '2026-02-01', '2026-05-01', true),
('Term 2', 2026, '2026-06-01', '2026-09-01', false),
('Term 3', 2026, '2026-10-01', '2026-12-15', false);
