'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function AddStudentForm() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({ fullName: '', grade: '', openingBalance: '0' });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        // 1. Create Student with opening balance
        const { data: studentData, error: studentError } = await supabase
            .from('students')
            .insert([{
                full_name: formData.fullName,
                grade_class: formData.grade,
                opening_balance: parseFloat(formData.openingBalance) || 0,
                last_promotion_year: new Date().getFullYear() // Prevent immediate promotion
            }])
            .select()
            .single();

        if (studentError) {
            alert('Error adding student: ' + studentError.message);
            setLoading(false);
            return;
        }

        const newStudent = studentData;

        // 2. Find applicable fees for current and future terms only
        // Get current date to filter out past terms
        const today = new Date().toISOString().split('T')[0];

        // First get all active fees for this class
        const { data: fees } = await supabase
            .from('fee_categories')
            .select('id, default_amount, term_id, academic_terms!inner(start_date, end_date)')
            .contains('target_classes', [newStudent.grade_class])
            .eq('is_active', true)
            .gte('academic_terms.end_date', today); // Only terms that haven't ended yet

        // 3. Auto-assign fees
        if (fees && fees.length > 0) {
            const assignments = fees.map(f => ({
                student_id: newStudent.id,
                fee_category_id: f.id,
                amount: f.default_amount,
                term_id: f.term_id
            }));

            const { error: assignError } = await supabase.from('fee_assignments').insert(assignments);
            if (assignError) console.error('Auto-assign error:', assignError);
            else alert(`Student enrolled and automatically assigned to ${fees.length} active fees.`);
        } else {
            alert('Student enrolled (No active fees found for this class).');
        }

        setFormData({ fullName: '', grade: '', openingBalance: '0' });
        router.refresh();
        setLoading(false);
    };

    return (
        <form onSubmit={handleSubmit} className="card mb-8">
            <h3 className="text-lg font-bold mb-4">Add New Student</h3>
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm text-text-muted mb-1">Full Name</label>
                    <input
                        type="text"
                        required
                        className="input"
                        placeholder="e.g. John Doe"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    />
                </div>
                <div>
                    <label className="block text-sm text-text-muted mb-1">Grade / Class</label>
                    <select
                        required
                        className="input bg-background"
                        value={formData.grade}
                        onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                    >
                        <option value="">-- Select Class --</option>
                        {['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'].map(cls => (
                            <option key={cls} value={cls}>{cls}</option>
                        ))}
                    </select>
                </div>
                <div className="col-span-2">
                    <label className="block text-sm text-text-muted mb-1">
                        Starting Balance (Optional)
                        <span className="text-xs ml-2 text-text-muted opacity-70">
                            If student has unpaid fees
                        </span>
                    </label>
                    <input
                        type="number"
                        step="0.01"
                        className="input"
                        placeholder="0 (Leave blank for new students)"
                        value={formData.openingBalance}
                        onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                    />
                    <p className="text-xs text-text-muted mt-1 italic">
                        <strong>Note:</strong> If student has paid in advance, add minus sign (-) before the amount
                    </p>
                </div>
            </div>
            <div className="mt-4 flex justify-end">
                <button type="submit" disabled={loading} className="btn btn-primary">
                    {loading ? 'Adding...' : 'Enroll Student'}
                </button>
            </div>
        </form>
    );
}
