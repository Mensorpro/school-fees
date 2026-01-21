-- Enable UUID extension (optional, but recommended for IDs)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Students Table
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name TEXT NOT NULL,
  grade_class TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Fee Categories Table (e.g., "Grade 1 Tuition", "Bus Fee")
CREATE TABLE fee_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  default_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Fee Assignments Table (Linking students to fees)
-- This records that a specific student owes a specific fee.
CREATE TABLE fee_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  fee_category_id UUID REFERENCES fee_categories(id),
  amount NUMERIC(10, 2) NOT NULL, -- Amount charged (usually copies default_amount)
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Payments Table
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT, -- 'Cash', 'Bank Transfer', 'Mobile Money'
  term TEXT, -- e.g., 'Term 1'
  receipt_number TEXT, -- Manual or auto-generated receipt ID
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Balances View (The "Balance Engine")
-- Calculates total fees assigned vs total payments made for each student.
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

-- Sample Data (Optional - Uncomment to Seed)
/*
INSERT INTO students (full_name, grade_class) VALUES ('John Doe', 'Grade 10');
INSERT INTO fee_categories (name, default_amount) VALUES ('Term 1 Tuition', 1000);
-- Assign Fee
INSERT INTO fee_assignments (student_id, fee_category_id, amount) 
  SELECT s.id, f.id, 1000 FROM students s, fee_categories f WHERE s.full_name = 'John Doe' AND f.name = 'Term 1 Tuition';
-- Make Payment
INSERT INTO payments (student_id, amount, payment_method) 
  SELECT id, 400, 'Cash' FROM students WHERE full_name = 'John Doe';
*/
